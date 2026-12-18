import { Button } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import type { BrowserPaneModel } from '../../types';

type Props = {
  readonly model: BrowserPaneModel;
  readonly total: number;
};

export const BrowserAllTabsButton = ({ model, total }: Props) => (
  <Button
    variant="quiet"
    size="sm"
    data-browser-all=""
    aria-haspopup="listbox"
    aria-label={`All tabs, ${total}`}
    onClick={() =>
      useAppStore.getState().askBrowserTabList({ sessionId: model.sessionId, words: '' })
    }
  >
    {`All tabs (${total})`}
  </Button>
);
