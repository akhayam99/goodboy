import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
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

const gh = ({ args, input }) =>
  execFileSync('gh', args, {
    encoding: 'utf8',
    input,
    maxBuffer: 64 * 1024 * 1024,
    stdio: ['pipe', 'pipe', 'inherit'],
  });

const ghJson = ({ args, input }) => JSON.parse(gh({ args, input }));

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

const draftIdOf = ({ repo, tag, sha, name, notes }) => {
  const releases = ghJson({
    args: ['release', 'list', '--repo', repo, '--limit', '1000', '--json', 'tagName,isDraft'],
  }).filter(({ tagName }) => tagName === tag);
  if (releases.length === 0) {
    return createDraft({ repo, tag, sha, name, notes });
  }
  if (releases.length > 1) {
    throw new Error(`expected at most one release for ${tag}, found ${releases.length}`);
  }
  if (releases[0].isDraft !== true) {
    throw new Error(`the release for ${tag} is already published`);
  }
  return ghJson({ args: ['release', 'view', tag, '--repo', repo, '--json', 'databaseId'] })
    .databaseId;
};

const replaceAsset = ({ repo, releaseId, name, path }) => {
  const assets = ghJson({
    args: ['api', `repos/${repo}/releases/${releaseId}/assets?per_page=100`],
  });
  for (const asset of assets.filter((entry) => entry.name === name)) {
    gh({ args: ['api', '--method', 'DELETE', `repos/${repo}/releases/assets/${asset.id}`] });
  }
  const label = encodeURIComponent(name);
  const uploaded = ghJson({
    args: [
      'api',
      '--method',
      'POST',
      `https://uploads.github.com/repos/${repo}/releases/${releaseId}/assets?name=${label}&label=${label}`,
      '-H',
      'Content-Type: application/octet-stream',
      '--input',
      path,
    ],
  });
  console.log(`uploaded ${name}`);
  return uploaded.id;
};

const requiredEnv = ({ name }) => {
  const value = process.env[name];
  if (value === undefined || value === '') {
    throw new Error(`${name} is not set`);
  }
  return value;
};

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

  const releaseId = draftIdOf({ repo, tag, sha, name: `${product} ${tag}`, notes });
  replaceAsset({ repo, releaseId, ...dmg });
  const archiveId = replaceAsset({ repo, releaseId, ...archive });
  replaceAsset({ repo, releaseId, ...signature });

  const manifest = updaterManifestOf({
    version,
    notes,
    publishedAt: new Date().toISOString(),
    signature: readFileSync(signature.path, 'utf8'),
    url: `https://api.github.com/repos/${repo}/releases/assets/${archiveId}`,
  });
  const path = join(mkdtempSync(join(tmpdir(), 'goodboy-release-')), 'latest.json');
  writeFileSync(path, JSON.stringify(manifest, null, 2));
  replaceAsset({ repo, releaseId, name: 'latest.json', path });
};

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main();
}
