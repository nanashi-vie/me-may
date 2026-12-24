import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { mkdtemp, mkdir, readdir, readFile, rename, rm, stat, truncate, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { promisify } from 'node:util';
import sharp from 'sharp';
import { runJob } from '../src/index.mjs';
import { recipes } from '../src/recipes.mjs';
import { processVideo } from '../src/video.mjs';

const run = promisify(execFile);
const ffmpeg = args => run('ffmpeg', ['-nostdin', '-v', 'error', ...args]);
const sha256 = data => createHash('sha256').update(data).digest('hex');
const colour = (size, seconds) => ['-f', 'lavfi', '-i', `testsrc2=size=${size}:rate=30:duration=${seconds}`];
const h264 = ['-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p'];

async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), 'memay-video-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const outputDir = join(root, 'output');
  await mkdir(outputDir);
  return { root, args: { inputPath: join(root, 'input'), outputDir, mediaId: randomUUID(),
    generationId: randomUUID(), recipeVersion: 'live-v1' } };
}

const clip = (path, size, seconds) => ffmpeg([...colour(size, seconds), ...h264, '-f', 'mp4', path]);

async function probe(path) {
  const { stdout } = await run('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', path]);
  return JSON.parse(stdout);
}

const noise = (amplitude, seconds) => `anoisesrc=color=pink:amplitude=${amplitude}:duration=${seconds}:sample_rate=48000`;

// A 6 second input with one sound track per lavfi source.
const soundClip = (path, ...sounds) => ffmpeg([...colour('360x640', 6),
  ...sounds.flatMap(source => ['-f', 'lavfi', '-t', '6', '-i', source]),
  '-map', '0:v', ...sounds.flatMap((_, i) => ['-map', `${i + 1}:a`]), ...h264, '-c:a', 'aac', '-f', 'mp4', path]);

const audioStreams = async path => (await probe(path)).streams.filter(s => s.codec_type === 'audio');

async function loudness(path) {
  const { stderr } = await run('ffmpeg', ['-nostdin', '-hide_banner', '-nostats', '-i', path,
    '-af', 'ebur128=framelog=verbose', '-f', 'null', '-']);
  return Number(/I:\s+(-?[\d.]+) LUFS/.exec(stderr)[1]);
}

test('v1 and hero-v1 keep their registered hashes', () => {
  assert.equal(sha256(JSON.stringify(recipes.v1)),
    '8a2db7a16ac2e1c2271e4213016b94da84c43b22c79329d6f9d9646c50be10ca');
  assert.equal(sha256(JSON.stringify(recipes['hero-v1'])),
    '41bc1183e4093c298b078c7a5d52097fb9b8fee6bf4046625cbc890cb78cd4f7');
});

test('live-v1 makes an upright 15 second clip with sound and a poster', async t => {
  const { args } = await fixture(t);
  await ffmpeg([...colour('1080x1920', 18), '-f', 'lavfi', '-i', 'sine=duration=18',
    '-c:v', 'libx265', '-preset', 'ultrafast', '-x265-params', 'log-level=error', '-tag:v', 'hvc1',
    '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-ac', '2', '-metadata', 'location=+10.7+106.6/', '-f', 'mov', args.inputPath]);
  assert.ok((await readFile(args.inputPath)).includes('+10.7+106.6'), 'fixture carries a location');

  const manifest = await processVideo(args);

  assert.deepEqual(Object.keys(manifest), ['mediaId', 'generationId', 'recipeVersion', 'variants', 'sound']);
  assert.equal(manifest.sound, true);
  assert.equal(manifest.mediaId, args.mediaId);
  assert.equal(manifest.generationId, args.generationId);
  assert.equal(manifest.recipeVersion, 'live-v1');
  assert.deepEqual(manifest.variants.map(v => [v.name, v.mime, v.width, v.height]),
    [['640', 'video/mp4', 360, 640], ['640', 'image/jpeg', 360, 640]]);
  for (const [variant, file] of [[manifest.variants[0], '640.mp4'], [manifest.variants[1], '640.jpg']]) {
    assert.equal(variant.key, `derived/${args.mediaId}/${args.generationId}/${file}`);
    const data = await readFile(join(args.outputDir, file));
    assert.equal(variant.bytes, data.length);
    assert.equal(variant.sha256, sha256(data));
    assert.ok(!data.includes('+10.7+106.6'));
  }
  const output = join(args.outputDir, '640.mp4');
  const { streams, format } = await probe(output);
  assert.equal(streams.length, 2);
  const [picture, sound] = streams;
  assert.deepEqual([picture.codec_name, picture.pix_fmt, picture.width, picture.height, picture.r_frame_rate],
    ['h264', 'yuv420p', 360, 640, '30/1']);
  assert.deepEqual([sound.codec_name, sound.channels, sound.sample_rate], ['aac', 1, '48000']);
  assert.ok(Math.abs(Number(format.duration) - 15) <= 0.1, `duration ${format.duration}`);
  assert.ok(!Object.keys(format.tags).some(key => key.startsWith('location')));
  const bytes = await readFile(output);
  assert.ok(bytes.indexOf('moov') < bytes.indexOf('mdat'), 'faststart');
  const poster = await sharp(join(args.outputDir, '640.jpg')).metadata();
  assert.deepEqual([poster.format, poster.width, poster.height, poster.exif], ['jpeg', 360, 640, undefined]);
});

test('evens out a quiet and a loud clip', async t => {
  for (const amplitude of [0.01, 0.9]) {
    const { args } = await fixture(t);
    await soundClip(args.inputPath, noise(amplitude, 6));
    await processVideo(args);
    const lufs = await loudness(join(args.outputDir, '640.mp4'));
    assert.ok(lufs >= -18 && lufs <= -14, `amplitude ${amplitude} came out at ${lufs} LUFS`);
  }
});

test('a clip without a sound track says so', async t => {
  const { args } = await fixture(t);
  await clip(args.inputPath, '360x640', 6);
  assert.equal((await processVideo(args)).sound, false);
  assert.equal((await probe(join(args.outputDir, '640.mp4'))).streams.length, 1);
});

test('a silent sound track does not break the clip', async t => {
  const { args } = await fixture(t);
  await soundClip(args.inputPath, 'anullsrc=r=48000:cl=stereo');
  assert.equal((await processVideo(args)).sound, true);
});

test('takes the first of two sound tracks', async t => {
  const { args } = await fixture(t);
  await soundClip(args.inputPath, noise(0.1, 6), 'sine=duration=6');
  assert.equal((await audioStreams(args.inputPath)).length, 2);
  await processVideo(args);
  assert.equal((await audioStreams(join(args.outputDir, '640.mp4'))).length, 1);
});

test('crops a landscape clip and keeps a 6 second one whole', async t => {
  const { args } = await fixture(t);
  await clip(args.inputPath, '1920x1080', 6);
  await processVideo(args);
  const { streams, format } = await probe(join(args.outputDir, '640.mp4'));
  assert.deepEqual([streams[0].width, streams[0].height, Number(format.duration)], [360, 640, 6]);
});

test('honours the rotation flag of a phone video', async t => {
  const { root, args } = await fixture(t);
  const flat = join(root, 'flat.mp4');
  await ffmpeg(['-f', 'lavfi', '-i', 'color=red:size=320x360:rate=30:duration=6',
    '-f', 'lavfi', '-i', 'color=blue:size=320x360:rate=30:duration=6',
    '-filter_complex', 'hstack', ...h264, flat]);
  await ffmpeg(['-display_rotation', '90', '-i', flat, '-c', 'copy', '-f', 'mp4', args.inputPath]);
  await processVideo(args);
  const { data, info } = await sharp(join(args.outputDir, '640.jpg')).raw().toBuffer({ resolveWithObject: true });
  const pixel = (x, y) => [...data.subarray((y * info.width + x) * info.channels).subarray(0, 3)];
  const far = (a, b) => a.some((value, i) => Math.abs(value - b[i]) > 100);
  assert.ok(far(pixel(90, 80), pixel(90, 560)), 'top and bottom differ');
  assert.ok(!far(pixel(90, 80), pixel(270, 80)), 'top row is one colour');
  assert.ok(!far(pixel(90, 560), pixel(270, 560)), 'bottom row is one colour');
});

test('accepts 4.9 seconds, rejects 3 seconds', async t => {
  const accepted = await fixture(t);
  await clip(accepted.args.inputPath, '360x640', 4.9);
  assert.equal((await processVideo(accepted.args)).variants.length, 2);
  const rejected = await fixture(t);
  await clip(rejected.args.inputPath, '360x640', 3);
  await assert.rejects(processVideo(rejected.args), { code: 'video_too_short' });
});

test('rejects a renamed image, a playlist, sound only and an oversized file', async t => {
  const reject = async prepare => {
    const { root, args } = await fixture(t);
    await prepare(args.inputPath, root);
    await assert.rejects(processVideo(args), { code: 'invalid_video' });
    assert.deepEqual(await readdir(args.outputDir), []);
  };
  await reject(async path => writeFile(path, await sharp({
    create: { width: 360, height: 640, channels: 3, background: 'red' },
  }).png().toBuffer()));
  await reject(async (path, root) => {
    await clip(join(root, 'other.mp4'), '360x640', 6);
    await writeFile(path, `#EXTM3U\n#EXT-X-TARGETDURATION:6\n#EXTINF:6,\n${join(root, 'other.mp4')}\n#EXT-X-ENDLIST\n`);
  });
  await reject(path => ffmpeg(['-f', 'lavfi', '-i', 'sine=duration=6', '-c:a', 'aac', '-f', 'mp4', path]));
  await reject(async path => {
    await clip(path, '360x640', 6);
    await truncate(path, recipes['live-v1'].maxInputBytes + 1);
    assert.equal((await stat(path)).size, 30 * 1024 * 1024 + 1);
  });
  await reject(path => writeFile(path, ''));
});

test('rejects a video whose end never arrived, though its header promises 10 seconds', async t => {
  const { root, args } = await fixture(t);
  const whole = join(root, 'whole.mp4');
  await ffmpeg([...colour('360x640', 10), ...h264, '-movflags', '+faststart', whole]);
  const data = await readFile(whole);
  await writeFile(args.inputPath, data.subarray(0, Math.floor(data.length / 5)));
  assert.equal(Number((await probe(args.inputPath)).format.duration), 10, 'the input still claims 10 seconds');
  await assert.rejects(processVideo(args), { code: 'invalid_video' });
});

async function bannerJob(t, seconds, size = '360x640') {
  const root = await mkdtemp(join(tmpdir(), 'memay-video-job-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const input = randomUUID();
  const folder = join(root, 'banners', 'staging', input);
  await mkdir(folder, { recursive: true });
  if (seconds) {
    await clip(join(folder, 'clip.mp4'), size, seconds);
    await rename(join(folder, 'clip.mp4'), join(folder, 'input'));
  } else {
    await writeFile(join(folder, 'input'), 'not a video');
  }
  return { root, job: { jobId: randomUUID(), token: randomUUID(), mediaId: randomUUID(), generationId: randomUUID(),
    kind: 'PROCESS', inputKey: `banners/staging/${input}/input`, recipeVersion: 'live-v1' } };
}

test('runJob completes a live clip from the banner namespace', async t => {
  const { root, job } = await bannerJob(t, 6);
  const manifests = [];
  const client = { complete: async (_job, manifest) => manifests.push(manifest), fail: async () => assert.fail('failed') };
  assert.equal(await runJob(client, root, job), 'ready');
  assert.deepEqual(manifests[0].variants.map(v => v.mime), ['video/mp4', 'image/jpeg']);
  assert.deepEqual((await readdir(join(root, 'banners', 'staging', job.token, 'output'))).sort(),
    ['640.jpg', '640.mp4']);
});

test('aborting a job mid-encode leaves no ffmpeg behind', async t => {
  const { root, job } = await bannerJob(t, 10, '1080x1920');
  const encoding = async () => {
    const { stdout } = await run('ps', ['-A', '-ww', '-o', 'command=']);
    return stdout.split('\n').some(line => line.includes('ffmpeg ') && line.includes(root));
  };
  let seen = false;
  const client = {
    heartbeat: async () => {
      if (!await encoding()) return;
      seen = true;
      throw new Error('lease lost');
    },
    complete: async () => assert.fail('the encode finished before the abort'),
    fail: async () => assert.fail('must not mutate lost lease'),
  };
  assert.equal(await runJob(client, root, job, { heartbeatMs: 20 }), 'lease_lost');
  assert.ok(seen, 'aborted while ffmpeg was running');
  await sleep(100);
  assert.equal(await encoding(), false);
});

test('runJob reports video errors once, without a retry', async t => {
  for (const [seconds, code] of [[0, 'invalid_video'], [3, 'video_too_short']]) {
    const { root, job } = await bannerJob(t, seconds);
    const failures = [];
    const client = {
      complete: async () => assert.fail('must not complete'),
      fail: async (_job, failure, retryable) => failures.push([failure, retryable]),
    };
    assert.equal(await runJob(client, root, job), 'failed');
    assert.deepEqual(failures, [[code, false]]);
  }
});
