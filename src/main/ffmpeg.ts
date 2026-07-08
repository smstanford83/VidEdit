import { spawn } from 'child_process';
import path from 'path';
import os from 'os';
import fs from 'fs';
import ffmpegStaticPath from 'ffmpeg-static';
import ffprobeStatic from 'ffprobe-static';

function unpackAsarPath(p: string): string {
  return p.replace('app.asar', 'app.asar.unpacked');
}

if (!ffmpegStaticPath) {
  throw new Error('ffmpeg-static did not provide a binary for this platform');
}

export const ffmpegPath = unpackAsarPath(ffmpegStaticPath);
export const ffprobePath = unpackAsarPath(ffprobeStatic.path);

function runProcess(bin: string, args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    const proc = spawn(bin, args);
    let stdout = '';
    let stderr = '';
    proc.stdout.on('data', (chunk) => (stdout += chunk.toString()));
    proc.stderr.on('data', (chunk) => (stderr += chunk.toString()));
    proc.on('error', reject);
    proc.on('close', (code) => {
      if (code === 0) resolve(stdout);
      else reject(new Error(`${path.basename(bin)} exited with code ${code}: ${stderr}`));
    });
  });
}

export interface MediaMetadata {
  duration: number;
  width: number | null;
  height: number | null;
  fps: number | null;
  hasAudio: boolean;
}

function parseFrameRate(rFrameRate: unknown): number | null {
  if (typeof rFrameRate !== 'string') return null;
  const [num, den] = rFrameRate.split('/').map(Number);
  if (!Number.isFinite(num) || !Number.isFinite(den) || den === 0) return null;
  return num / den;
}

export async function getMediaMetadata(filePath: string): Promise<MediaMetadata> {
  const stdout = await runProcess(ffprobePath, [
    '-v',
    'error',
    '-show_entries',
    'format=duration:stream=width,height,r_frame_rate,codec_type',
    '-of',
    'json',
    filePath,
  ]);
  const data = JSON.parse(stdout);
  const streams: { width?: number; height?: number; r_frame_rate?: string; codec_type?: string }[] =
    data.streams ?? [];
  const videoStream = streams.find((s) => typeof s.width === 'number');
  const hasAudio = streams.some((s) => s.codec_type === 'audio');
  const parsedDuration = parseFloat(data.format?.duration ?? '0');
  return {
    duration: Number.isFinite(parsedDuration) ? parsedDuration : 0,
    width: videoStream?.width ?? null,
    height: videoStream?.height ?? null,
    fps: videoStream ? parseFrameRate(videoStream.r_frame_rate) : null,
    hasAudio,
  };
}

export async function generateThumbnail(filePath: string, atSeconds = 0): Promise<string> {
  const outDir = path.join(os.tmpdir(), 'videdit-thumbnails');
  fs.mkdirSync(outDir, { recursive: true });
  const outputPath = path.join(outDir, `${path.basename(filePath)}-${Date.now()}.png`);

  await runProcess(ffmpegPath, [
    '-ss',
    String(atSeconds),
    '-i',
    filePath,
    '-frames:v',
    '1',
    '-vf',
    'scale=320:-1',
    '-y',
    outputPath,
  ]);

  return outputPath;
}

export async function generateWaveform(filePath: string): Promise<string> {
  const outDir = path.join(os.tmpdir(), 'videdit-waveforms');
  fs.mkdirSync(outDir, { recursive: true });
  const outputPath = path.join(outDir, `${path.basename(filePath)}-${Date.now()}.png`);

  await runProcess(ffmpegPath, [
    '-i',
    filePath,
    '-filter_complex',
    'showwavespic=s=1000x64:colors=0x3B82F6',
    '-frames:v',
    '1',
    '-y',
    outputPath,
  ]);

  return outputPath;
}

