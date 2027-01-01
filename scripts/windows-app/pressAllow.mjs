import { controlsOn } from './controlsOn.mjs';
import { waitFor } from './waitFor.mjs';

const ALLOW = /^Allow and continue/;
const TAKEN_MS = 1_500;
const AGAIN_MS = 3_000;

export const pressAllow = async ({ hands, page }) => {
  const isAsking = async () =>
    (await controlsOn({ page })).some(
      ({ role, name, isDisabled }) => role === 'button' && ALLOW.test(name) && !isDisabled,
    );
  const isTaken = () =>
    waitFor({
      step: 'take the press',
      find: async () => !(await isAsking()),
      timeoutMs: TAKEN_MS,
    }).catch(() => false);
  await hands.press({ name: ALLOW });
  if (await isTaken()) {
    return 1;
  }
  await hands.press({ name: ALLOW, timeoutMs: AGAIN_MS });
  return 2;
};
