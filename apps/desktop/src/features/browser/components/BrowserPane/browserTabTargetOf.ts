import type { BrowserTab } from '../../../../store/slices/browser/types';
import type { BrowserTabActionTarget } from '../../../actions/types';
import { LEND_ROW, TAKE_BACK_ROW } from '../../lendWords';
import type { BrowserPaneModel } from '../../types';

type Params = {
  readonly model: BrowserPaneModel;
  readonly tab: BrowserTab;
};

const READING = 'Reading the page';

const NOTHING_TO_SEND = 'This tab has no web page to send';

const sendBlockedReasonOf = ({ model, tab }: Params): string | null => {
  if (model.pageSend.isBusy) {
    return READING;
  }
  return model.pageSend.canSendTab({ tab }) ? null : NOTHING_TO_SEND;
};

export const browserTabTargetOf = ({ model, tab }: Params): BrowserTabActionTarget => {
  const isLent = model.lends.isLentTab({ tab });
  return {
    kind: 'browserTab',
    facts: {
      sendLabel: model.pageSend.isBusy ? READING : model.pageSend.label,
      sendBlockedReason: sendBlockedReasonOf({ model, tab }),
      onSend: () => model.pageSend.send({ tab }),
      lendLabel: isLent ? TAKE_BACK_ROW : LEND_ROW,
      isLent,
      isLendShown: isLent || model.lends.canLendTab({ tab }),
      onLend: () => (isLent ? model.lends.takeBack({ tab }) : model.lends.lend({ tab })),
    },
  };
};
