'use client';

import React, { useEffect, useState, useMemo } from 'react';
import Image from 'next/image';
import {
  Headphones,
  ExternalLink,
  Laptop,
  RotateCw,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import SlingButton from '@/components/ui/sling-button';
import { useNowPlaying } from '@/hooks/use-now-playing';
import { SpotifyData, SpotifyTrack } from '@/lib/types';
import { cn } from '@/lib/utils';

interface SpotifyModalProps {
  spotifyData?: SpotifyData;
  className?: string;
}

function SpotifyIcon({ className }: { className?: string }) {
  return (
    <svg
      role="img"
      viewBox="0 0 24 24"
      fill="currentColor"
      className={cn('w-4 h-4 text-[#1DB954]', className)}
      aria-label="Spotify"
    >
      <path d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm5.496 17.306a.754.754 0 0 1-1.04.25c-2.85-1.74-6.438-2.134-10.665-1.168a.753.753 0 1 1-.338-1.468c4.629-1.057 8.587-.604 11.793 1.346a.755.755 0 0 1 .25 1.04zm1.467-3.262a.944.944 0 0 1-1.3.313c-3.26-2.004-8.23-2.586-12.086-1.415a.944.944 0 1 1-.555-1.802c4.41-1.339 9.897-.686 13.628 1.604a.944.944 0 0 1 .313 1.3zm.126-3.41c-3.91-2.321-10.362-2.535-14.095-1.401a1.132 1.132 0 0 1-.655-2.167c4.29-1.303 11.41-1.055 15.918 1.621a1.132 1.132 0 0 1-1.168 1.947z" />
    </svg>
  );
}

function Equalizer() {
  return (
    <div className="flex items-end gap-0.5 h-3.5 w-3.5" aria-hidden="true">
      <span className="w-0.5 bg-[#1DB954] rounded-full animate-[music-bar_0.8s_ease-in-out_infinite] motion-reduce:animate-none h-2.5" />
      <span className="w-0.5 bg-[#1DB954] rounded-full animate-[music-bar_1.2s_ease-in-out_infinite_0.2s] motion-reduce:animate-none h-3.5" />
      <span className="w-0.5 bg-[#1DB954] rounded-full animate-[music-bar_0.9s_ease-in-out_infinite_0.4s] motion-reduce:animate-none h-1.5" />
    </div>
  );
}

function formatTime(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

export function SpotifyModal({ spotifyData, className }: SpotifyModalProps) {
  const [isOpen, setIsOpen] = useState(false);

  const fallbackTrack: SpotifyTrack = spotifyData?.defaultTrack || {
    song: 'Every Breath You Take',
    artist: 'The Police',
    album: 'Synchronicity (Remastered)',
    albumArtUrl: 'https://i.scdn.co/image/ab67616d0000b273c8e97cafeb2acb85b21a777e',
    trackUrl: 'https://open.spotify.com/track/1JSTJqkT5qHq8MDJnJbRE1',
  };

  const {
    track: resolvedTrack,
    isPlaying,
    source,
    isLoading,
    hasError,
    mounted,
    retry,
  } = useNowPlaying(fallbackTrack);

  const track = resolvedTrack ?? fallbackTrack;
  const hasRealDuration =
    typeof track.durationMs === 'number' && track.durationMs > 0;
  const totalDurationMs = hasRealDuration ? (track.durationMs as number) : 0;

  const [playbackMs, setPlaybackMs] = useState<number>(track.progressMs ?? 0);

  // Sync playback position whenever the active track or server progress updates
  useEffect(() => {
    setPlaybackMs(typeof track.progressMs === 'number' ? track.progressMs : 0);
  }, [track.song, track.artist, track.progressMs]);

  // Tick playback timer only while playing a track with known real duration
  useEffect(() => {
    if (!isPlaying || !hasRealDuration) return;
    const ticker = setInterval(() => {
      setPlaybackMs((prev) => Math.min(totalDurationMs, prev + 1000));
    }, 1000);
    return () => clearInterval(ticker);
  }, [isPlaying, hasRealDuration, totalDurationMs]);

  const { elapsedMs, durationMs, progressPercent } = useMemo(() => {
    if (!hasRealDuration) {
      return { elapsedMs: 0, durationMs: 0, progressPercent: 0 };
    }
    const elapsed = isPlaying
      ? Math.min(totalDurationMs, Math.max(0, playbackMs))
      : typeof track.progressMs === 'number'
        ? Math.min(totalDurationMs, Math.max(0, track.progressMs))
        : totalDurationMs;
    const pct = Math.min(100, Math.max(0, (elapsed / totalDurationMs) * 100));
    return {
      elapsedMs: elapsed,
      durationMs: totalDurationMs,
      progressPercent: pct,
    };
  }, [hasRealDuration, isPlaying, playbackMs, totalDurationMs, track.progressMs]);

  const statusBadgeText =
    mounted && isPlaying
      ? 'NOW PLAYING'
      : isLoading
        ? 'SYNCING'
        : source === 'fallback'
          ? 'FEATURED TRACK'
          : 'RECENTLY PLAYED';

  const deviceStatusText =
    isPlaying && source === 'listenbrainz'
      ? 'Listening via ListenBrainz'
      : isPlaying
        ? 'Listening on Spotify'
        : source === 'spotify'
          ? 'Last played on Spotify'
          : source === 'listenbrainz'
            ? 'Last played via ListenBrainz'
            : 'Featured default track';

  const loreText =
    spotifyData?.lore ||
    'Kalau lagi senggang, intip apa yang lagi nemenin gw ngoding.';

  return (
    <>
      {/* Trigger: Tactile Sling Button in Heatmap Card Header */}
      <div
        className={cn(
          'inline-flex items-center gap-2 px-2.5 sm:px-3 py-1.5 rounded-full bg-surface-raised border border-border hover:border-[#1DB954]/50 transition-colors shadow-2xs group touch-manipulation',
          className
        )}
      >
        <div className="flex items-center gap-1.5 pl-0.5 sm:pl-1 min-w-0">
          <Headphones className="w-3.5 h-3.5 text-muted group-hover:text-[#1DB954] transition-colors shrink-0" />
          <span className="text-xs font-mono font-medium text-foreground truncate">
            <span className="inline sm:hidden">Spotify</span>
            <span className="hidden sm:inline">Spotify Player</span>
          </span>
          {mounted && isPlaying && (
            <span className="flex items-center gap-1 ml-0.5 shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-[#1DB954]" aria-hidden="true" />
              <Equalizer />
            </span>
          )}
        </div>

        <div className="shrink-0 flex items-center justify-center">
          <SlingButton
            size={30}
            strokeWidth={2}
            padColor="#18181b"
            iconColor="#1DB954"
            accentColor="#1DB954"
            wellColor="#27272a"
            bandColor="#52525b"
            maxPull={90}
            ariaLabel="Open Spotify player"
            onSend={() => setIsOpen(true)}
          >
            <SpotifyIcon className="w-3.5 h-3.5 text-[#1DB954]" />
          </SlingButton>
        </div>
      </div>

      {/* Spotify Player Modal */}
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="w-[calc(100%-2rem)] max-w-[370px] p-0 border border-zinc-800 bg-[#121212] text-white rounded-3xl shadow-2xl overflow-hidden focus:outline-none">
          <div className="w-full max-h-[88dvh] overflow-y-auto overflow-x-hidden [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden p-5 sm:p-6 space-y-4">
            {/* Header Status Bar */}
            <DialogHeader className="space-y-0 text-left">
              <div className="flex items-center justify-between gap-2 pr-7">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-mono font-semibold tracking-wider bg-zinc-900 border border-zinc-800 text-[#1DB954]">
                    <SpotifyIcon className="w-3.5 h-3.5 shrink-0" />
                    <span>{statusBadgeText}</span>
                  </span>
                  {mounted && isPlaying && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-mono text-[#1DB954] font-medium">
                      <Equalizer />
                      <span className="text-[10px]">LIVE</span>
                    </span>
                  )}
                </div>
              </div>

              <DialogTitle className="sr-only">
                Spotify: {track.song} by {track.artist}
              </DialogTitle>
            </DialogHeader>

            {/* Non-blocking error notice with manual retry */}
            {hasError && (
              <div
                role="status"
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-300"
              >
                <span>Couldn&apos;t refresh live status.</span>
                <button
                  type="button"
                  onClick={retry}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-white font-medium text-[11px] transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1DB954]"
                >
                  <RotateCw className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span>Retry</span>
                </button>
              </div>
            )}

            {/* Album Cover Canvas */}
            <div className="relative mx-auto w-48 h-48 sm:w-56 sm:h-56 rounded-2xl overflow-hidden shadow-xl border border-white/10 group/cover">
              {track.albumArtUrl ? (
                <Image
                  src={track.albumArtUrl}
                  alt={`${track.song} album artwork`}
                  fill
                  sizes="(max-width: 640px) 192px, 224px"
                  unoptimized
                  className="object-cover transition-transform duration-500 group-hover/cover:scale-105"
                  priority
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-zinc-900 text-zinc-400">
                  <SpotifyIcon className="w-12 h-12" />
                </div>
              )}
            </div>

            {/* Track Info */}
            <div className="pt-1 min-w-0">
              <a
                href={track.trackUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="block text-lg sm:text-xl font-bold tracking-tight text-white hover:underline truncate rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1DB954] focus-visible:ring-offset-2 focus-visible:ring-offset-[#121212]"
              >
                {track.song}
              </a>
              <p className="text-xs sm:text-sm text-zinc-400 truncate mt-0.5">
                <span>{track.artist}</span>
                {track.album && (
                  <span className="text-zinc-400"> • {track.album}</span>
                )}
              </p>
            </div>

            {/* Real Playback Progress Bar (only shown when real duration metadata is present) */}
            {hasRealDuration && (
              <div className="space-y-1 pt-1">
                <div
                  className="py-1"
                  role="progressbar"
                  aria-label="Track playback progress"
                  aria-valuemin={0}
                  aria-valuemax={durationMs}
                  aria-valuenow={elapsedMs}
                >
                  <div className="relative h-1 w-full bg-zinc-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#1DB954] rounded-full transition-all duration-300 motion-reduce:transition-none"
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>
                </div>
                <div className="flex justify-between items-center text-[10px] sm:text-[11px] font-mono text-zinc-400">
                  <span>{formatTime(elapsedMs)}</span>
                  <span>{formatTime(durationMs)}</span>
                </div>
              </div>
            )}

            {/* Lore Note */}
            {loreText && (
              <div className="px-3.5 py-2.5 rounded-xl bg-zinc-900/90 border border-zinc-800/80 space-y-1">
                <span className="text-[10px] font-mono font-medium text-zinc-400 uppercase tracking-wider block">
                  Curator&apos;s Note
                </span>
                <p className="text-xs text-zinc-300 leading-relaxed font-normal">
                  &ldquo;{loreText}&rdquo;
                </p>
              </div>
            )}

            {/* Bottom Section: Device Status & Open in Spotify CTA */}
            <div className="pt-3 border-t border-zinc-800/80 flex items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 text-[11px] font-mono text-zinc-400 min-w-0">
                <Laptop className="w-3.5 h-3.5 text-[#1DB954] shrink-0" aria-hidden="true" />
                <span className="truncate">{deviceStatusText}</span>
              </div>

              <a
                href={track.trackUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-4 py-2 rounded-full bg-[#1DB954] hover:bg-[#1ed760] text-black font-semibold text-xs transition-colors shrink-0 touch-manipulation active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#121212]"
              >
                <SpotifyIcon className="w-3.5 h-3.5 text-black shrink-0" />
                <span>Open Spotify</span>
                <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
              </a>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
