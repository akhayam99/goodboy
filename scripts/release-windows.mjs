import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { draftIdOf, readAsset, replaceAsset } from './lib/githubRelease.mjs';
import { requiredEnv } from './lib/requiredEnv.mjs';
import { mergeWindowsUpdate } from './release-latest-json.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const LIST = 'latest.json';

export const windowsAssetsOf = ({ folder, product, version }) => {
  const name = `${product}_${version}_x64-setup.exe`;
  return {
    installer: { name, path: join(folder, name) },
    signature: { name: `${name}.sig`, path: join(folder, `${name}.sig`) },
  };
};

const openDraftOf = ({ repo, tag }) => {
  const id = draftIdOf({ repo, tag });
  if (id === null) {
    throw new Error(`there is no draft for ${tag}`);
  }
  return id;
};

const putList = ({ repo, tag, before, after }) => {
  const releaseId = openDraftOf({ repo, tag });
  const folder = mkdtempSync(join(tmpdir(), 'goodboy-release-'));
  const put = ({ text }) => {
    const path = join(folder, LIST);
    writeFileSync(path, text);
    replaceAsset({ repo, releaseId, name: LIST, path });
  };
  try {
    put({ text: after });
    if (readAsset({ repo, releaseId, name: LIST }) !== after) {
      throw new Error(`${LIST} did not arrive whole`);
    }
  } catch (error) {
    console.error(`${LIST} was not written, the one of the Mac is put back`);
    put({ text: before });
    throw error;
  }
};

const main = () => {
  const folder = process.argv[2];
  if (folder === undefined) {
    throw new Error('usage: release-windows.mjs <folder of the installer and its signature>');
  }
  const repo = requiredEnv({ name: 'GITHUB_REPOSITORY' });
  const tag = requiredEnv({ name: 'GITHUB_REF_NAME' });
  const { productName: product, version } = JSON.parse(
    readFileSync(join(ROOT, 'apps/desktop/src-tauri/tauri.conf.json'), 'utf8'),
  );
  const { installer, signature } = windowsAssetsOf({ folder, product, version });
  for (const { path } of [installer, signature]) {
    if (!existsSync(path)) {
      throw new Error(`${path} is missing, the draft was not touched`);
    }
  }
  const releaseId = openDraftOf({ repo, tag });
  const before = readAsset({ repo, releaseId, name: LIST });
  const merged = mergeWindowsUpdate({
    manifest: JSON.parse(before),
    signature: readFileSync(signature.path, 'utf8'),
    url: `https://github.com/${repo}/releases/download/${tag}/${installer.name}`,
    version,
  });
  replaceAsset({ repo, releaseId, ...installer });
  replaceAsset({ repo, releaseId, ...signature });
  putList({ repo, tag, before, after: JSON.stringify(merged, null, 2) });
};

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main();
}
