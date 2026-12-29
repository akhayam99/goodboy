import { check } from './check.mjs';
import { listed } from './listed.mjs';
import { processesNow } from './processesNow.mjs';
import { waitFor } from './waitFor.mjs';

const TURN_MS = 60_000;
const GENERATIONS = 3;

export const startThree = async ({ stage }) => {
  const { app, agent } = stage;
  const callsBefore = agent.calls().length;
  await app.hands.write({ name: /^Message to the agent$/, text: 'Watch the ledger' });
  await app.hands.press({ name: /^Send$/ });
  const { ids } = await waitFor({
    step: 'start three generations',
    find: () =>
      agent
        .calls()
        .slice(callsBefore)
        .find(({ did }) => did === 'keep children'),
    timeoutMs: TURN_MS,
  });
  const running = processesNow().filter(({ id }) => ids.includes(id));
  check({
    isTrue: running.length === GENERATIONS,
    problem: `running: ${listed({ processes: running })}`,
  });
  return ids;
};
