import { check } from './check.mjs';
import { listed } from './listed.mjs';
import { processesNow } from './processesNow.mjs';
import { waitFor } from './waitFor.mjs';

export const waitGone = ({ step, ids, timeoutMs }) =>
  waitFor({
    step,
    find: () => {
      const wanted = new Set(ids);
      const left = processesNow().filter(({ id }) => wanted.has(id));
      check({ isTrue: left.length === 0, problem: `still here: ${listed({ processes: left })}` });
      return true;
    },
    timeoutMs,
  });
