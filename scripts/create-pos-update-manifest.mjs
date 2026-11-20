import { appendFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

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
const windowsSetup = files.find(path => /_x64-setup\.exe$/i.test(path));
const macArchive = files.find(path => /\.app\.tar\.gz$/i.test(path));
if (!windowsSetup || !files.includes(`${windowsSetup}.sig`)) throw new Error('Windows NSIS updater artifact or its signature is missing.');
if (!macArchive || !files.includes(`${macArchive}.sig`)) throw new Error('macOS updater archive or its signature is missing.');
const assetUrl = path => `https://github.com/${repository}/releases/download/${tag}/${encodeURIComponent(path.split(/[\\/]/).pop())}`;
const signature = path => readFileSync(`${path}.sig`, 'utf8').trim();
const manifest = {
  version,
  notes: `Aura POS ${version}`,
  pub_date: new Date().toISOString(),
  platforms: {
    'windows-x86_64': { url: assetUrl(windowsSetup), signature: signature(windowsSetup) },
    'darwin-aarch64': { url: assetUrl(macArchive), signature: signature(macArchive) },
  },
};
mkdirSync(root, { recursive: true });
writeFileSync(join(root, 'latest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `tag=${tag}\nversion=${version}\n`);
console.log(`Prepared signed update feed for ${tag}.`);
