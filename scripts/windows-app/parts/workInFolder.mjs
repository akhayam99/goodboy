import { askInNewSession } from '../askInNewSession.mjs';
import { check } from '../check.mjs';
import { closeApp } from '../closeApp.mjs';
import { openApp } from '../openApp.mjs';
import { stageProject } from '../stageProject.mjs';
import { waitFor } from '../waitFor.mjs';

const DRAWN_MS = 60_000;
const REPLY_MS = 60_000;
const TASK = 'Sum up notify-relay';
const REPLY = 'Nothing in the ledger is out of balance.';

export const workInFolder = async ({ stage }) => {
  const { agent, pictures } = stage;
  const project = stageProject({ place: 'Bozze città', name: 'notify-relay', origin: null });
  await closeApp({ stage });
  await openApp({ stage });
  const { hands, page } = stage.app;
  await hands.press({ name: /^New workspace/, timeoutMs: DRAWN_MS });
  await hands.press({ name: /^Use Bozze città$/, timeoutMs: DRAWN_MS });
  await askInNewSession({ hands, text: TASK });
  const turn = await waitFor({
    step: 'run a turn in a project with no remote',
    find: () => agent.calls().find(({ isStream, prompt }) => isStream && prompt.includes(TASK)),
    timeoutMs: REPLY_MS,
  });
  await hands.sees({ text: REPLY, timeoutMs: REPLY_MS });
  await pictures.ofBoth({ page, name: '18-no-remote' });
  check({
    isTrue: turn.folder === project.folder,
    problem: `the agent worked in ${turn.folder}, not in ${project.folder}`,
  });
  check({
    isTrue: project.worktrees().length === 1,
    problem: `git lists ${project.worktrees().join(', ')}`,
  });
  return `with no remote a turn ran in ${turn.folder} itself, and no worktree was made`;
};
