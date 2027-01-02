import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ADVISORY_PROOFS, RELEASE_PROOFS, TEST_PROOFS } from './lib/releaseProofs.mjs';
import { requiredEnv } from './lib/requiredEnv.mjs';
import { mainSourceOf, proofLine, pullRequestSourceOf, readProofs } from './lib/treeProof.mjs';

const TRIES = 3;
const PAUSE_MS = 2_000;
const POLL_MS = 60_000;
const GRACE_MS = 5 * 60_000;
const LIMIT_MS = 50 * 60_000;

const pause = ({ ms }) =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

export const readerOf = ({ token, request = fetch, wait = pause }) => {
  return async ({ path }) => {
    for (let tried = 1; ; tried += 1) {
      const response = await request(`https://api.github.com/${path}`, {
        headers: {
          Accept: 'application/vnd.github+json',
          Authorization: `Bearer ${token}`,
          'X-GitHub-Api-Version': '2022-11-28',
        },
      }).catch((error) => ({ ok: false, status: error.message }));
      if (response.ok) {
        return response.json();
      }
      if (tried === TRIES) {
        throw new Error(`GitHub answered ${response.status} for ${path}`);
      }
      await wait({ ms: PAUSE_MS * tried });
    }
  };
};

export const isTestedAlready = async ({ read, repo, commit, log = console.log }) => {
  try {
    const source = await pullRequestSourceOf({ read, repo, ...commit });
    if (source === null) {
      log('no pull request surely tested this tree, every test runs');
      return false;
    }
    const { missing } = await readProofs({ read, repo, sources: [source], proofs: TEST_PROOFS });
    if (missing.length > 0) {
      log(
        `${source.sha} has this tree without ${proofLine({ proof: missing[0] })}, every test runs`,
      );
      return false;
    }
    log(`every test of this tree passed on ${source.sha}`);
    return true;
  } catch (error) {
    log(`the proof could not be read, every test runs: ${error.message}`);
    return false;
  }
};

const sourcesOf = async ({ read, repo, commit }) => {
  const onMain = await mainSourceOf({ read, repo, sha: commit.sha });
  if (onMain === null) {
    return [];
  }
  const onRequest = await pullRequestSourceOf({ read, repo, ...commit });
  return onRequest === null ? [onMain] : [onMain, onRequest];
};

export const advisoryLines = async ({ read, repo, commit, proofs = ADVISORY_PROOFS }) => {
  try {
    const sources = await sourcesOf({ read, repo, commit });
    const { missing } = await readProofs({ read, repo, sources, proofs });
    return missing.map((proof) => `not green, and not needed: ${proofLine({ proof })}`);
  } catch (error) {
    return [`the checks that are not needed could not be read: ${error.message}`];
  }
};

export const waitForProofs = async ({
  read,
  repo,
  commit,
  proofs = RELEASE_PROOFS,
  wait = pause,
  now = Date.now,
  log = console.log,
}) => {
  const startedAt = now();
  const jobsByRun = new Map();
  for (;;) {
    const sources = await sourcesOf({ read, repo, commit });
    const { missing, waitingFor } = await readProofs({ read, repo, sources, proofs, jobsByRun });
    if (missing.length === 0) {
      return { missing };
    }
    const spent = now() - startedAt;
    const isHopeful = spent < GRACE_MS || waitingFor.length === missing.length;
    if (!isHopeful || spent >= LIMIT_MS) {
      return { missing };
    }
    log(`waiting for ${missing.length} checks, first ${proofLine({ proof: missing[0] })}`);
    await wait({ ms: POLL_MS });
  }
};

const git = ({ args }) => execFileSync('git', args, { encoding: 'utf8' }).trim();

const checkedOutCommit = () => ({
  sha: git({ args: ['rev-parse', 'HEAD'] }),
  tree: git({ args: ['rev-parse', 'HEAD^{tree}'] }),
  parent: git({ args: ['rev-parse', 'HEAD^1'] }),
});

const runTests = async () => {
  const isProven = await isTestedAlready({
    read: readerOf({ token: process.env.GH_TOKEN ?? '' }),
    repo: process.env.GITHUB_REPOSITORY ?? '',
    commit: checkedOutCommit(),
  });
  if (process.env.GITHUB_OUTPUT) {
    appendFileSync(process.env.GITHUB_OUTPUT, `proven=${isProven}\n`);
  }
};

export const rerunLines = ({ missing, tag }) =>
  [...new Set(missing.map(({ workflow }) => workflow))].map(
    (workflow) => `gh workflow run ${workflow} --ref ${tag}`,
  );

const runRelease = async () => {
  const commit = checkedOutCommit();
  const read = readerOf({ token: requiredEnv({ name: 'GH_TOKEN' }) });
  const repo = requiredEnv({ name: 'GITHUB_REPOSITORY' });
  const { missing } = await waitForProofs({ read, repo, commit });
  for (const line of await advisoryLines({ read, repo, commit })) {
    console.log(`::warning title=a check that does not stop a release::${line}`);
  }
  if (missing.length === 0) {
    console.log(`every check passed on the tree ${commit.tree}`);
    return;
  }
  console.error(
    `::error title=release refused::${missing.length} checks never passed on this tree`,
  );
  for (const proof of missing) {
    console.error(`missing ${proofLine({ proof })}`);
  }
  console.error('Run what is missing on the tag, then run this job again:');
  for (const line of rerunLines({ missing, tag: requiredEnv({ name: 'GITHUB_REF_NAME' }) })) {
    console.error(`  ${line}`);
  }
  process.exitCode = 1;
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await (process.argv.includes('--release') ? runRelease() : runTests());
}
