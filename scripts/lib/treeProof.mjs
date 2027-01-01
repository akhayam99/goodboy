const WORKFLOWS = '.github/workflows/';
const TRUSTED_EVENTS = new Set([
  'pull_request',
  'push',
  'merge_group',
  'schedule',
  'workflow_dispatch',
]);

const isDone = ({ status }) => status === 'completed';

export const workflowFileOf = ({ path }) => {
  const [file] = String(path).split('@');
  return file.startsWith(WORKFLOWS) ? file.slice(WORKFLOWS.length) : null;
};

export const sameTreeCommitsOf = async ({ read, repo, sha, tree, parent }) => {
  const pulls = await read({ path: `repos/${repo}/commits/${sha}/pulls?per_page=100` });
  const merged = pulls.filter(
    (pull) =>
      pull.merge_commit_sha === sha &&
      pull.merged_at !== null &&
      pull.base?.repo?.full_name === repo &&
      pull.head?.repo?.full_name === repo,
  );
  if (merged.length !== 1) {
    return [];
  }
  const head = merged[0].head.sha;
  const commit = await read({ path: `repos/${repo}/git/commits/${head}` });
  if (commit.tree?.sha !== tree) {
    return [];
  }
  const comparison = await read({ path: `repos/${repo}/compare/${parent}...${head}?per_page=1` });
  return comparison.behind_by === 0 ? [head] : [];
};

const runsOf = async ({ read, repo, sha }) => {
  const found = [];
  for (let page = 1; ; page += 1) {
    const { workflow_runs: runs } = await read({
      path: `repos/${repo}/actions/runs?head_sha=${sha}&per_page=100&page=${page}`,
    });
    found.push(...runs);
    if (runs.length < 100) {
      return found.filter(
        (run) =>
          run.head_sha === sha &&
          run.head_repository?.full_name === repo &&
          TRUSTED_EVENTS.has(run.event),
      );
    }
  }
};

const jobsOf = async ({ read, repo, run }) => {
  const found = [];
  for (let page = 1; ; page += 1) {
    const { jobs } = await read({
      path: `repos/${repo}/actions/runs/${run.id}/jobs?filter=latest&per_page=100&page=${page}`,
    });
    found.push(...jobs);
    if (jobs.length < 100) {
      return found;
    }
  }
};

const isProvenBy = ({ proof, job }) =>
  job.name === proof.job &&
  job.conclusion === 'success' &&
  (job.steps ?? []).some((step) => step.name === proof.step && step.conclusion === 'success');

export const proofLine = ({ proof }) => `${proof.workflow}: ${proof.job} (${proof.step})`;

export const readProofs = async ({ read, repo, shas, proofs, jobsByRun = new Map() }) => {
  const files = new Set(proofs.map(({ workflow }) => workflow));
  const runs = (await Promise.all(shas.map((sha) => runsOf({ read, repo, sha })))).flat();
  const wanted = runs.filter((run) => files.has(workflowFileOf({ path: run.path })));
  const jobs = [];
  for (const run of wanted) {
    const key = `${run.id}/${run.run_attempt}`;
    const known = jobsByRun.get(key) ?? (await jobsOf({ read, repo, run }));
    if (isDone({ status: run.status })) {
      jobsByRun.set(key, known);
    }
    const workflow = workflowFileOf({ path: run.path });
    jobs.push(...known.map((job) => ({ ...job, workflow })));
  }
  const missing = proofs.filter(
    (proof) => !jobs.some((job) => job.workflow === proof.workflow && isProvenBy({ proof, job })),
  );
  const running = new Set(
    wanted
      .filter((run) => !isDone({ status: run.status }))
      .map((run) => workflowFileOf({ path: run.path })),
  );
  return { missing, waitingFor: missing.filter(({ workflow }) => running.has(workflow)) };
};
