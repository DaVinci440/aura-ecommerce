import { appendFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';

const root = process.argv[2];
const repository = process.env.GITHUB_REPOSITORY;
if (!root || !repository) throw new Error('Expected an artifact directory and GITHUB_REPOSITORY.');
const config = JSON.parse(readFileSync('apps/pos/src-tauri/tauri.conf.json', 'utf8'));
const version = config.version;
const tag = `aura-pos-v${version}`;
const files = [];
function walk(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) walk(path);
    else files.push(path);
  }
}
walk(root);
const normalizePath = path => path.replaceAll('\\', '/').replace(/\/+/g, '/').toLowerCase();
const filesByNormalizedPath = new Map(files.map(path => [normalizePath(path), path]));
const findFile = pattern => files.find(path => pattern.test(basename(path.replaceAll('\\', '/'))));
const findSignature = path => filesByNormalizedPath.get(normalizePath(`${path}.sig`));
const windowsSetup = findFile(/_x64-setup\.exe$/i);
const windowsSignature = windowsSetup && findSignature(windowsSetup);
const macArchive = findFile(/\.app\.tar\.gz$/i);
const macSignature = macArchive && findSignature(macArchive);
if (!windowsSetup || !windowsSignature) {
  throw new Error(`Windows NSIS updater artifact or its signature is missing. Found: ${files.map(path => basename(path.replaceAll('\\', '/'))).join(', ') || '(no files)'}`);
}
if (!macArchive || !macSignature) {
  throw new Error(`macOS updater archive or its signature is missing. Expected *.app.tar.gz and *.app.tar.gz.sig under the universal-apple-darwin bundle. Found: ${files.map(path => basename(path.replaceAll('\\', '/'))).join(', ') || '(no files)'}`);
}
const assetUrl = path => `https://github.com/${repository}/releases/download/${tag}/${encodeURIComponent(basename(path.replaceAll('\\', '/')))}`;
const signature = path => readFileSync(path, 'utf8').trim();
const macUpdate = { url: assetUrl(macArchive), signature: signature(macSignature) };
const manifest = {
  version,
  notes: `Aura POS ${version}`,
  pub_date: new Date().toISOString(),
  platforms: {
    'windows-x86_64': { url: assetUrl(windowsSetup), signature: signature(windowsSignature) },
    'darwin-aarch64': macUpdate,
    'darwin-x86_64': macUpdate,
  },
};
mkdirSync(root, { recursive: true });
writeFileSync(join(root, 'latest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `tag=${tag}\nversion=${version}\n`);
console.log(`Prepared signed update feed for ${tag}.`);
