import { NextResponse } from 'next/server';
import { getSiteData } from '@/lib/data';
import { NowPlayingPayload, SpotifyTrack } from '@/lib/types';

export const dynamic = 'force-dynamic';

const SPOTIFY_TOKEN_URL = 'https://accounts.spotify.com/api/token';
const SPOTIFY_CURRENTLY_PLAYING_URL =
  'https://api.spotify.com/v1/me/player/currently-playing?additional_types=track,episode';
const SPOTIFY_RECENTLY_PLAYED_URL =
  'https://api.spotify.com/v1/me/player/recently-played?limit=1';
const LISTENBRAINZ_BASE_URL = 'https://api.listenbrainz.org/1/user';

const RESPONSE_CACHE_TTL_MS = 20_000;
const QUOTA_BACKOFF_MS = 60 * 60_000;
const INVALID_GRANT_BACKOFF_MS = 60 * 60_000;
const FORBIDDEN_BACKOFF_MS = 10 * 60_000;
const FETCH_TIMEOUT_MS = 5_000;

const LIVE_CACHE_HEADER = 'public, s-maxage=20, stale-while-revalidate=40';

interface SpotifyImageObject {
  url: string;
  width?: number | null;
  height?: number | null;
}

interface SpotifyArtistObject {
  name: string;
}

interface SpotifyApiItem {
  name: string;
  artists?: SpotifyArtistObject[];
  album?: {
    name?: string;
    images?: SpotifyImageObject[];
  };
  show?: {
    name?: string;
    images?: SpotifyImageObject[];
  };
  images?: SpotifyImageObject[];
  external_urls?: {
    spotify?: string;
  };
  duration_ms?: number;
  type?: string;
}

interface SpotifyCurrentlyPlayingResponse {
  is_playing?: boolean;
  progress_ms?: number | null;
  item?: SpotifyApiItem | null;
}

interface SpotifyRecentlyPlayedResponse {
  items?: Array<{
    track?: SpotifyApiItem;
    played_at?: string;
  }>;
}

interface SpotifyTokenResponse {
  access_token?: string;
  expires_in?: number;
  refresh_token?: string;
}

interface SpotifyTokenErrorResponse {
  error?: string;
  error_description?: string;
}

interface ListenBrainzListen {
  track_metadata?: {
    track_name?: string;
    artist_name?: string;
    release_name?: string;
    additional_info?: {
      spotify_id?: string;
      origin_url?: string;
    };
    mbid_mapping?: {
      caa_release_mbid?: string;
      caa_id?: number;
    };
  };
}

interface ListenBrainzResponse {
  payload?: {
    playing_now?: boolean;
    listens?: ListenBrainzListen[];
  };
}

// Module-level caches persist across warm serverless invocations to stay within Spotify Personal quotas
let cachedAccessToken: { token: string; expiresAt: number } | null = null;
let runtimeRefreshToken: string | null = null;
let cachedSpotifyResponse: { data: NowPlayingPayload; expiresAt: number } | null = null;
let spotifyBackoffUntil = 0;

function getSpotifyCredentials() {
  const clientId = process.env.SPOTIFY_CLIENT_ID?.trim();
  const clientSecret = process.env.SPOTIFY_CLIENT_SECRET?.trim();
  const refreshToken = runtimeRefreshToken || process.env.SPOTIFY_REFRESH_TOKEN?.trim();

  if (!clientId || !clientSecret || !refreshToken) {
    return null;
  }

  return { clientId, clientSecret, refreshToken };
}

function getStaleCachedResponse(): NowPlayingPayload | null {
  if (!cachedSpotifyResponse) return null;
  return { ...cachedSpotifyResponse.data, isPlaying: false };
}

async function handleSpotifyErrorStatus(response: Response): Promise<void> {
  if (response.status === 403) {
    console.warn(
      '[spotify] 403 Forbidden: verify active Spotify Premium subscription, app allowlist, and granted scopes.'
    );
    spotifyBackoffUntil = Date.now() + FORBIDDEN_BACKOFF_MS;
    return;
  }

  if (response.status === 429) {
    let isQuotaExceeded = false;
    try {
      const body = (await response.json()) as { error?: { reason?: string } };
      isQuotaExceeded = body?.error?.reason === 'QUOTA_EXCEEDED';
    } catch {
      // Body may not be JSON; rely on Retry-After header
    }

    if (isQuotaExceeded) {
      console.warn(
        '[spotify] 429 QUOTA_EXCEEDED: Personal tier quota reached. Backing off for 60 minutes.'
      );
      spotifyBackoffUntil = Date.now() + QUOTA_BACKOFF_MS;
    } else {
      const retryAfterSec = Math.max(10, Number(response.headers.get('Retry-After')) || 60);
      console.warn(`[spotify] 429 rate limited. Backing off for ${retryAfterSec}s.`);
      spotifyBackoffUntil = Date.now() + retryAfterSec * 1000;
    }
  }
}

async function getSpotifyAccessToken(forceRefresh = false): Promise<string | null> {
  const creds = getSpotifyCredentials();
  if (!creds) return null;

  if (!forceRefresh && cachedAccessToken && Date.now() < cachedAccessToken.expiresAt) {
    return cachedAccessToken.token;
  }

  const basic = Buffer.from(`${creds.clientId}:${creds.clientSecret}`).toString('base64');

  const response = await fetch(SPOTIFY_TOKEN_URL, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basic}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: creds.refreshToken,
    }),
    cache: 'no-store',
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });

  if (!response.ok) {
    const errBody = (await response.json().catch(() => ({}))) as SpotifyTokenErrorResponse;
    console.error('[spotify] Token refresh failed:', {
      status: response.status,
      error: errBody.error,
      description: errBody.error_description,
    });

    if (errBody.error === 'invalid_grant') {
      cachedAccessToken = null;
      runtimeRefreshToken = null;
      spotifyBackoffUntil = Date.now() + INVALID_GRANT_BACKOFF_MS;
      console.error(
        '[spotify] Refresh token expired or revoked (invalid_grant). Run `bun run spotify:auth` and update SPOTIFY_REFRESH_TOKEN.'
      );
    } else if (response.status === 429) {
      cachedAccessToken = null;
      await handleSpotifyErrorStatus(response);
    } else if (
      errBody.error === 'invalid_client' ||
      response.status === 400 ||
      response.status === 401 ||
      response.status === 403
    ) {
      cachedAccessToken = null;
      spotifyBackoffUntil = Date.now() + FORBIDDEN_BACKOFF_MS;
    }
    return null;
  }

  const data = (await response.json()) as SpotifyTokenResponse;
  if (!data.access_token) return null;

  if (data.refresh_token && data.refresh_token !== creds.refreshToken) {
    runtimeRefreshToken = data.refresh_token;
    console.warn(
      '[spotify] Spotify rotated the refresh token in memory. Update SPOTIFY_REFRESH_TOKEN in environment variables if cold starts fail.'
    );
  }

  const ttlSeconds = Math.max(60, (data.expires_in ?? 3600) - 120);
  cachedAccessToken = {
    token: data.access_token,
    expiresAt: Date.now() + ttlSeconds * 1000,
  };

  return cachedAccessToken.token;
}

function mapSpotifyTrack(
  item: SpotifyApiItem,
  fallbackArtUrl: string,
  progressMs?: number | null
): SpotifyTrack {
  const song = item.name;
  const isEpisode = item.type === 'episode';

  const artist = isEpisode
    ? item.show?.name || 'Spotify Podcast'
    : item.artists && item.artists.length > 0
      ? item.artists.map((a) => a.name).join(', ')
      : 'Unknown Artist';

  const album = isEpisode ? undefined : item.album?.name || undefined;

  const albumArtUrl = isEpisode
    ? item.images?.[0]?.url || item.show?.images?.[0]?.url || fallbackArtUrl
    : item.album?.images?.[0]?.url || item.album?.images?.[1]?.url || fallbackArtUrl;

  const trackUrl =
    item.external_urls?.spotify ||
    `https://open.spotify.com/search/${encodeURIComponent(`${song} ${artist}`)}`;

  return {
    song,
    artist,
    album,
    albumArtUrl,
    trackUrl,
    progressMs: typeof progressMs === 'number' ? progressMs : undefined,
    durationMs: typeof item.duration_ms === 'number' ? item.duration_ms : undefined,
  };
}

async function spotifyFetch(url: string, accessToken: string): Promise<Response> {
  return fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    cache: 'no-store',
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
}

async function fetchFromSpotify(fallbackArtUrl: string): Promise<NowPlayingPayload | null> {
  if (Date.now() < spotifyBackoffUntil) {
    return getStaleCachedResponse();
  }

  if (cachedSpotifyResponse && Date.now() < cachedSpotifyResponse.expiresAt) {
    return cachedSpotifyResponse.data;
  }

  let accessToken = await getSpotifyAccessToken();
  if (!accessToken) return getStaleCachedResponse();

  let currentRes = await spotifyFetch(SPOTIFY_CURRENTLY_PLAYING_URL, accessToken);

  if (currentRes.status === 401) {
    accessToken = await getSpotifyAccessToken(true);
    if (!accessToken) return getStaleCachedResponse();
    currentRes = await spotifyFetch(SPOTIFY_CURRENTLY_PLAYING_URL, accessToken);
  }

  if (currentRes.status === 403 || currentRes.status === 429) {
    await handleSpotifyErrorStatus(currentRes);
    return getStaleCachedResponse();
  }

  if (currentRes.status === 200) {
    const data = (await currentRes.json()) as SpotifyCurrentlyPlayingResponse;
    if (data?.item && data.item.name) {
      const payload: NowPlayingPayload = {
        isPlaying: Boolean(data.is_playing),
        track: mapSpotifyTrack(data.item, fallbackArtUrl, data.progress_ms),
        source: 'spotify',
      };
      cachedSpotifyResponse = {
        data: payload,
        expiresAt: Date.now() + RESPONSE_CACHE_TTL_MS,
      };
      return payload;
    }
  } else if (currentRes.status >= 400) {
    console.warn('[spotify] API request failed:', {
      endpoint: 'currently-playing',
      status: currentRes.status,
    });
  }

  // Fallback to recently played when nothing is actively playing (204 or null item)
  const recentRes = await spotifyFetch(SPOTIFY_RECENTLY_PLAYED_URL, accessToken);

  if (recentRes.status === 403 || recentRes.status === 429) {
    await handleSpotifyErrorStatus(recentRes);
    return getStaleCachedResponse();
  }

  if (recentRes.ok) {
    const recentData = (await recentRes.json()) as SpotifyRecentlyPlayedResponse;
    const recentTrack = recentData?.items?.[0]?.track;
    if (recentTrack && recentTrack.name) {
      const payload: NowPlayingPayload = {
        isPlaying: false,
        track: mapSpotifyTrack(recentTrack, fallbackArtUrl, recentTrack.duration_ms),
        source: 'spotify',
      };
      cachedSpotifyResponse = {
        data: payload,
        expiresAt: Date.now() + RESPONSE_CACHE_TTL_MS,
      };
      return payload;
    }
  } else if (recentRes.status >= 400) {
    console.warn('[spotify] API request failed:', {
      endpoint: 'recently-played',
      status: recentRes.status,
    });
  }

  return null;
}

async function fetchListenBrainz(
  username: string,
  endpoint: 'playing-now' | 'listens?count=1'
): Promise<ListenBrainzResponse | null> {
  const response = await fetch(
    `${LISTENBRAINZ_BASE_URL}/${encodeURIComponent(username)}/${endpoint}`,
    {
      cache: 'no-store',
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    }
  );

  if (!response.ok) return null;
  return (await response.json()) as ListenBrainzResponse;
}

async function resolveAlbumArt(
  listen: ListenBrainzListen,
  song: string,
  artist: string,
  fallbackUrl: string
): Promise<string> {
  const mapping = listen.track_metadata?.mbid_mapping;
  if (mapping?.caa_release_mbid && mapping?.caa_id) {
    return `https://coverartarchive.org/release/${mapping.caa_release_mbid}/${mapping.caa_id}-250.jpg`;
  }

  try {
    const query = encodeURIComponent(`${song} ${artist}`);
    const res = await fetch(
      `https://itunes.apple.com/search?term=${query}&entity=song&limit=1`,
      {
        cache: 'force-cache',
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      }
    );
    if (res.ok) {
      const data = (await res.json()) as {
        results?: Array<{ artworkUrl100?: string }>;
      };
      const artwork = data.results?.[0]?.artworkUrl100;
      if (artwork) {
        return artwork.replace('100x100bb', '300x300bb');
      }
    }
  } catch {
    // Fall back to default artwork when external lookup fails or times out
  }

  return fallbackUrl;
}

function resolveSpotifyTrackUrl(
  listen: ListenBrainzListen,
  song: string,
  artist: string
): string {
  const info = listen.track_metadata?.additional_info;
  const spotifyId = info?.spotify_id;

  if (spotifyId) {
    if (spotifyId.startsWith('http')) return spotifyId;
    if (spotifyId.startsWith('spotify:track:')) {
      return `https://open.spotify.com/track/${spotifyId.replace('spotify:track:', '')}`;
    }
    return `https://open.spotify.com/track/${spotifyId}`;
  }

  if (info?.origin_url && info.origin_url.includes('open.spotify.com')) {
    return info.origin_url;
  }

  return `https://open.spotify.com/search/${encodeURIComponent(`${song} ${artist}`)}`;
}

async function fetchFromListenBrainz(
  username: string,
  fallbackArtUrl: string
): Promise<NowPlayingPayload | null> {
  let isPlaying = false;
  let listen: ListenBrainzListen | undefined;

  const playingNowData = await fetchListenBrainz(username, 'playing-now');
  if (playingNowData?.payload?.playing_now && playingNowData.payload.listens?.[0]) {
    isPlaying = true;
    listen = playingNowData.payload.listens[0];
  } else {
    const recentData = await fetchListenBrainz(username, 'listens?count=1');
    listen = recentData?.payload?.listens?.[0];
  }

  const meta = listen?.track_metadata;
  if (!listen || !meta?.track_name) {
    return null;
  }

  const song = String(meta.track_name);
  const artist = meta.artist_name ? String(meta.artist_name) : 'Unknown Artist';
  const album = meta.release_name ? String(meta.release_name) : undefined;
  const albumArtUrl = await resolveAlbumArt(listen, song, artist, fallbackArtUrl);
  const trackUrl = resolveSpotifyTrackUrl(listen, song, artist);

  return {
    isPlaying,
    track: {
      song,
      artist,
      album,
      albumArtUrl,
      trackUrl,
    },
    source: 'listenbrainz',
  };
}

export async function GET() {
  const site = getSiteData();

  const defaultTrack: SpotifyTrack = site.spotify?.defaultTrack || {
    song: 'Every Breath You Take',
    artist: 'The Police',
    album: 'Synchronicity (Remastered)',
    albumArtUrl: 'https://i.scdn.co/image/ab67616d0000b273c8e97cafeb2acb85b21a777e',
    trackUrl: 'https://open.spotify.com/track/1JSTJqkT5qHq8MDJnJbRE1',
  };

  try {
    // 1. Prefer direct Spotify Web API when credentials are configured
    if (getSpotifyCredentials()) {
      const spotifyPayload = await fetchFromSpotify(defaultTrack.albumArtUrl);
      if (spotifyPayload) {
        return NextResponse.json(spotifyPayload, {
          headers: {
            'Cache-Control': LIVE_CACHE_HEADER,
          },
        });
      }
    }

    // 2. Fall back to ListenBrainz using server-controlled config only
    const username =
      process.env.LISTENBRAINZ_USERNAME?.trim() ||
      site.spotify?.listenbrainzUsername?.trim();

    if (username) {
      const lbPayload = await fetchFromListenBrainz(username, defaultTrack.albumArtUrl);
      if (lbPayload) {
        return NextResponse.json(lbPayload, {
          headers: {
            'Cache-Control': LIVE_CACHE_HEADER,
          },
        });
      }
    }
  } catch (error) {
    console.error('[spotify] Error fetching now-playing track:', error);
  }

  // 3. Final fallback to static defaultTrack from site.json
  return NextResponse.json(
    { isPlaying: false, track: defaultTrack, source: 'fallback' } satisfies NowPlayingPayload,
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
