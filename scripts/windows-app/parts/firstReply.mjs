import { join } from 'node:path';
import { check } from '../check.mjs';
import { DATA_FOLDER } from '../dataFolder.mjs';
import { readRows } from '../readRows.mjs';
import { waitFor } from '../waitFor.mjs';

const READY_MS = 90_000;
const REPLY_MS = 60_000;
const USE_IT = /^Use Progetti città$/;
const TASK = 'Explain the entry format of ledger-core';
const REPLY_START = 'Done: every entry of ledger-core';
const REPLY_END = 'Così è più chiaro.';
const SAID = `SELECT group_concat(json_extract(payload, '$.delta'), '') AS text FROM (
  SELECT payload FROM turn_events
  WHERE json_extract(payload, '$.kind') = 'assistant_text' ORDER BY created_at, rowid
)`;

export const firstReply = async ({ stage }) => {
  const { app, agent, project, pictures } = stage;
  const { hands, page } = app;
  await hands.find({ role: 'button', name: USE_IT, timeoutMs: READY_MS });
  await pictures.ofBoth({ page, name: '03-project' });
  await hands.press({ name: USE_IT });
  await hands.write({ name: /^Your task$/, text: TASK });
  await pictures.ofBoth({ page, name: '04-task' });
  await hands.press({ name: /^Start$/ });
  await hands.sees({ text: REPLY_START, timeoutMs: REPLY_MS });
  await pictures.ofBoth({ page, name: '05-reply-streams' });
  await hands.sees({ text: REPLY_END });
  await waitFor({
    step: 'keep the reply in the database',
    find: () => readRows({ query: SAID })[0].text?.includes(REPLY_END),
    timeoutMs: REPLY_MS,
  });
  await pictures.ofBoth({ page, name: '06-reply' });
  const turn = agent.calls().find(({ did }) => did === 'explain');
  check({ isTrue: turn !== undefined, problem: 'the agent noted no turn' });
  check({
    isTrue: turn.folder.startsWith(join(DATA_FOLDER, 'wt')),
    problem: `the agent worked in ${turn.folder}`,
  });
  check({
    isTrue: project.worktrees().includes(turn.folder),
    problem: `${turn.folder} is not one of ${project.worktrees().join(', ')}`,
  });
  stage.worktree = turn.folder;
  return `a turn ran in ${turn.folder}, and its reply is on screen and in the database`;
};
