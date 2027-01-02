import { untrustedBlock } from '@goodboy/core/untrustedBlock';
import type { TurnEvent } from '@goodboy/types';
import { recordedWorkOf } from '../earlierAttempts/recordedWorkOf';
import { workOfEvents } from '../earlierAttempts/workOfEvents';

type Params = {
  readonly events: ReadonlyArray<TurnEvent>;
  readonly workingDir: string;
};

export const workSoFarBlockOf = ({ events, workingDir }: Params): string => {
  const recorded = recordedWorkOf({ work: workOfEvents({ events, workingDir }), workingDir });
  return recorded.length === 0
    ? ''
    : [
        '## work done so far in this conversation',
        'The results of these calls are not kept. Read a file again before you change it.',
        untrustedBlock({
          source: 'the record of the earlier work',
          text: recorded.join('\n\n'),
        }),
      ].join('\n\n');
};
