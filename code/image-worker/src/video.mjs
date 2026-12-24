import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { constants } from 'node:fs';
import { open, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { recipes } from './recipes.mjs';

const exec = promisify(execFile);
// Shorter than the parent's 180 seconds, so a hung ffmpeg fails here first; index.mjs kills the group on abort.
const timeoutMs = 150_000;
// A video cut off on its way here still claims its full length and encodes without an error, only shorter.
// Not in the recipe, whose registered hash must not change.
const minOutputSeconds = 4;

const failure = code => Object.assign(new Error(code), { code });

async function checkInput(path, limit) {
  const file = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW);
  try {
    const stat = await file.stat();
    if (!stat.isFile() || stat.size < 1 || stat.size > limit) throw failure('invalid_video');
  } finally {
    await file.close();
  }
}

export async function processVideo({ inputPath, outputDir, mediaId, generationId, recipeVersion }) {
  if (!Object.hasOwn(recipes, recipeVersion)) throw failure('unknown_recipe');
  const recipe = recipes[recipeVersion];
  await checkInput(inputPath, recipe.maxInputBytes);

  const deadline = Date.now() + timeoutMs;
  async function tool(command, args) {
    try {
      return await exec(command, args, { timeout: Math.max(1, deadline - Date.now()), killSignal: 'SIGKILL' });
    } catch (error) {
      // Only a non-zero exit blames the file; a timeout, a signal or a missing binary can be retried.
      if (typeof error.code === 'number') throw failure('invalid_video');
      throw error;
    }
  }
  // The upload is untrusted: force the MP4/MOV demuxer and let it read local files only.
  const source = ['-protocol_whitelist', 'file', '-f', 'mov'];

  async function seconds(path) {
    const { stdout } = await tool('ffprobe', ['-v', 'error', ...source, '-select_streams', 'v:0',
      '-show_entries', 'stream=codec_type,duration:format=duration', '-of', 'json', path]);
    const { streams, format } = JSON.parse(stdout);
    const duration = Number(streams?.[0]?.duration ?? format?.duration);
    if (!streams?.length || !Number.isFinite(duration)) throw failure('invalid_video');
    return duration;
  }
  if (await seconds(inputPath) < recipe.minSeconds) throw failure('video_too_short');

  const { width, height } = recipe;
  const video = join(outputDir, height + '.mp4');
  const poster = join(outputDir, height + '.jpg');
  await tool('ffmpeg', ['-nostdin', '-v', 'error', '-threads', '1', ...source, '-i', inputPath,
    '-map', '0:v:0', '-map', '0:a:0?', '-t', String(recipe.seconds), '-sn', '-dn',
    '-map_metadata', '-1', '-map_chapters', '-1',
    '-vf', `fps=${recipe.fps},scale=${width}:${height}:force_original_aspect_ratio=increase,`
      + `crop=${width}:${height},setsar=1,format=yuv420p`,
    '-c:v', 'libx264', '-preset', 'medium', '-profile:v', 'high',
    '-b:v', recipe.bitrate, '-maxrate', '900k', '-bufsize', '1400k',
    // Down to mono first: loudnorm has to measure what will actually be played.
    '-af', `aformat=channel_layouts=mono,loudnorm=${recipe.loudness}`,
    '-c:a', 'aac', '-b:a', recipe.audioBitrate, '-ar', '48000',
    '-threads', '1', '-movflags', '+faststart', video]);
  if (await seconds(video) < minOutputSeconds) throw failure('invalid_video');
  await tool('ffmpeg', ['-nostdin', '-v', 'error', '-i', video,
    '-frames:v', '1', '-q:v', '3', '-map_metadata', '-1', poster]);

  const { stdout } = await tool('ffprobe', ['-v', 'error', ...source, '-select_streams', 'a',
    '-show_entries', 'stream=codec_type', '-of', 'json', video]);
  const sound = JSON.parse(stdout).streams.length > 0;

  const variants = [];
  for (const [path, extension, mime] of [[video, 'mp4', 'video/mp4'], [poster, 'jpg', 'image/jpeg']]) {
    const data = await readFile(path);
    const name = String(height);
    variants.push({ name, key: `derived/${mediaId}/${generationId}/${name}.${extension}`, mime,
      width, height, bytes: data.length, sha256: createHash('sha256').update(data).digest('hex') });
  }
  return { mediaId, generationId, recipeVersion, variants, sound };
}
