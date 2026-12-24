import type { BrowserTab } from '../../../../store/slices/browser/types';
import type { BrowserTabActionTarget } from '../../../actions/types';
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
  const isShownTab = model.shown?.tab.id === tab.id;
  const projectName = model.projectName;
  return {
    kind: 'browserTab',
    facts: {
      isSendShown: model.visit === null,
      sendLabel: model.pageSend.isBusy ? READING : model.pageSend.label,
      sendBlockedReason: sendBlockedReasonOf({ model, tab }),
      onSend: () => model.pageSend.send({ tab }),
      pinLabel: isPin ? `Unpin from ${projectName ?? ''}` : `Pin to ${projectName ?? ''}`,
      isPin,
      isPinShown: isShownTab && projectName !== null && model.visit === null,
      onTogglePin: model.togglePin,
      isCloseShown: !isPin,
      onClose: () => model.close({ tab }),
    },
  };
};
