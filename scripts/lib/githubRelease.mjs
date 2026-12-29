import { execFileSync } from 'node:child_process';

const TRIES = 3;
const PAUSE_MS = 1000;

export const gh = ({ args, input }) =>
  execFileSync('gh', args, {
    encoding: 'utf8',
    input,
    maxBuffer: 64 * 1024 * 1024,
    stdio: ['pipe', 'pipe', 'inherit'],
  });

export const ghJson = ({ args, input }) => JSON.parse(gh({ args, input }));

export const draftIdOf = ({ repo, tag }) => {
  const releases = ghJson({
    args: ['release', 'list', '--repo', repo, '--limit', '1000', '--json', 'tagName,isDraft'],
  }).filter(({ tagName }) => tagName === tag);
  if (releases.length === 0) {
    return null;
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

const retried = ({ step }) => {
  for (let tried = 1; ; tried += 1) {
    try {
      return step();
    } catch (error) {
      if (tried === TRIES) {
        throw error;
      }
      console.error(`refused, try ${tried + 1} of ${TRIES}`);
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, PAUSE_MS);
    }
  }
};

export const assetsOf = ({ repo, releaseId }) =>
  ghJson({ args: ['api', `repos/${repo}/releases/${releaseId}/assets?per_page=100`] });

const assetsNamed = ({ repo, releaseId, name }) =>
  assetsOf({ repo, releaseId }).filter((asset) => asset.name === name);

export const dropAssets = ({ repo, releaseId, isDropped }) => {
  for (const { id, name } of assetsOf({ repo, releaseId }).filter(isDropped)) {
    gh({ args: ['api', '--method', 'DELETE', `repos/${repo}/releases/assets/${id}`] });
    console.log(`removed ${name}`);
  }
};

export const readAsset = ({ repo, releaseId, name }) => {
  const found = assetsNamed({ repo, releaseId, name });
  if (found.length !== 1) {
    throw new Error(`expected one ${name} on the release, found ${found.length}`);
  }
  return gh({
    args: [
      'api',
      `repos/${repo}/releases/assets/${found[0].id}`,
      '-H',
      'Accept: application/octet-stream',
    ],
  });
};

const uploadOnce = ({ repo, releaseId, name, path }) => {
  for (const asset of assetsNamed({ repo, releaseId, name })) {
    gh({ args: ['api', '--method', 'DELETE', `repos/${repo}/releases/assets/${asset.id}`] });
  }
  const label = encodeURIComponent(name);
  gh({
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
};

export const replaceAsset = (asset) => retried({ step: () => uploadOnce(asset) });
