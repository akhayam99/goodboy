import { check } from './check.mjs';
import { controlsOn } from './controlsOn.mjs';
import { listed } from './listed.mjs';
import { processesNow } from './processesNow.mjs';
import { waitFor } from './waitFor.mjs';

const TURN_MS = 60_000;
const GENERATIONS = 3;

export const startThree = async ({ stage, ask }) => {
  const { app, agent } = stage;
  await waitFor({
    step: 'let the last turn end',
    find: async () =>
      !(await controlsOn({ page: app.page })).some(
        ({ role, name }) => role === 'button' && /^Stop( run)?$/.test(name),
      ),
    timeoutMs: TURN_MS,
  });
  const callsBefore = agent.calls().length;
  await ask({ hands: app.hands, text: 'Watch the ledger' });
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
