import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { draftIdOf, dropAssets, ghJson, replaceAsset } from './lib/githubRelease.mjs';
import { requiredEnv } from './lib/requiredEnv.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const WINDOWS_FILE = /-setup\.exe(\.sig)?$/;
const UPDATER_PLATFORMS = [
  'darwin-aarch64',
  'darwin-x86_64',
  'darwin-universal',
  'darwin-aarch64-app',
  'darwin-x86_64-app',
  'darwin-universal-app',
];

export const macAssetsOf = ({ folder, product, version }) => {
  const base = `${product}_${version}_universal`;
  return {
    dmg: { name: `${base}.dmg`, path: join(folder, 'dmg', `${base}.dmg`) },
    archive: {
      name: `${base}.app.tar.gz`,
      path: join(folder, 'macos', `${product}.app.tar.gz`),
    },
    signature: {
      name: `${base}.app.tar.gz.sig`,
      path: join(folder, 'macos', `${product}.app.tar.gz.sig`),
    },
  };
};

export const updaterManifestOf = ({ version, notes, publishedAt, signature, url }) => ({
  version,
  notes,
  pub_date: publishedAt,
  platforms: Object.fromEntries(
    UPDATER_PLATFORMS.map((platform) => [platform, { signature, url }]),
  ),
});

const createDraft = ({ repo, tag, sha, name, notes }) =>
  ghJson({
    args: ['api', '--method', 'POST', `repos/${repo}/releases`, '--input', '-'],
    input: JSON.stringify({
      tag_name: tag,
      target_commitish: sha,
      name,
      body: notes,
      draft: true,
      prerelease: false,
    }),
  }).id;

const main = () => {
  const folder = process.argv[2];
  if (folder === undefined) {
    throw new Error('usage: release-draft.mjs <bundle folder>');
  }
  const repo = requiredEnv({ name: 'GITHUB_REPOSITORY' });
  const tag = requiredEnv({ name: 'GITHUB_REF_NAME' });
  const sha = requiredEnv({ name: 'GITHUB_SHA' });
  const config = JSON.parse(
    readFileSync(join(ROOT, 'apps/desktop/src-tauri/tauri.conf.json'), 'utf8'),
  );
  const { productName: product, version } = config;
  const { dmg, archive, signature } = macAssetsOf({ folder, product, version });
  for (const { path } of [dmg, archive, signature]) {
    if (!existsSync(path)) {
      throw new Error(`${path} is missing, no draft was touched`);
    }
  }
  const notes = execFileSync(process.execPath, [join(ROOT, 'scripts/release-notes.mjs'), tag], {
    encoding: 'utf8',
  }).trim();

  const releaseId =
    draftIdOf({ repo, tag }) ?? createDraft({ repo, tag, sha, name: `${product} ${tag}`, notes });
  dropAssets({ repo, releaseId, isDropped: ({ name }) => WINDOWS_FILE.test(name) });
  replaceAsset({ repo, releaseId, ...dmg });
  replaceAsset({ repo, releaseId, ...archive });
  replaceAsset({ repo, releaseId, ...signature });

  const manifest = updaterManifestOf({
    version,
    notes,
    publishedAt: new Date().toISOString(),
    signature: readFileSync(signature.path, 'utf8'),
    url: `https://github.com/${repo}/releases/download/${tag}/${archive.name}`,
  });
  const path = join(mkdtempSync(join(tmpdir(), 'goodboy-release-')), 'latest.json');
  writeFileSync(path, JSON.stringify(manifest, null, 2));
  replaceAsset({ repo, releaseId, name: 'latest.json', path });
};

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main();
}
