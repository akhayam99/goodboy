import { askInChat } from '../askInChat.mjs';
import { check } from '../check.mjs';
import { pressAllow } from '../pressAllow.mjs';
import { showRequest } from '../showRequest.mjs';
import { waitFor } from '../waitFor.mjs';

const TURN_MS = 60_000;
const ALLOWED = 'All 48 entries balance.';
const YES = '"permissionDecision":"allow"';

export const allowOnce = async ({ stage }) => {
  const { app, agent, pictures } = stage;
  const { hands, page } = app;
  await askInChat({ hands, text: 'Run the checks' });
  await hands.find({ role: 'button', name: /^Allow and continue/, timeoutMs: TURN_MS });
  await pictures.ofBoth({ page, name: '07-permission' });
  await showRequest({ hands, page });
  const presses = await pressAllow({ hands, page });
  await hands.sees({ text: ALLOWED, timeoutMs: TURN_MS });
  await pictures.ofBoth({ page, name: '08-allowed' });
  const { hook, answers } = await waitFor({
    step: 'use the yes',
    find: () => agent.calls().find(({ did }) => did === 'take the yes'),
    timeoutMs: TURN_MS,
  });
  check({
    isTrue: Array.isArray(hook.args) && hook.onFailure === 'block',
    problem: `the hook is not a program with arguments: ${JSON.stringify(hook)}`,
  });
  const [first, second] = answers;
  const said = JSON.stringify(answers);
  check({ isTrue: first.status === 0 && first.stdout.includes(YES), problem: `no yes: ${said}` });
  check({
    isTrue: second.status === 0 && second.stdout === '',
    problem: `the yes was used twice: ${said}`,
  });
  return `the ask is on screen, ${presses} press of Allow, the hook says allow once and nothing the second time`;
};
