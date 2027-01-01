const WORKFLOWS = '.github/workflows/';
const MAIN = 'main';
const PULL_REQUEST = 'pull_request';
const EVENTS_ON_MAIN = new Set(['push', 'schedule', 'workflow_dispatch']);
const EVENTS_ON_A_HEAD = new Set([PULL_REQUEST, 'workflow_dispatch']);

const isDone = ({ status }) => status === 'completed';

export const workflowFileOf = ({ path }) => {
  const [file] = String(path).split('@');
  return file.startsWith(WORKFLOWS) ? file.slice(WORKFLOWS.length) : null;
};

const pagesOf = async ({ read, path, pick = (page) => page }) => {
  const found = [];
  for (let page = 1; ; page += 1) {
    const entries = pick(await read({ path: `${path}per_page=100&page=${page}` }));
    found.push(...entries);
    if (entries.length < 100) {
      return found;
    }
  }
};

const pullsOf = async ({ read, repo, sha }) =>
  pagesOf({ read, path: `repos/${repo}/commits/${sha}/pulls?` });

const hasKeptItsBase = async ({ read, repo, number }) => {
  const events = await pagesOf({ read, path: `repos/${repo}/issues/${number}/events?` });
  return !events.some(({ event }) => /base_ref|base_change/.test(event));
};

const isOnMain = async ({ read, repo, sha }) => {
  const comparison = await read({ path: `repos/${repo}/compare/${MAIN}...${sha}?per_page=1` });
  return comparison.ahead_by === 0;
};

export const pullRequestSourceOf = async ({ read, repo, sha, tree, parent }) => {
  const merged = (await pullsOf({ read, repo, sha })).filter(
    (pull) =>
      pull.merge_commit_sha === sha &&
      pull.merged_at !== null &&
      pull.base?.ref === MAIN &&
      pull.base?.repo?.full_name === repo &&
      pull.head?.repo?.full_name === repo,
  );
  if (merged.length !== 1) {
    return null;
  }
  const [{ number, head }] = merged;
  const commit = await read({ path: `repos/${repo}/git/commits/${head.sha}` });
  if (commit.tree?.sha !== tree) {
    return null;
  }
  const comparison = await read({
    path: `repos/${repo}/compare/${parent}...${head.sha}?per_page=1`,
  });
  if (comparison.behind_by !== 0) {
    return null;
  }
  const requests = await pullsOf({ read, repo, sha: head.sha });
  if (requests.length !== 1 || requests[0].number !== number) {
    return null;
  }
  if (!(await hasKeptItsBase({ read, repo, number }))) {
    return null;
  }
  const base = await read({ path: `repos/${repo}/git/commits/${parent}` });
  const since = Date.parse(base.committer?.date);
  return Number.isNaN(since) ? null : { sha: head.sha, events: EVENTS_ON_A_HEAD, since };
};

export const mainSourceOf = async ({ read, repo, sha }) =>
  (await isOnMain({ read, repo, sha })) ? { sha, events: EVENTS_ON_MAIN, since: 0 } : null;

const runsOf = async ({ read, repo, source }) => {
  const runs = await pagesOf({
    read,
    path: `repos/${repo}/actions/runs?head_sha=${source.sha}&`,
    pick: ({ workflow_runs: entries }) => entries,
  });
  return runs.filter(
    (run) =>
      run.head_sha === source.sha &&
      run.head_repository?.full_name === repo &&
      source.events.has(run.event) &&
      Date.parse(run.created_at) >= source.since,
  );
};

const jobsOf = async ({ read, repo, run }) =>
  pagesOf({
    read,
    path: `repos/${repo}/actions/runs/${run.id}/jobs?filter=latest&`,
    pick: ({ jobs }) => jobs,
  });

const isProvenBy = ({ proof, job }) =>
  job.name === proof.job &&
  job.conclusion === 'success' &&
  (job.steps ?? []).some((step) => step.name === proof.step && step.conclusion === 'success');

export const proofLine = ({ proof }) => `${proof.workflow}: ${proof.job} (${proof.step})`;

export const readProofs = async ({ read, repo, sources, proofs, jobsByRun = new Map() }) => {
  const files = new Set(proofs.map(({ workflow }) => workflow));
  const runs = (await Promise.all(sources.map((source) => runsOf({ read, repo, source })))).flat();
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
