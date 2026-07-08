export function toMediaUrl(filePath: string): string {
  return `videdit://local/${encodeURIComponent(filePath)}`;
}

export function containFit(
  containerWidth: number,
  containerHeight: number,
  contentWidth: number,
  contentHeight: number,
): { width: number; height: number } {
  if (containerWidth / containerHeight > contentWidth / contentHeight) {
    return { width: containerHeight * (contentWidth / contentHeight), height: containerHeight };
  }
  return { width: containerWidth, height: containerWidth * (contentHeight / contentWidth) };
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '--:--';
  const totalSeconds = Math.round(seconds);
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function formatTimecode(seconds: number, fps: number): string {
  const safeSeconds = Number.isFinite(seconds) && seconds > 0 ? seconds : 0;
  const framesPerSecond = Math.max(1, Math.round(fps));
  const totalFrames = Math.round(safeSeconds * framesPerSecond);

  const ff = totalFrames % framesPerSecond;
  const totalSeconds = Math.floor(totalFrames / framesPerSecond);
  const ss = totalSeconds % 60;
  const mm = Math.floor(totalSeconds / 60) % 60;
  const hh = Math.floor(totalSeconds / 3600);

  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(hh)}:${pad(mm)}:${pad(ss)}:${pad(ff)}`;
}
