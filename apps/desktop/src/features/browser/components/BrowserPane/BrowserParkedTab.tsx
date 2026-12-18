import { Moon } from '@goodboy/ui/icons';
import { Button, EmptyState } from '@goodboy/ui';
import { NAMES } from '../../../../shared/utils/names';
import type { BrowserTab } from '../../../../store/slices/browser/types';
import { hostOf } from '../../hostOf';

type Props = {
  readonly tab: BrowserTab;
  readonly onWake: () => void;
};

export const BrowserParkedTab = ({ tab, onWake }: Props) => (
  <div className="flex min-h-0 flex-1 flex-col items-start p-inset">
    <EmptyState
      icon={Moon}
      title={`${hostOf({ url: tab.url })} · ${NAMES.browserClosed}`}
      description="This page was closed. It reloads at its address when you open it."
      action={
        <Button variant="secondary" size="sm" onClick={onWake}>
          {NAMES.openAgain}
        </Button>
      }
    />
  </div>
);
