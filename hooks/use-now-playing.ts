'use client';

import { useEffect, useState } from 'react';
import { NowPlayingPayload, NowPlayingSource, SpotifyTrack } from '@/lib/types';

const STORAGE_KEY = 'fnh_spotify_last_played';
const POLL_INTERVAL_MS = 30_000;
const STALE_ON_VISIBLE_MS = 15_000;

interface StoreState {
  track: SpotifyTrack | null;
  isPlaying: boolean;
  source: NowPlayingSource | null;
  isLoading: boolean;
  hasError: boolean;
  lastFetchedAt: number;
}

let storeState: StoreState = {
  track: null,
  isPlaying: false,
  source: null,
  isLoading: true,
  hasError: false,
  lastFetchedAt: 0,
};

const subscribers = new Set<() => void>();
let intervalId: ReturnType<typeof setInterval> | null = null;
let visibilityBound = false;
let inFlight: Promise<void> | null = null;

function notifySubscribers() {
  subscribers.forEach((listener) => listener());
}

function fetchNowPlaying(force = false): Promise<void> {
  if (!force && typeof document !== 'undefined' && document.hidden) {
    return Promise.resolve();
  }

  if (inFlight) {
    return inFlight;
  }

  inFlight = (async () => {
    try {
      const res = await fetch('/api/now-playing');
      if (!res.ok) {
        storeState = {
          ...storeState,
          isLoading: false,
          hasError: true,
        };
        notifySubscribers();
        return;
      }

      const data = (await res.json()) as Partial<NowPlayingPayload>;
      if (data && data.track && data.track.song) {
        const source: NowPlayingSource = data.source ?? 'fallback';
        storeState = {
          track: data.track,
          isPlaying: Boolean(data.isPlaying),
          source,
          isLoading: false,
          hasError: false,
          lastFetchedAt: Date.now(),
        };

        // Preserve real listening history by never overwriting localStorage with fallback data
        if (source !== 'fallback') {
          try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(data.track));
          } catch {
            // Ignore localStorage quota or privacy mode errors
          }
        }
        notifySubscribers();
      } else {
        storeState = {
          ...storeState,
          isLoading: false,
          hasError: true,
        };
        notifySubscribers();
      }
    } catch {
      storeState = {
        ...storeState,
        isLoading: false,
        hasError: true,
      };
      notifySubscribers();
    } finally {
      inFlight = null;
    }
  })();

  return inFlight;
}

function handleVisibilityChange() {
  if (
    typeof document !== 'undefined' &&
    !document.hidden &&
    Date.now() - storeState.lastFetchedAt >= STALE_ON_VISIBLE_MS
  ) {
    void fetchNowPlaying(false);
  }
}

function subscribe(listener: () => void): () => void {
  subscribers.add(listener);

  if (subscribers.size === 1) {
    intervalId = setInterval(() => {
      void fetchNowPlaying(false);
    }, POLL_INTERVAL_MS);

    if (typeof document !== 'undefined' && !visibilityBound) {
      document.addEventListener('visibilitychange', handleVisibilityChange);
      visibilityBound = true;
    }

    if (
      storeState.lastFetchedAt === 0 ||
      Date.now() - storeState.lastFetchedAt >= STALE_ON_VISIBLE_MS
    ) {
      void fetchNowPlaying(false);
    }
  }

  return () => {
    subscribers.delete(listener);
    if (subscribers.size === 0) {
      if (intervalId !== null) {
        clearInterval(intervalId);
        intervalId = null;
      }
      if (typeof document !== 'undefined' && visibilityBound) {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
        visibilityBound = false;
      }
    }
  };
}

export interface UseNowPlayingResult {
  track: SpotifyTrack | null;
  isPlaying: boolean;
  source: NowPlayingSource | null;
  isLoading: boolean;
  hasError: boolean;
  mounted: boolean;
  retry: () => void;
}

export function useNowPlaying(fallbackTrack?: SpotifyTrack): UseNowPlayingResult {
  const [mounted, setMounted] = useState(false);
  const [cachedTrack, setCachedTrack] = useState<SpotifyTrack | null>(null);
  const [snapshot, setSnapshot] = useState<StoreState>(storeState);

  useEffect(() => {
    setMounted(true);

    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as SpotifyTrack;
        if (parsed?.song) {
          setCachedTrack(parsed);
        }
      }
    } catch {
      // Ignore localStorage read errors
    }

    setSnapshot(storeState);
    const unsubscribe = subscribe(() => {
      setSnapshot(storeState);
    });

    return unsubscribe;
  }, []);

  const resolvedTrack = snapshot.track ?? cachedTrack ?? fallbackTrack ?? null;

  return {
    track: resolvedTrack,
    isPlaying: snapshot.isPlaying,
    source: snapshot.source,
    isLoading: snapshot.isLoading,
    hasError: snapshot.hasError,
    mounted,
    retry: () => {
      void fetchNowPlaying(true);
    },
  };
}
