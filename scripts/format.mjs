import { execFile } from 'node:child_process';
import { readdir, stat } from 'node:fs/promises';
import { availableParallelism } from 'node:os';
import { join, resolve } from 'node:path';

const mode = process.argv[2];
if (mode !== '--check' && mode !== '--write') {
  console.error('Usage: bun scripts/format.mjs <--check|--write> [files...]');
  process.exit(2);
}

const explicitFiles = process.argv.slice(3);
const root = process.cwd();

async function walkDir(relDir, out = []) {
  const entries = await readdir(join(root, relDir), { withFileTypes: true });
  for (const entry of entries) {
    const relPath = `${relDir}/${entry.name}`;
    if (entry.isDirectory()) await walkDir(relPath, out);
    else if (entry.isFile()) out.push(relPath);
  }
  return out;
}

async function defaultTargets() {
  const targets = await walkDir('src');
  targets.push('astro.config.mjs', 'package.json');
  for (const entry of await readdir(join(root, 'scripts'), {
    withFileTypes: true,
  })) {
    if (entry.isFile() && /\.(?:js|mjs)$/.test(entry.name)) {
      targets.push(`scripts/${entry.name}`);
    }
  }
  for (const entry of await readdir(join(root, '.github/workflows'), {
    withFileTypes: true,
  })) {
    if (entry.isFile() && /\.yml$/.test(entry.name)) {
      targets.push(`.github/workflows/${entry.name}`);
    }
  }
  return targets;
}

const files = explicitFiles.length > 0 ? explicitFiles : await defaultTargets();
if (files.length === 0) process.exit(0);

const sized = await Promise.all(
  files.map(async (file) => ({
    file,
    size: (await stat(resolve(root, file))).size,
  })),
);
// Largest-Processing-Time-First (LPT) bin packing keeps multi-thousand-line MDX
// benchmark posts evenly distributed across all Prettier worker processes.
sized.sort((a, b) => b.size - a.size);

const totalAllBytes = sized.reduce((sum, item) => sum + item.size, 0);
// Cap at 4 workers (matching 4-vCPU CI runners) and require >= 512 KB per extra
// worker so Prettier cold-start overhead never outweighs parallel parse gains.
const workerCount = Math.max(
  1,
  Math.min(
    4,
    sized.length,
    Math.max(1, Math.ceil(totalAllBytes / (512 * 1024))),
    availableParallelism(),
  ),
);
const buckets = Array.from({ length: workerCount }, () => ({
  totalBytes: 0,
  files: [],
}));

for (const item of sized) {
  let lightest = buckets[0];
  for (let i = 1; i < buckets.length; i++) {
    if (buckets[i].totalBytes < lightest.totalBytes) lightest = buckets[i];
  }
  lightest.files.push(item.file);
  lightest.totalBytes += item.size;
}

const prettierBin = resolve(root, 'node_modules/prettier/bin/prettier.cjs');

function runBucket(bucketFiles) {
  return new Promise((resolveBucket) => {
    execFile(
      process.execPath,
      [prettierBin, '--ignore-unknown', mode, ...bucketFiles],
      { cwd: root, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 },
      (error, stdout = '', stderr = '') => {
        resolveBucket({
          ok: !error,
          code: error && typeof error.code === 'number' ? error.code : 1,
          stdout: String(stdout),
          stderr: String(stderr),
        });
      },
    );
  });
}

if (mode === '--check') {
  console.log(
    `Checking formatting across ${sized.length} files (${workerCount} parallel workers)...`,
  );
}

const results = await Promise.all(
  buckets.filter((b) => b.files.length > 0).map((b) => runBucket(b.files)),
);

let failed = false;
for (const res of results) {
  if (!res.ok) {
    failed = true;
    if (res.stdout) process.stdout.write(res.stdout);
    if (res.stderr) process.stderr.write(res.stderr);
  } else if (mode === '--write' && res.stderr) {
    process.stderr.write(res.stderr);
  }
}

if (failed) {
  process.exit(1);
}
console.log(
  mode === '--check'
    ? 'All matched files use Prettier code style!'
    : `Formatted ${sized.length} files across ${workerCount} workers.`,
);
