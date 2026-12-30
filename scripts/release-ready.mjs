import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { assetsOf, draftIdOf, readAsset } from './lib/githubRelease.mjs';
import { requiredEnv } from './lib/requiredEnv.mjs';
import { hasWindowsUpdate } from './release-latest-json.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const NEEDED = [
  /\.dmg$/,
  /\.app\.tar\.gz$/,
  /\.app\.tar\.gz\.sig$/,
  /^latest\.json$/,
  /\.AppImage$/,
  /\.deb$/,
  /\.rpm$/,
];

const fileOf = ({ url }) => decodeURIComponent(new URL(url).pathname.split('/').at(-1));

export const faultOf = ({ names, list, version }) => {
  const missing = NEEDED.find((pattern) => !names.some((name) => pattern.test(name)));
  if (missing !== undefined) {
    return `the draft has no asset matching ${missing.source}`;
  }
  const manifest = JSON.parse(list);
  if (manifest.version !== version) {
    return `latest.json is for ${manifest.version}, not for ${version}`;
  }
  const entries = Object.entries(manifest.platforms ?? {});
  if (!entries.some(([key]) => key.startsWith('darwin-'))) {
    return 'latest.json has no Mac entry';
  }
  const [lost] = entries.find(([, entry]) => !names.includes(fileOf(entry))) ?? [];
  return lost === undefined
    ? null
    : `latest.json names a file for ${lost} that is not on the draft`;
};

const main = () => {
  const repo = requiredEnv({ name: 'GITHUB_REPOSITORY' });
  const tag = requiredEnv({ name: 'GITHUB_REF_NAME' });
  const { version } = JSON.parse(
    readFileSync(join(ROOT, 'apps/desktop/src-tauri/tauri.conf.json'), 'utf8'),
  );
  const releaseId = draftIdOf({ repo, tag });
  if (releaseId === null) {
    throw new Error(`there is no draft for ${tag}`);
  }
  const names = assetsOf({ repo, releaseId }).map(({ name }) => name);
  const list = names.includes('latest.json')
    ? readAsset({ repo, releaseId, name: 'latest.json' })
    : null;
  const fault = faultOf({ names, list, version });
  if (fault !== null) {
    throw new Error(`${fault}. Do not publish: run the sign job again`);
  }
  const isWindowsIn = hasWindowsUpdate({ manifest: JSON.parse(list) });
  console.log(`the draft can be published, ${isWindowsIn ? 'with' : 'without'} Windows`);
};

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main();
}
