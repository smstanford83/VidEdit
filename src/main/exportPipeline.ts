import { spawn, type ChildProcessWithoutNullStreams } from 'child_process';
import { ffmpegPath } from './ffmpeg';

export type ExportMediaType = 'video' | 'audio' | 'image';

export interface ExportMediaItem {
  id: string;
  filePath: string;
  type: ExportMediaType;
  duration: number;
  hasAudio: boolean;
}

export type ExportTrackType = 'video' | 'audio' | 'overlay';

export interface ExportTrack {
  id: string;
  type: ExportTrackType;
}

export interface ExportClipCrop {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface ExportClipEffects {
  brightness: number;
  contrast: number;
  saturation: number;
  temperature: number;
  opacity: number;
  flipHorizontal: boolean;
  flipVertical: boolean;
  rotation: 0 | 90 | 180 | 270;
  crop: ExportClipCrop;
}

export interface ExportClipAudio {
  volume: number;
  muted: boolean;
  fadeInSeconds: number;
  fadeOutSeconds: number;
}

export interface ExportClipPlacement {
  x: number;
  y: number;
  scale: number;
  rotation: number;
}

export type ExportTransitionType = 'fadeIn' | 'fadeOut' | 'crossDissolve';

export interface ExportClipTransition {
  type: ExportTransitionType;
  duration: number;
}

export interface ExportClip {
  id: string;
  mediaItemId: string;
  trackId: string;
  startTime: number;
  duration: number;
  sourceIn: number;
  sourceOut: number;
  effects: ExportClipEffects;
  audio: ExportClipAudio;
  placement: ExportClipPlacement;
  transitionIn: ExportClipTransition | null;
  transitionOut: ExportClipTransition | null;
  speed: number;
  reversed: boolean;
}

export type ExportVerticalPosition = 'top' | 'center' | 'bottom';

export interface ExportTextOverlay {
  id: string;
  trackId: string;
  startTime: number;
  duration: number;
  text: string;
  fontFamily: string;
  fontSize: number;
  bold: boolean;
  italic: boolean;
  color: string;
  backgroundColor: string;
  backgroundOpacity: number;
  verticalPosition: ExportVerticalPosition;
}

export interface ExportRequest {
  outputPath: string;
  width: number;
  height: number;
  videoBitrate: string;
  codec: 'h264' | 'h265';
  format: 'mp4' | 'mov' | 'mkv';
  mediaItems: ExportMediaItem[];
  tracks: ExportTrack[];
  clips: ExportClip[];
  overlays: ExportTextOverlay[];
}

const ENCODER_CHAINS: Record<'h264' | 'h265', string[]> = {
  h264: ['h264_nvenc', 'h264_qsv', 'libx264'],
  h265: ['hevc_nvenc', 'hevc_qsv', 'libx265'],
};

function escapeDrawtext(text: string): string {
  return text
    .replace(/\\/g, '\\\\\\\\')
    .replace(/'/g, "'\\\\\\''")
    .replace(/:/g, '\\:')
    .replace(/\n/g, ' ');
}

function hexToFfmpegColor(hex: string): string {
  return hex.startsWith('#') ? `0x${hex.slice(1)}` : hex;
}

function atempoChain(speed: number): string {
  if (speed === 1) return '';
  const filters: string[] = [];
  let remaining = speed;
  while (remaining > 2) {
    filters.push('atempo=2.0');
    remaining /= 2;
  }
  while (remaining < 0.5) {
    filters.push('atempo=0.5');
    remaining /= 0.5;
  }
  filters.push(`atempo=${remaining.toFixed(4)}`);
  return filters.join(',');
}

function rotationFilter(rotation: 0 | 90 | 180 | 270): string | null {
  if (rotation === 90) return 'transpose=1';
  if (rotation === 180) return 'transpose=1,transpose=1';
  if (rotation === 270) return 'transpose=2';
  return null;
}

interface BuiltGraph {
  inputArgs: string[];
  filterComplex: string;
  videoOutLabel: string;
  audioOutLabel: string;
  totalDuration: number;
}

function buildGraph(request: ExportRequest): BuiltGraph {
  const { width, height, mediaItems, clips, overlays } = request;
  const mediaById = new Map(mediaItems.map((m) => [m.id, m]));
  const trackOrder = new Map(request.tracks.map((t, i) => [t.id, i]));

  const inputArgs: string[] = [];
  const inputIndexByMediaId = new Map<string, number>();
  mediaItems.forEach((m) => {
    // Animated GIFs are demuxed via the "gif" demuxer, which has no -loop option
    // (that only exists on the image2/image2pipe demuxers used for stills).
    const isStillImage = m.type === 'image' && !m.filePath.toLowerCase().endsWith('.gif');
    if (isStillImage) inputArgs.push('-loop', '1');
    inputArgs.push('-i', m.filePath);
    inputIndexByMediaId.set(m.id, inputIndexByMediaId.size);
  });

  const totalDuration = Math.max(
    1,
    clips.reduce((max, c) => Math.max(max, c.startTime + c.duration), 0),
    overlays.reduce((max, o) => Math.max(max, o.startTime + o.duration), 0),
  );

  const filters: string[] = [];
  filters.push(`color=c=black:s=${width}x${height}:d=${totalDuration},format=yuva420p[base0]`);

  const videoClips = clips
    .filter((c) => {
      const media = mediaById.get(c.mediaItemId);
      return media && media.type !== 'audio';
    })
    .sort((a, b) => (trackOrder.get(a.trackId) ?? 0) - (trackOrder.get(b.trackId) ?? 0));

  let compositeLabel = 'base0';
  videoClips.forEach((clip, idx) => {
    const media = mediaById.get(clip.mediaItemId)!;
    const inputIdx = inputIndexByMediaId.get(clip.mediaItemId)!;
    const label = `v${idx}`;
    const chain: string[] = [];

    if (media.type === 'image') {
      chain.push(`trim=duration=${(clip.sourceOut - clip.sourceIn).toFixed(3)}`);
      chain.push(`setpts=(PTS-STARTPTS)/${clip.speed}`);
    } else {
      chain.push(`trim=start=${clip.sourceIn.toFixed(3)}:end=${clip.sourceOut.toFixed(3)}`);
      chain.push(`setpts=(PTS-STARTPTS)/${clip.speed}`);
    }

    if (clip.reversed) chain.push('reverse');

    const crop = clip.effects.crop;
    if (crop.left || crop.right || crop.top || crop.bottom) {
      chain.push(`crop=iw-${crop.left + crop.right}:ih-${crop.top + crop.bottom}:${crop.left}:${crop.top}`);
    }
    if (clip.effects.flipHorizontal) chain.push('hflip');
    if (clip.effects.flipVertical) chain.push('vflip');
    const rot = rotationFilter(clip.effects.rotation);
    if (rot) chain.push(rot);

    const brightness = (clip.effects.brightness / 100).toFixed(3);
    const contrast = (1 + clip.effects.contrast / 100).toFixed(3);
    const saturation = (1 + clip.effects.saturation / 100).toFixed(3);
    chain.push(`eq=brightness=${brightness}:contrast=${contrast}:saturation=${saturation}`);

    if (clip.effects.temperature !== 0) {
      const t = clip.effects.temperature / 100;
      chain.push(`colorbalance=rs=${(t * 0.3).toFixed(3)}:bs=${(-t * 0.3).toFixed(3)}`);
    }

    chain.push(`scale=${width}:${height}:force_original_aspect_ratio=decrease`);
    chain.push('format=yuva420p');

    if (clip.placement.scale !== 1) {
      chain.push(`scale=iw*${clip.placement.scale.toFixed(4)}:ih*${clip.placement.scale.toFixed(4)}`);
    }
    if (clip.placement.rotation !== 0) {
      // ffmpeg's rotate filter is counterclockwise-positive, the opposite of CSS's
      // rotate() (clockwise-positive) used for the live preview, so negate to match.
      const rad = ((-clip.placement.rotation * Math.PI) / 180).toFixed(6);
      chain.push(`rotate=${rad}:c=none:ow=rotw(${rad}):oh=roth(${rad})`);
    }

    const opacity = clip.effects.opacity / 100;
    chain.push(`colorchannelmixer=aa=${opacity.toFixed(3)}`);

    if (clip.transitionIn) {
      chain.push(`fade=t=in:st=0:d=${clip.transitionIn.duration.toFixed(3)}:alpha=1`);
    }
    if (clip.transitionOut) {
      const fadeStart = Math.max(0, clip.duration - clip.transitionOut.duration);
      chain.push(`fade=t=out:st=${fadeStart.toFixed(3)}:d=${clip.transitionOut.duration.toFixed(3)}:alpha=1`);
    }

    chain.push(`setpts=PTS+${clip.startTime.toFixed(3)}/TB`);

    filters.push(`[${inputIdx}:v]${chain.join(',')}[${label}]`);

    const nextLabel = `base${idx + 1}`;
    const start = clip.startTime.toFixed(3);
    const end = (clip.startTime + clip.duration).toFixed(3);
    const offsetX = Math.round((clip.placement.x / 100) * width);
    const offsetY = Math.round((clip.placement.y / 100) * height);
    filters.push(
      `[${compositeLabel}][${label}]overlay=x=(main_w-overlay_w)/2+${offsetX}:y=(main_h-overlay_h)/2+${offsetY}:enable='between(t,${start},${end})'[${nextLabel}]`,
    );
    compositeLabel = nextLabel;
  });

  overlays.forEach((overlay, idx) => {
    const nextLabel = `txt${idx}`;
    const styleParts = [overlay.bold ? 'Bold' : null, overlay.italic ? 'Italic' : null].filter(Boolean).join(' ');
    const fontArg = styleParts ? `${overlay.fontFamily}\\:style=${styleParts}` : overlay.fontFamily;
    const y =
      overlay.verticalPosition === 'top'
        ? '40'
        : overlay.verticalPosition === 'bottom'
          ? 'h-text_h-40'
          : '(h-text_h)/2';
    const boxArg =
      overlay.backgroundOpacity > 0
        ? `:box=1:boxcolor=${hexToFfmpegColor(overlay.backgroundColor)}@${(overlay.backgroundOpacity / 100).toFixed(2)}:boxborderw=10`
        : '';
    const start = overlay.startTime.toFixed(3);
    const end = (overlay.startTime + overlay.duration).toFixed(3);
    filters.push(
      `[${compositeLabel}]drawtext=text='${escapeDrawtext(overlay.text)}':expansion=none:font='${fontArg}':fontsize=${overlay.fontSize}:fontcolor=${hexToFfmpegColor(overlay.color)}:x=(w-text_w)/2:y=${y}${boxArg}:enable='between(t,${start},${end})'[${nextLabel}]`,
    );
    compositeLabel = nextLabel;
  });

  filters.push(`[${compositeLabel}]format=yuv420p[vout]`);

  const audioClips = clips.filter((c) => {
    const media = mediaById.get(c.mediaItemId);
    return media && media.hasAudio && !c.audio.muted;
  });

  const audioLabels: string[] = [];
  audioClips.forEach((clip, idx) => {
    const inputIdx = inputIndexByMediaId.get(clip.mediaItemId)!;
    const label = `a${idx}`;
    const chain: string[] = [];
    chain.push(`atrim=start=${clip.sourceIn.toFixed(3)}:end=${clip.sourceOut.toFixed(3)}`);
    chain.push('asetpts=PTS-STARTPTS');
    if (clip.reversed) chain.push('areverse');
    const tempo = atempoChain(clip.speed);
    if (tempo) chain.push(tempo);
    chain.push('aformat=channel_layouts=stereo');
    chain.push(`volume=${(clip.audio.volume / 100).toFixed(3)}`);
    if (clip.audio.fadeInSeconds > 0) {
      chain.push(`afade=t=in:st=0:d=${clip.audio.fadeInSeconds.toFixed(3)}`);
    }
    if (clip.audio.fadeOutSeconds > 0) {
      const fadeStart = Math.max(0, clip.duration - clip.audio.fadeOutSeconds);
      chain.push(`afade=t=out:st=${fadeStart.toFixed(3)}:d=${clip.audio.fadeOutSeconds.toFixed(3)}`);
    }
    const delayMs = Math.round(clip.startTime * 1000);
    chain.push(`adelay=${delayMs}|${delayMs}`);

    filters.push(`[${inputIdx}:a]${chain.join(',')}[${label}]`);
    audioLabels.push(`[${label}]`);
  });

  if (audioLabels.length > 0) {
    filters.push(
      `${audioLabels.join('')}amix=inputs=${audioLabels.length}:duration=longest:dropout_transition=0[aout]`,
    );
  } else {
    filters.push(`anullsrc=channel_layout=stereo:sample_rate=48000:d=${totalDuration}[aout]`);
  }

  return {
    inputArgs,
    filterComplex: filters.join(';'),
    videoOutLabel: 'vout',
    audioOutLabel: 'aout',
    totalDuration,
  };
}

let activeProcess: ChildProcessWithoutNullStreams | null = null;

function parseTimeToSeconds(timeStr: string): number {
  const match = /(\d+):(\d+):(\d+\.?\d*)/.exec(timeStr);
  if (!match) return 0;
  const [, h, m, s] = match;
  return Number(h) * 3600 + Number(m) * 60 + Number(s);
}

async function tryEncode(
  encoder: string,
  request: ExportRequest,
  graph: BuiltGraph,
  onProgress: (percent: number) => void,
): Promise<void> {
  const args = [
    ...graph.inputArgs,
    '-filter_complex',
    graph.filterComplex,
    '-map',
    `[${graph.videoOutLabel}]`,
    '-map',
    `[${graph.audioOutLabel}]`,
    '-c:v',
    encoder,
    '-b:v',
    request.videoBitrate,
    '-c:a',
    'aac',
    '-b:a',
    '192k',
    '-pix_fmt',
    'yuv420p',
    '-y',
    request.outputPath,
  ];

  await new Promise<void>((resolve, reject) => {
    const proc = spawn(ffmpegPath, args);
    activeProcess = proc;
    let stderr = '';

    proc.stderr.on('data', (chunk: Buffer) => {
      const text = chunk.toString();
      stderr += text;
      const match = /time=(\d+:\d+:\d+\.?\d*)/.exec(text);
      if (match) {
        const seconds = parseTimeToSeconds(match[1]);
        onProgress(Math.min(100, (seconds / graph.totalDuration) * 100));
      }
    });

    proc.on('error', reject);
    proc.on('close', (code) => {
      activeProcess = null;
      if (code === 0) resolve();
      else reject(new Error(`ffmpeg (${encoder}) exited with code ${code}: ${stderr.slice(-2000)}`));
    });
  });
}

export async function runTimelineExport(
  request: ExportRequest,
  onProgress: (percent: number) => void,
): Promise<void> {
  const graph = buildGraph(request);
  const encoders = ENCODER_CHAINS[request.codec];

  let lastError: Error | null = null;
  for (const encoder of encoders) {
    try {
      await tryEncode(encoder, request, graph, onProgress);
      return;
    } catch (err) {
      lastError = err as Error;
    }
  }
  throw lastError ?? new Error('Export failed: no encoder succeeded');
}

export function cancelExport(): boolean {
  if (activeProcess) {
    activeProcess.kill();
    activeProcess = null;
    return true;
  }
  return false;
}
