import { useEffect, useMemo, useRef, type CSSProperties } from 'react';
import { useTimelineStore, type TimelineClip } from '../store/timelineStore';
import { useTextOverlayStore, type TextOverlay } from '../store/textOverlayStore';
import { useMediaStore, type MediaItem } from '../store/mediaStore';
import { usePlaybackStore } from '../store/playbackStore';
import { toMediaUrl } from './mediaUtils';

function isClipActive(clip: TimelineClip, playhead: number): boolean {
  return playhead >= clip.startTime && playhead < clip.startTime + clip.duration;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) || 0;
  const g = parseInt(clean.slice(2, 4), 16) || 0;
  const b = parseInt(clean.slice(4, 6), 16) || 0;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export default function TimelineCompositePreview() {
  const tracks = useTimelineStore((s) => s.tracks);
  const clips = useTimelineStore((s) => s.clips);
  const playhead = useTimelineStore((s) => s.playhead);
  const overlays = useTextOverlayStore((s) => s.overlays);
  const mediaItems = useMediaStore((s) => s.items);

  const trackOrder = useMemo(() => new Map(tracks.map((t, i) => [t.id, i])), [tracks]);

  const activeVideoClips = useMemo(
    () =>
      clips
        .filter((c) => {
          const media = mediaItems.find((m) => m.id === c.mediaItemId);
          return media && media.type !== 'audio' && isClipActive(c, playhead);
        })
        .sort((a, b) => (trackOrder.get(a.trackId) ?? 0) - (trackOrder.get(b.trackId) ?? 0)),
    [clips, mediaItems, playhead, trackOrder],
  );

  const activeAudioClips = useMemo(
    () =>
      clips.filter((c) => {
        const media = mediaItems.find((m) => m.id === c.mediaItemId);
        return media && media.type === 'audio' && isClipActive(c, playhead) && !c.audio.muted;
      }),
    [clips, mediaItems, playhead],
  );

  const activeOverlays = useMemo(
    () => overlays.filter((o) => playhead >= o.startTime && playhead < o.startTime + o.duration),
    [overlays, playhead],
  );

  return (
    <div className="relative h-full w-full overflow-hidden bg-black">
      {activeVideoClips.map((clip) => {
        const media = mediaItems.find((m) => m.id === clip.mediaItemId);
        if (!media) return null;
        return <ClipLayer key={clip.id} clip={clip} mediaItem={media} />;
      })}
      {activeAudioClips.map((clip) => {
        const media = mediaItems.find((m) => m.id === clip.mediaItemId);
        if (!media) return null;
        return <AudioLayer key={clip.id} clip={clip} mediaItem={media} />;
      })}
      {activeOverlays.map((overlay) => (
        <OverlayLayer key={overlay.id} overlay={overlay} />
      ))}
    </div>
  );
}

interface ClipLayerProps {
  clip: TimelineClip;
  mediaItem: MediaItem;
}

function ClipLayer({ clip, mediaItem }: ClipLayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const hasSyncedRef = useRef(false);
  const reverseRafRef = useRef<number | null>(null);
  const isPlaying = usePlaybackStore((s) => s.isPlaying);
  const playhead = useTimelineStore((s) => s.playhead);

  const elapsed = playhead - clip.startTime;
  const localTime = clip.reversed
    ? clip.sourceOut - elapsed * clip.speed
    : clip.sourceIn + elapsed * clip.speed;
  const lastLocalTimeRef = useRef(localTime);

  const masterVolume = usePlaybackStore((s) => s.masterVolume);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (!clip.reversed) el.playbackRate = clip.speed;
    el.muted = clip.audio.muted;
    el.volume = Math.min(1, Math.max(0, (clip.audio.volume / 100) * masterVolume));
  }, [clip.speed, clip.reversed, clip.audio.muted, clip.audio.volume, masterVolume]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el || mediaItem.type === 'image') return;

    const jump = Math.abs(localTime - lastLocalTimeRef.current);
    lastLocalTimeRef.current = localTime;
    const isExternalSeek = !isPlaying || jump > 0.3;

    if (isPlaying && hasSyncedRef.current && !isExternalSeek) return;
    if (Math.abs(el.currentTime - localTime) > 0.05) {
      el.currentTime = Math.max(0, localTime);
    }
    hasSyncedRef.current = true;
  }, [localTime, mediaItem.type, isPlaying]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el || mediaItem.type === 'image') return;

    if (reverseRafRef.current !== null) {
      cancelAnimationFrame(reverseRafRef.current);
      reverseRafRef.current = null;
    }

    if (!isPlaying) {
      el.pause();
      return;
    }

    if (!clip.reversed) {
      void el.play();
      return;
    }

    // Manual reverse playback — throttled to ~10fps so each seek has time to
    // decode before the next one fires; seeking every RAF frame (60fps) queues
    // seeks faster than the decoder can handle, causing a frozen frame.
    el.pause();
    const REVERSE_INTERVAL_MS = 100;
    let lastSeekAt = performance.now();

    const step = (now: number) => {
      if (now - lastSeekAt >= REVERSE_INTERVAL_MS && !el.seeking) {
        const delta = (now - lastSeekAt) / 1000;
        lastSeekAt = now;
        const next = el.currentTime - delta * clip.speed;
        el.currentTime = Math.max(clip.sourceIn, next);
      }
      reverseRafRef.current = requestAnimationFrame(step);
    };
    reverseRafRef.current = requestAnimationFrame(step);

    return () => {
      if (reverseRafRef.current !== null) {
        cancelAnimationFrame(reverseRafRef.current);
        reverseRafRef.current = null;
      }
    };
  }, [isPlaying, clip.reversed, clip.speed, clip.sourceIn, mediaItem.type]);

  // Transition fade opacity
  const transitionOpacity = (() => {
    let opacity = 1;
    const elapsed2 = playhead - clip.startTime;
    const remaining = clip.startTime + clip.duration - playhead;
    if (clip.transitionIn && elapsed2 < clip.transitionIn.duration) {
      opacity = Math.min(opacity, elapsed2 / clip.transitionIn.duration);
    }
    if (clip.transitionOut && remaining < clip.transitionOut.duration) {
      opacity = Math.min(opacity, remaining / clip.transitionOut.duration);
    }
    return Math.max(0, opacity);
  })();

  const filter = [
    `brightness(${1 + clip.effects.brightness / 100})`,
    `contrast(${1 + clip.effects.contrast / 100})`,
    `saturate(${1 + clip.effects.saturation / 100})`,
    `hue-rotate(${(clip.effects.temperature / 100) * 15}deg)`,
  ].join(' ');

  const transform = [
    `scaleX(${clip.effects.flipHorizontal ? -1 : 1})`,
    `scaleY(${clip.effects.flipVertical ? -1 : 1})`,
    `rotate(${clip.effects.rotation}deg)`,
  ].join(' ');

  const crop = clip.effects.crop;
  const clipPath =
    mediaItem.width && mediaItem.height
      ? `inset(${(crop.top / mediaItem.height) * 100}% ${(crop.right / mediaItem.width) * 100}% ${(crop.bottom / mediaItem.height) * 100}% ${(crop.left / mediaItem.width) * 100}%)`
      : undefined;

  const style: CSSProperties = {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    objectFit: 'contain',
    opacity: (clip.effects.opacity / 100) * transitionOpacity,
    filter,
    transform,
    clipPath,
  };

  const placementOuterStyle: CSSProperties = {
    position: 'absolute',
    inset: 0,
    transform: `translate(${clip.placement.x}%, ${clip.placement.y}%)`,
  };

  const placementInnerStyle: CSSProperties = {
    position: 'absolute',
    inset: 0,
    transform: `rotate(${clip.placement.rotation}deg) scale(${clip.placement.scale})`,
  };

  return (
    <div data-placement-layer={clip.id} style={placementOuterStyle}>
      <div style={placementInnerStyle}>
        {mediaItem.type === 'image' ? (
          <img src={toMediaUrl(mediaItem.filePath)} style={style} alt="" />
        ) : (
          <video ref={videoRef} src={toMediaUrl(mediaItem.filePath)} style={style} muted={clip.audio.muted} playsInline />
        )}
      </div>
    </div>
  );
}

interface AudioLayerProps {
  clip: TimelineClip;
  mediaItem: MediaItem;
}

function AudioLayer({ clip, mediaItem }: AudioLayerProps) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const hasSyncedRef = useRef(false);
  const isPlaying = usePlaybackStore((s) => s.isPlaying);
  const playhead = useTimelineStore((s) => s.playhead);

  const localTime = clip.sourceIn + (playhead - clip.startTime) * clip.speed;
  const lastLocalTimeRef = useRef(localTime);

  const masterVolume = usePlaybackStore((s) => s.masterVolume);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    el.playbackRate = clip.speed;
    el.volume = Math.min(1, Math.max(0, (clip.audio.volume / 100) * masterVolume));
  }, [clip.speed, clip.audio.volume, masterVolume]);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;

    const jump = Math.abs(localTime - lastLocalTimeRef.current);
    lastLocalTimeRef.current = localTime;
    const isExternalSeek = !isPlaying || jump > 0.3;

    if (isPlaying && hasSyncedRef.current && !isExternalSeek) return;
    if (Math.abs(el.currentTime - localTime) > 0.05) {
      el.currentTime = localTime;
    }
    hasSyncedRef.current = true;
  }, [localTime, isPlaying]);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    if (isPlaying) void el.play();
    else el.pause();
  }, [isPlaying]);

  return <audio ref={audioRef} src={toMediaUrl(mediaItem.filePath)} />;
}

interface OverlayLayerProps {
  overlay: TextOverlay;
}

function OverlayLayer({ overlay }: OverlayLayerProps) {
  const wrapperStyle: CSSProperties = {
    position: 'absolute',
    left: 0,
    right: 0,
    top: overlay.verticalPosition === 'top' ? 24 : overlay.verticalPosition === 'center' ? '50%' : undefined,
    bottom: overlay.verticalPosition === 'bottom' ? 24 : undefined,
    transform: overlay.verticalPosition === 'center' ? 'translateY(-50%)' : undefined,
    display: 'flex',
    justifyContent: 'center',
    pointerEvents: 'none',
  };

  const textStyle: CSSProperties = {
    fontFamily: overlay.fontFamily,
    fontSize: overlay.fontSize,
    fontWeight: overlay.bold ? 700 : 400,
    fontStyle: overlay.italic ? 'italic' : 'normal',
    color: overlay.color,
    backgroundColor:
      overlay.backgroundOpacity > 0 ? hexToRgba(overlay.backgroundColor, overlay.backgroundOpacity / 100) : 'transparent',
    padding: '4px 14px',
    whiteSpace: 'pre-wrap',
    textAlign: 'center',
  };

  return (
    <div style={wrapperStyle}>
      <span style={textStyle}>{overlay.text}</span>
    </div>
  );
}
