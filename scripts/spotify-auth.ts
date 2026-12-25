import http from 'node:http';
import crypto from 'node:crypto';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';

const PORT = 8888;
const HOST = '127.0.0.1';
const LOCAL_REDIRECT_URI = `http://${HOST}:${PORT}/callback`;
const DEFAULT_HTTPS_REDIRECT_URI = 'https://ferryhendriawan.my.id/callback';
const SCOPES = ['user-read-currently-playing', 'user-read-recently-played'].join(' ');

const clientId = process.env.SPOTIFY_CLIENT_ID?.trim();
const clientSecret = process.env.SPOTIFY_CLIENT_SECRET?.trim();

if (!clientId || !clientSecret) {
  console.error(
    'Missing SPOTIFY_CLIENT_ID or SPOTIFY_CLIENT_SECRET in .env.local.\n' +
      'Add both values from https://developer.spotify.com/dashboard first, then run `bun run spotify:auth` again.'
  );
  process.exit(1);
}

const args = process.argv.slice(2);
const useHttpsMode = args.includes('--https') || args.some((a) => a.startsWith('--redirect-uri='));
const customRedirectArg = args.find((a) => a.startsWith('--redirect-uri='));
const redirectUri = customRedirectArg
  ? customRedirectArg.slice('--redirect-uri='.length).trim()
  : useHttpsMode
    ? DEFAULT_HTTPS_REDIRECT_URI
    : LOCAL_REDIRECT_URI;

const state = crypto.randomBytes(16).toString('hex');

const authorizeParams = new URLSearchParams({
  client_id: clientId,
  response_type: 'code',
  redirect_uri: redirectUri,
  scope: SCOPES,
  state,
  show_dialog: 'true',
});

const authorizeUrl = `https://accounts.spotify.com/authorize?${authorizeParams.toString()}`;

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

interface TokenExchangeResponse {
  access_token?: string;
  refresh_token?: string;
  scope?: string;
  error?: string;
  error_description?: string;
}

async function exchangeCodeForRefreshToken(code: string): Promise<TokenExchangeResponse> {
  const basic = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
  const tokenRes = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basic}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirectUri,
    }),
    signal: AbortSignal.timeout(10_000),
  });

  const tokenData = (await tokenRes.json()) as TokenExchangeResponse;

  if (!tokenRes.ok || !tokenData.refresh_token) {
    throw new Error(JSON.stringify(tokenData));
  }

  return tokenData;
}

async function verifySpotifyApiAccess(accessToken?: string): Promise<void> {
  if (!accessToken) return;

  try {
    const res = await fetch(
      'https://api.spotify.com/v1/me/player/currently-playing?additional_types=track,episode',
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
        signal: AbortSignal.timeout(5_000),
      }
    );

    if (res.status === 200 || res.status === 204) {
      console.log(
        `Verified: Spotify Web API accepted the token (HTTP ${res.status}). Premium status & allowlist OK.\n`
      );
    } else if (res.status === 403) {
      console.warn(
        'WARNING: Token obtained, but Web API returned HTTP 403 Forbidden. Check that this Spotify account owns the app (or is in User Management allowlist) and has an active Spotify Premium subscription.\n'
      );
    } else {
      console.log(`Note: Token obtained, live smoke-test returned HTTP ${res.status}.\n`);
    }
  } catch (err) {
    console.warn('Note: Live smoke-test request could not be completed:', err);
  }
}

function parseCallbackInput(rawInput: string, expectedState: string): string {
  const trimmed = rawInput.trim();
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    const parsed = new URL(trimmed);
    const oauthError = parsed.searchParams.get('error');
    if (oauthError) {
      throw new Error(`Spotify authorization error: ${oauthError}`);
    }

    const returnedState = parsed.searchParams.get('state');
    if (returnedState && returnedState !== expectedState) {
      throw new Error('OAuth state mismatch. Please restart `bun run spotify:auth` and try again.');
    }

    const code = parsed.searchParams.get('code');
    if (!code) {
      throw new Error('Parameter `code` tidak ditemukan di URL yang ditempel.');
    }
    return code;
  }
  return trimmed;
}

if (useHttpsMode) {
  console.log(`\nMode HTTPS aktif dengan Redirect URI:\n  ${redirectUri}\n`);
  console.log('1. Pastikan URI tersebut sudah ditambahkan di Spotify Dashboard -> Settings -> Redirect URIs -> Save.');
  console.log('2. Buka URL ini di browser dan klik Agree:\n');
  console.log(authorizeUrl);
  console.log(
    '\n3. Setelah dialihkan ke halaman 404 ferryhendriawan.my.id/callback?code=..., copy SEMUA URL di address bar browser lalu paste di bawah ini.\n'
  );

  const rl = readline.createInterface({ input, output });
  try {
    const answer = await rl.question('Paste URL callback (atau isi code-nya saja): ');
    const code = parseCallbackInput(answer, state);
    const tokenData = await exchangeCodeForRefreshToken(code);

    console.log('\nSuccess! Copy baris ini ke .env.local dan Vercel Environment Variables:\n');
    console.log(`SPOTIFY_REFRESH_TOKEN=${tokenData.refresh_token}\n`);
    console.log(`Granted scopes: ${tokenData.scope ?? SCOPES}\n`);

    await verifySpotifyApiAccess(tokenData.access_token);
  } catch (err) {
    console.error('\nGagal menukar code menjadi refresh token:', err);
    process.exit(1);
  } finally {
    rl.close();
  }
} else {
  const server = http.createServer(async (req, res) => {
    const respondAndExit = (
      statusCode: number,
      html: string,
      exitCode: number
    ) => {
      res.writeHead(statusCode, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(html, () => {
        server.close(() => process.exit(exitCode));
        setTimeout(() => process.exit(exitCode), 300).unref();
      });
    };

    if (!req.url) {
      res.writeHead(400, { 'Content-Type': 'text/plain' });
      res.end('Missing request URL');
      return;
    }

    const url = new URL(req.url, `http://${HOST}:${PORT}`);
    if (url.pathname !== '/callback') {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not found');
      return;
    }

    const error = url.searchParams.get('error');
    const returnedState = url.searchParams.get('state');
    const code = url.searchParams.get('code');

    if (error) {
      console.error(`Spotify authorization error: ${error}`);
      respondAndExit(
        400,
        `<h2>Spotify authorization failed</h2><p>${escapeHtml(error)}</p>`,
        1
      );
      return;
    }

    if (!code || returnedState !== state) {
      console.error('Invalid OAuth state or missing authorization code.');
      respondAndExit(
        400,
        '<h2>Invalid callback state or missing code</h2>',
        1
      );
      return;
    }

    try {
      const tokenData = await exchangeCodeForRefreshToken(code);

      console.log('\nSuccess! Copy this line into your .env.local and Vercel Environment Variables:\n');
      console.log(`SPOTIFY_REFRESH_TOKEN=${tokenData.refresh_token}\n`);
      console.log(`Granted scopes: ${tokenData.scope ?? SCOPES}\n`);

      await verifySpotifyApiAccess(tokenData.access_token);

      respondAndExit(
        200,
        '<h2>Spotify Refresh Token Ready</h2><p>You can close this tab and copy <code>SPOTIFY_REFRESH_TOKEN</code> from your terminal.</p>',
        0
      );
    } catch (err) {
      console.error('Token exchange failed:', err);
      respondAndExit(
        500,
        '<h2>Failed to exchange code for refresh token</h2><p>Check terminal output.</p>',
        1
      );
    }
  });

  server.listen(PORT, HOST, () => {
    console.log(`\nListening for Spotify callback on ${redirectUri}`);
    console.log('Make sure that exact URI is added in Spotify Developer Dashboard -> App Settings -> Redirect URIs.\n');
    console.log('Open this URL in your browser and click Agree:\n');
    console.log(authorizeUrl);
    console.log('');
  });
}
