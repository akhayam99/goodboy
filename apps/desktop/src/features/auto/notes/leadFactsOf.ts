import { storedResultOf } from '@goodboy/core/auto';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import { autoStepCountsOf } from '../autoStepCountsOf';
import { dockPlanOf } from '../dockPlanOf';
import { stepsCountTextOf } from '../stepsCountTextOf';

export type LeadFact = Readonly<{
  heading: 'Plan' | 'Files changed';
  lines: ReadonlyArray<string>;
}>;

type Params = {
  readonly view: AutoTreeView | null;
};

type ViewParams = {
  readonly view: AutoTreeView;
};

const FILES_SHOWN = 12;

const planFactsOf = ({ view }: ViewParams): ReadonlyArray<LeadFact> => {
  const plan = dockPlanOf({ view });
  return plan === null
    ? []
    : [
        {
          heading: 'Plan',
          lines: [plan.row.title, `${stepsCountTextOf(autoStepCountsOf({ view }))} done`],
        },
      ];
};

const fileFactsOf = ({ view }: ViewParams): ReadonlyArray<LeadFact> => {
  const paths = new Set(
    view.delegations.flatMap(
      (delegation) =>
        storedResultOf({ value: delegation.result })
          ?.verified.changedFiles.filter((file) => file.ownership === 'attempt')
          .map((file) => file.path) ?? [],
    ),
  );
  if (paths.size === 0) {
    return [];
  }
  const older = Math.max(paths.size - FILES_SHOWN, 0);
  return [
    {
      heading: 'Files changed',
      lines: [...[...paths].slice(-FILES_SHOWN), ...(older === 0 ? [] : [`and ${older} more`])],
    },
  ];
};

export const leadFactsOf = ({ view }: Params): ReadonlyArray<LeadFact> =>
  view === null ? [] : [...planFactsOf({ view }), ...fileFactsOf({ view })];
