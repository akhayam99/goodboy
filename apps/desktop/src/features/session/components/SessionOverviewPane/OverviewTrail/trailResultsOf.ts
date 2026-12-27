import { CONCEPT_ICONS } from '../../../../../shared/components/conceptIcons';
import { countNoun } from '../../../../../shared/utils/countNoun';
import { pullRequestStateToneOf } from '../../../../branch/pullRequestStateToneOf';
import type { SpineRequest } from '../../../timeline/sessionSpineTypes';
import type { WorkResults } from '../../../work/workTypes';
import { eventWordsOf } from './eventWordsOf';
import { trailMarkOfEntry, trailMarkOfResult, type TrailMark } from './trailMarkOf';

type Params = {
  readonly request: Pick<SpineRequest, 'work' | 'extras'>;
};

type ChangeParams = {
  readonly results: WorkResults;
};

export type TrailResult = Readonly<{
  id: string;
  mark: TrailMark;
  text: string;
}>;

const changesOf = ({ results: { files, isPushed } }: ChangeParams): ReadonlyArray<TrailResult> => {
  if (files === null) {
    return isPushed
      ? [{ id: 'pushed', mark: { icon: CONCEPT_ICONS.push, tone: 'neutral' }, text: 'Pushed' }]
      : [];
  }
  const count = countNoun({ count: files.count, one: 'file' });
  return [
    {
      id: 'files',
      mark: { icon: CONCEPT_ICONS.diff, tone: 'neutral' },
      text: isPushed ? `${count}, pushed` : count,
    },
  ];
};

export const trailResultsOf = ({ request }: Params): ReadonlyArray<TrailResult> => {
  const { results } = request.work;
  return [
    ...[...results.requests].reverse().map(({ url, label, state }): TrailResult => ({
      id: url ?? label,
      mark: pullRequestStateToneOf({ state: state ?? 'none' }),
      text: label,
    })),
    ...[...results.artifacts].reverse().map(({ id, kind, title }): TrailResult => ({
      id,
      mark: trailMarkOfResult({ result: kind }),
      text: title,
    })),
    ...request.extras.flatMap((event): ReadonlyArray<TrailResult> =>
      event.result === null
        ? []
        : [
            {
              id: event.id,
              mark:
                event.open?.kind === 'entry'
                  ? trailMarkOfEntry({ entry: event.open.entry })
                  : trailMarkOfResult({ result: event.result }),
              text: eventWordsOf({ event }),
            },
          ],
    ),
    ...changesOf({ results }),
  ];
};
