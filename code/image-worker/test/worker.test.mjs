import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import sharp from 'sharp';
import { createClient } from '../src/client.mjs';
import { runJob } from '../src/index.mjs';

async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), 'memay-job-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const input = randomUUID();
  const path = join(root, 'staging', input);
  await mkdir(path, { recursive: true });
  await writeFile(join(path, 'input'), await sharp({
    create: { width: 3, height: 3, channels: 3, background: 'green' },
  }).jpeg().toBuffer());
  return { root, job: { jobId: randomUUID(), token: randomUUID(), mediaId: randomUUID(),
    generationId: randomUUID(), kind: 'PROCESS', inputKey: 'staging/' + input + '/input', recipeVersion: 'v1' } };
}

test('sends an authenticated complete manifest using the subprocess encoder', async t => {
  const { root, job } = await fixture(t);
  const calls = [];
  const client = createClient('http://worker.test:8081', 'fixture', async (url, options) => {
    assert.equal(url.pathname, '/actuator/imagejobs');
    assert.equal(options.headers.Authorization, 'Bearer fixture');
    calls.push(JSON.parse(options.body));
    return new Response(null, { status: 204 });
  });
  assert.equal(await runJob(client, root, job), 'ready');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].command, 'COMPLETE');
  assert.equal(calls[0].token, job.token);
  const manifest = JSON.parse(calls[0].manifest);
  assert.equal(manifest.generationId, job.generationId);
  assert.equal(manifest.variants.length, 9);
});

test('lost heartbeat aborts processing and prevents completion', async t => {
  const { root, job } = await fixture(t);
  const client = {
    heartbeat: async () => { throw new Error('lease lost'); },
    complete: async () => assert.fail('must not complete without lease'),
    fail: async () => assert.fail('must not mutate lost lease'),
  };
  const processor = async (_args, signal) => new Promise((_, reject) => {
    if (signal.aborted) reject(signal.reason);
    else signal.addEventListener('abort', () => reject(signal.reason), { once: true });
  });
  assert.equal(await runJob(client, root, job, { heartbeatMs: 10, processor }), 'lease_lost');
});

test('rejects traversal without starting the encoder', async t => {
  const { root, job } = await fixture(t);
  const failures = [];
  const client = { fail: async (_job, code, retryable) => failures.push({ code, retryable }) };
  assert.equal(await runJob(client, root, { ...job, inputKey: 'staging/../input' },
    { processor: async () => assert.fail('invalid path reached processor') }), 'failed');
  assert.deepEqual(failures, [{ code: 'invalid_job', retryable: false }]);
});

test('decodes a WebP preview with the same recipe and emits only the 480 JPEG', async t => {
  const { root, job } = await fixture(t);
  await writeFile(join(root, job.inputKey), await sharp({
    create: { width: 5, height: 8, channels: 3, background: 'red' },
  }).webp().toBuffer());
  const client = {
    complete: async (_job, manifest) => {
      assert.deepEqual(manifest.variants.map(v => [v.name, v.mime, v.width, v.height]),
        [['480', 'image/jpeg', 5, 8]]);
      const output = await sharp(join(root, 'staging', job.token, 'output', '480.jpg')).metadata();
      assert.equal(output.format, 'jpeg');
    },
    fail: async () => assert.fail('valid preview must not fail'),
  };
  assert.equal(await runJob(client, root, { ...job, kind: 'PREVIEW' }), 'ready');
});

test('MIGRATE uses the full recipe output and the normal completion protocol', async t => {
  const { root, job } = await fixture(t);
  const manifests = [];
  const client = {
    complete: async (_job, manifest) => manifests.push(manifest),
    fail: async () => assert.fail('valid migration must not fail'),
  };
  assert.equal(await runJob(client, root, { ...job, kind: 'MIGRATE' }), 'ready');
  assert.equal(manifests[0].variants.length, 9);
  assert.equal(manifests[0].generationId, job.generationId);
});

test('REBUILD attests its pinned recipe and reports an unavailable recipe as a mismatch', async t => {
  const { root, job } = await fixture(t);
  const workerDigest = 'sha256:' + 'a'.repeat(64);
  const manifests = [], failures = [];
  const client = {
    complete: async (_job, manifest) => manifests.push(manifest),
    fail: async (_job, code, retryable) => failures.push([code, retryable]),
  };
  assert.equal(await runJob(client, root, { ...job, kind: 'REBUILD' }, { workerDigest }), 'ready');
  assert.equal(manifests[0].workerDigest, workerDigest);
  assert.match(manifests[0].configurationDigest, /^[a-f0-9]{64}$/);
  assert.equal(await runJob(client, root,
    { ...job, token: randomUUID(), kind: 'REBUILD', recipeVersion: 'unavailable' }, { workerDigest }), 'failed');
  assert.deepEqual(failures, [['recipe_mismatch', false]]);
});

test('banner PROCESS uses its isolated namespace with the real encoder', async t => {
  const { root, job } = await fixture(t);
  const { rename } = await import('node:fs/promises');
  await mkdir(join(root, 'banners'));
  await rename(join(root, 'staging'), join(root, 'banners', 'staging'));
  const manifests = [];
  assert.equal(await runJob({complete: async (_, m) => manifests.push(m), fail: async () => assert.fail('banner failed')},
    root, {...job, inputKey: 'banners/' + job.inputKey}), 'ready');
  assert.equal(manifests[0].variants.length, 9);
  await sharp(join(root, 'banners', 'staging', job.token, 'output', '1400.webp')).metadata();
});

test('banner namespace refuses a symlink and unknown prefixes', async t => {
  const { root, job } = await fixture(t);
  const { symlink } = await import('node:fs/promises');
  await symlink(root, join(root, 'banners'));
  for (const prefix of ['banners/', 'other/', '../']) {
    let failed = false;
    assert.equal(await runJob({fail: async () => {failed = true;}}, root, {...job, inputKey: prefix + job.inputKey},
      {processor: async () => assert.fail('invalid namespace reached encoder')}), 'failed');
    assert.ok(failed);
  }
});

test('missing encoder dependency keeps the public error code and records bounded stderr', async t => {
  const { root, job } = await fixture(t);
  const { cp } = await import('node:fs/promises');
  const { execFile: exec } = await import('node:child_process');
  const { promisify } = await import('node:util');
  const isolated = join(root, 'isolated-worker');
  await cp(new URL('../src/', import.meta.url), join(isolated, 'src'), { recursive: true });
  const script = `import {runJob} from './src/index.mjs'; const job=JSON.parse(process.argv[2]);
    await runJob({fail:async(_job,code)=>process.stdout.write(JSON.stringify({code})),
      complete:async()=>{throw Error('must not complete')}},process.argv[1],job);`;
  const result = await promisify(exec)(process.execPath, ['--input-type=module','-e',script,root,JSON.stringify(job)], {cwd:isolated});
  assert.deepEqual(JSON.parse(result.stdout), {code:'encode_failed'});
  assert.match(result.stderr, /ERR_MODULE_NOT_FOUND/);
  assert.match(result.stderr, /sharp/);
  assert.ok(result.stderr.length <= 4600, 'diagnostic stays bounded');
});

test('a worker out of file handles reports a retryable failure and stays up', async t => {
  const { root, job } = await fixture(t);
  const { execFile: exec } = await import('node:child_process');
  const { promisify } = await import('node:util');
  const script = `import {openSync} from 'node:fs'; import {runJob} from './src/index.mjs';
    process.stdout; process.stderr; // on macOS each needs one more handle to open
    const failures=[]; let full;
    try { for (;;) openSync('/dev/null','r'); } catch (error) { full=error.code; }
    const result=await runJob({fail:async(_job,code,retryable)=>failures.push([code,retryable]),
      complete:async()=>{throw Error('must not complete')}},process.argv[1],JSON.parse(process.argv[2]));
    await new Promise(done=>setTimeout(done,50));
    process.stdout.write(JSON.stringify({full,result,failures}));`;
  const { stdout, stderr } = await promisify(exec)('sh', ['-c', 'ulimit -n 64; exec "$0" "$@"', process.execPath,
    '--input-type=module', '-e', script, root, JSON.stringify(job)], { cwd: new URL('../', import.meta.url) });
  assert.deepEqual(JSON.parse(stdout), { full: 'EMFILE', result: 'failed', failures: [['encode_failed', true]] });
  assert.match(stderr, /image_encoder_failed: EMFILE/);
});
