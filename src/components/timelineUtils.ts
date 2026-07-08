import type { MediaType } from '../store/mediaStore';
import type { TrackType } from '../store/timelineStore';

export function snapTime(time: number, targets: number[], thresholdPixels: number, secondsPerPixel: number): number {
  const thresholdSeconds = thresholdPixels * secondsPerPixel;
  let closest = time;
  let closestDist = thresholdSeconds;
  for (const target of targets) {
    const dist = Math.abs(time - target);
    if (dist < closestDist) {
      closest = target;
      closestDist = dist;
    }
  }
  return Math.max(0, closest);
}

export function snapClipMove(
  rawStart: number,
  duration: number,
  targets: number[],
  thresholdPixels: number,
  secondsPerPixel: number,
): number {
  const thresholdSeconds = thresholdPixels * secondsPerPixel;
  const rawEnd = rawStart + duration;
  let bestStart = Math.max(0, rawStart);
  let bestDist = thresholdSeconds;

  for (const target of targets) {
    const startDist = Math.abs(rawStart - target);
    if (startDist < bestDist) {
      bestDist = startDist;
      bestStart = target;
    }
    const endDist = Math.abs(rawEnd - target);
    if (endDist < bestDist) {
      bestDist = endDist;
      bestStart = target - duration;
    }
  }

  return Math.max(0, bestStart);
}

export function isTrackCompatible(trackType: TrackType, mediaType: MediaType): boolean {
  if (trackType === 'video') return mediaType === 'video' || mediaType === 'image';
  if (trackType === 'audio') return mediaType === 'audio';
  return false;
}

export function formatRulerTime(seconds: number): string {
  const totalSeconds = Math.round(seconds);
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

const NICE_TICK_INTERVALS = [1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600];

export function pickTickInterval(secondsPerPixel: number): number {
  const targetPixelSpacing = 80;
  const rawInterval = targetPixelSpacing * secondsPerPixel;
  return NICE_TICK_INTERVALS.find((n) => n >= rawInterval) ?? NICE_TICK_INTERVALS[NICE_TICK_INTERVALS.length - 1];
}
