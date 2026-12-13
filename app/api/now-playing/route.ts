import { NextResponse } from 'next/server';
import { getSiteData } from '@/lib/data';
import { SpotifyTrack } from '@/lib/types';

export const dynamic = 'force-dynamic';

const LISTENBRAINZ_BASE_URL = 'https://api.listenbrainz.org/1/user';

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

async function fetchListenBrainz(
  username: string,
  endpoint: 'playing-now' | 'listens?count=1'
): Promise<ListenBrainzResponse | null> {
  const response = await fetch(
    `${LISTENBRAINZ_BASE_URL}/${encodeURIComponent(username)}/${endpoint}`,
    { cache: 'no-store' }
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
      { cache: 'force-cache' }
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
    // Fall back to default artwork when external lookup fails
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

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const site = getSiteData();

  const defaultTrack: SpotifyTrack = site.spotify?.defaultTrack || {
    song: 'Every Breath You Take',
    artist: 'The Police',
    album: 'Synchronicity (Remastered)',
    albumArtUrl: 'https://i.scdn.co/image/ab67616d0000b273c8e97cafeb2acb85b21a777e',
    trackUrl: 'https://open.spotify.com/track/1JSTJqkT5qHq8MDJnJbRE1',
  };

  const username =
    searchParams.get('username')?.trim() ||
    process.env.LISTENBRAINZ_USERNAME?.trim() ||
    site.spotify?.listenbrainzUsername?.trim();

  if (!username) {
    return NextResponse.json(
      { isPlaying: false, track: defaultTrack },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  }

  try {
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
      return NextResponse.json(
        { isPlaying: false, track: defaultTrack },
        { headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const song = String(meta.track_name);
    const artist = meta.artist_name ? String(meta.artist_name) : 'Unknown Artist';
    const album = meta.release_name ? String(meta.release_name) : undefined;
    const albumArtUrl = await resolveAlbumArt(
      listen,
      song,
      artist,
      defaultTrack.albumArtUrl
    );
    const trackUrl = resolveSpotifyTrackUrl(listen, song, artist);

    const currentTrack: SpotifyTrack = {
      song,
      artist,
      album,
      albumArtUrl,
      trackUrl,
    };

    return NextResponse.json(
      { isPlaying, track: currentTrack },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=10, stale-while-revalidate=30',
        },
      }
    );
  } catch (error) {
    console.error('Error fetching ListenBrainz track:', error);
    return NextResponse.json(
      { isPlaying: false, track: defaultTrack },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
