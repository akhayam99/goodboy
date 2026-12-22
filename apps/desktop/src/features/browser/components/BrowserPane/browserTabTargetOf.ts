import type { BrowserTab } from '../../../../store/slices/browser/types';
import type { BrowserTabActionTarget } from '../../../actions/types';
import { LEND_ROW, TAKE_BACK_ROW } from '../../lendWords';
import type { BrowserPaneModel } from '../../types';

type Params = {
  readonly model: BrowserPaneModel;
  readonly tab: BrowserTab;
  readonly isPin: boolean;
};

type BlockedParams = Pick<Params, 'model' | 'tab'>;

const READING = 'Reading the page';

const NOTHING_TO_SEND = 'This tab has no web page to send';

const sendBlockedReasonOf = ({ model, tab }: BlockedParams): string | null => {
  if (model.pageSend.isBusy) {
    return READING;
  }
  return model.pageSend.canSendTab({ tab }) ? null : NOTHING_TO_SEND;
};

export const browserTabTargetOf = ({ model, tab, isPin }: Params): BrowserTabActionTarget => {
  const isLent = model.lends.isLentTab({ tab });
  const isShownTab = model.shown?.tab.id === tab.id;
  const projectName = model.projectName;
  return {
    kind: 'browserTab',
    facts: {
      isSendShown: model.visit === null,
      sendLabel: model.pageSend.isBusy ? READING : model.pageSend.label,
      sendBlockedReason: sendBlockedReasonOf({ model, tab }),
      onSend: () => model.pageSend.send({ tab }),
      lendLabel: isLent ? TAKE_BACK_ROW : LEND_ROW,
      isLent,
      isLendShown: isLent || model.lends.canLendTab({ tab }),
      onLend: () => (isLent ? model.lends.takeBack({ tab }) : model.lends.lend({ tab })),
      pinLabel: isPin ? `Unpin from ${projectName ?? ''}` : `Pin to ${projectName ?? ''}`,
      isPin,
      isPinShown: isShownTab && projectName !== null && model.visit === null,
      onTogglePin: model.togglePin,
      isCloseShown: !isPin,
      onClose: () => model.close({ tab }),
    },
  };
};
