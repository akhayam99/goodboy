import type { BrowserAsk } from '@goodboy/core/auto';
import { NAMES } from '../../../../shared/utils/names';
import { TAIL_ACTION } from '../../../live-state/tailAction';
import type { TailAction, TailFacts } from '../../../live-state/tailFacts';
import { RESTARTED } from '../../chat/browserStartWords';
import type { BrowserStartModel } from '../../chat/hooks/useBrowserStart';

type Params = {
  readonly ask: BrowserAsk;
  readonly model: BrowserStartModel;
};

const phraseOf = ({ ask, model }: Params): string => {
  return model.error ?? model.status ?? (ask.isRestarted ? RESTARTED : NAMES.needsYou);
};

export const browserAskFactsOf = ({ ask, model }: Params): TailFacts => {
  const open: ReadonlyArray<TailAction> =
    model.label === null
      ? []
      : [
          {
            ...TAIL_ACTION.confirmDelegation,
            label: model.label,
            ...(model.isStarting || model.isReadingAgain ? { isBusy: true as const } : {}),
          },
        ];
  return {
    state: 'needsYou',
    phrase: phraseOf({ ask, model }),
    startedAt: null,
    actions: [...open, TAIL_ACTION.declineDelegation],
  };
};
