import { countNoun } from '../../shared/utils/countNoun';
import { leadsText } from './leadsText';

type Params = {
  readonly stopped: number;
  readonly stillRunning: number;
  readonly leads: number;
};

export const stopEverythingMessageOf = ({ stopped, stillRunning, leads }: Params): string => {
  if (stillRunning === 0) {
    if (stopped > 0) {
      return `Stopped ${countNoun({ count: stopped, one: 'agent' })}`;
    }
    return leads > 0 ? `Stopped ${leadsText({ count: leads })}` : 'No agent was at work';
  }
  const rest = stillRunning === 1 ? '1 is still running.' : `${stillRunning} are still running.`;
  return stopped === 0
    ? `${countNoun({ count: stillRunning, one: 'agent' })} didn't stop.`
    : `Stopped ${stopped}. ${rest}`;
};
