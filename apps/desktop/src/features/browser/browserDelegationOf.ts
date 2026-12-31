import { browserAskOf } from '@goodboy/core/auto';
import type { AutoDelegation } from '@goodboy/db';
import type { AutoTreeView } from '../../store/slices/auto-view/state';
import type { BrowserStart } from '../../store/slices/browser-lend/types';
import type { BrowserWorker } from './types';

type Params = {
  readonly views: ReadonlyArray<AutoTreeView>;
  readonly start: BrowserStart | undefined;
  readonly tabId: string;
};

type StepParams = {
  readonly delegation: AutoDelegation;
};

export type BrowserDelegation = Readonly<{
  view: AutoTreeView;
  delegation: AutoDelegation;
  step: BrowserWorker['step'];
}>;

const workerStepOf = ({ delegation }: StepParams): BrowserWorker['step'] => {
  switch (delegation.state) {
    case 'accepted':
    case 'awaiting_confirm':
      return 'starting';
    case 'starting':
    case 'running':
      return 'working';
    case 'paused':
    case 'settled':
      return 'resting';
    default: {
      const exhaustive: never = delegation.state;
      return exhaustive;
    }
  }
};

export const browserDelegationOf = ({ views, start, tabId }: Params): BrowserDelegation | null => {
  const startingId = start?.tabId === tabId ? start.delegationId : null;
  const rows = views.flatMap((view) =>
    view.delegations.map((delegation): BrowserDelegation => ({
      view,
      delegation,
      step: workerStepOf({ delegation }),
    })),
  );
  const onTab = rows.filter(
    ({ delegation }) =>
      delegation.state !== 'awaiting_confirm' &&
      browserAskOf({ request: delegation.request })?.tabId === tabId,
  );
  return (
    rows.find(({ delegation }) => delegation.id === startingId) ??
    onTab.filter(({ step }) => step !== 'resting').at(-1) ??
    onTab.at(-1) ??
    null
  );
};
