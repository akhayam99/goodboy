import { existsSync } from 'node:fs';
import { check } from '../check.mjs';
import { readRows } from '../readRows.mjs';
import { waitFor } from '../waitFor.mjs';

const READY_MS = 90_000;
const REPLY_MS = 60_000;
const TASK = 'Explain the entry format of ledger-core in the docs';
const REPLY_START = 'Done: every entry of ledger-core';
const REPLY_END = 'Così è più chiaro.';
const HAS_REPLY = 'SELECT count(*) AS found FROM turn_events WHERE instr(payload, ?) > 0';

export const firstReply = async ({ stage }) => {
  const { app, agent, project, pictures } = stage;
  const { hands, page } = app;
  await hands.find({ role: 'button', name: /^Claude/, timeoutMs: READY_MS });
  await pictures.ofBoth({ page, name: '03-agent' });
  await hands.press({ name: /^Claude/ });
  await hands.find({ role: 'button', name: /^Use / });
  await pictures.ofBoth({ page, name: '04-project' });
  await hands.press({ name: /^Use / });
  await hands.write({ name: /^Your task$/, text: TASK });
  await pictures.ofBoth({ page, name: '05-task' });
  await hands.press({ name: /^Start/ });
  await hands.sees({ text: REPLY_START, timeoutMs: REPLY_MS });
  await pictures.ofBoth({ page, name: '06-reply-streams' });
  await hands.sees({ text: REPLY_END });
  await waitFor({
    step: 'keep the reply in the database',
    find: () => readRows({ query: HAS_REPLY, values: [REPLY_END] })[0].found > 0,
    timeoutMs: REPLY_MS,
  });
  await pictures.ofBoth({ page, name: '07-reply' });
  const turn = agent.calls().find(({ did }) => did === 'explain');
  check({ isTrue: turn !== undefined, problem: 'the agent noted no turn' });
  check({ isTrue: existsSync(turn.file), problem: `the agent wrote no ${turn.file}` });
  check({ isTrue: project.changes() === '', problem: `in the project: ${project.changes()}` });
  check({
    isTrue: project.worktrees().includes(turn.folder),
    problem: `${turn.folder} is not one of ${project.worktrees().join(', ')}`,
  });
  return `a turn ran in ${turn.folder}, and its reply is on screen and in the database`;
};
