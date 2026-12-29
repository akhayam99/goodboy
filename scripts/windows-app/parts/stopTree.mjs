import { check } from '../check.mjs';
import { listed } from '../listed.mjs';
import { processesNow } from '../processesNow.mjs';
import { waitFor } from '../waitFor.mjs';
import { waitGone } from '../waitGone.mjs';

const TURN_MS = 60_000;
const GONE_MS = 5_000;
const GENERATIONS = 3;

export const stopTree = async ({ stage }) => {
  const { app, agent, pictures } = stage;
  const { hands, page } = app;
  await hands.write({ name: /^Message to the agent$/, text: 'Watch the ledger' });
  await hands.press({ name: /^Send$/ });
  const { ids } = await waitFor({
    step: 'start three generations',
    find: () => agent.calls().find(({ did }) => did === 'keep children'),
    timeoutMs: TURN_MS,
  });
  await hands.sees({ text: 'I stay until you stop me.' });
  const running = processesNow().filter(({ id }) => ids.includes(id));
  check({
    isTrue: running.length === GENERATIONS,
    problem: `running before the stop: ${listed({ processes: running })}`,
  });
  await pictures.ofBoth({ page, name: '09-working' });
  await hands.press({ name: /^Stop$/ });
  await waitGone({ step: 'end the whole tree', ids, timeoutMs: GONE_MS });
  await pictures.ofBoth({ page, name: '10-stopped' });
  return `${GENERATIONS} generations are gone after Stop: ${listed({ processes: running })}`;
};
