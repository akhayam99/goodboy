import { execFileSync } from 'node:child_process';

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

const assetsNamed = ({ repo, releaseId, name }) =>
  ghJson({ args: ['api', `repos/${repo}/releases/${releaseId}/assets?per_page=100`] }).filter(
    (asset) => asset.name === name,
  );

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

export const replaceAsset = ({ repo, releaseId, name, path }) => {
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
