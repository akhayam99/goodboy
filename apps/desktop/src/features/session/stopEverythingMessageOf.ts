import { countNoun } from '../../shared/utils/countNoun';

type Params = {
  readonly stopped: number;
  readonly stillRunning: number;
};

export const stopEverythingMessageOf = ({ stopped, stillRunning }: Params): string => {
  if (stillRunning === 0) {
    return stopped === 0
      ? 'No agent was at work'
      : `Stopped ${countNoun({ count: stopped, one: 'agent' })}`;
  }
  const rest = stillRunning === 1 ? '1 is still running.' : `${stillRunning} are still running.`;
  return stopped === 0
    ? `${countNoun({ count: stillRunning, one: 'agent' })} didn't stop.`
    : `Stopped ${stopped}. ${rest}`;
};
