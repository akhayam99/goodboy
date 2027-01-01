import { controlsOn } from './controlsOn.mjs';
import { waitFor } from './waitFor.mjs';

const WAITING_LINE = /^A permission is needed$/;
const SHOWN_MS = 10_000;

export const showRequest = async ({ hands, page }) => {
  const isLineThere = async () =>
    (await controlsOn({ page })).some(
      ({ role, name }) => role === 'button' && WAITING_LINE.test(name),
    );
  if (!(await isLineThere())) {
    return;
  }
  await hands.press({ name: WAITING_LINE });
  await waitFor({
    step: 'go to the request',
    find: async () => !(await isLineThere()),
    timeoutMs: SHOWN_MS,
  });
};
