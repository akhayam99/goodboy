import { useEffect, useState } from 'react';
import { DrawerFrame, PaneShell } from '@goodboy/ui';
import { PageCellShell } from '../PageCellShell';
import { ScenePlacesRail } from '../ScenePlacesRail';
import { CONCEPT_ICONS } from '../../../../../shared/components/conceptIcons';
import { InboxStudioLayout } from '../../../../../features/inbox/components/InboxStudio/InboxStudioLayout';
import { seedBoardScene } from '../BoardScene';
import { seedStudioChrome } from '../shellChrome';

const WINDOW_WIDTH_PX = 1440;

const noop = () => undefined;

const ROWS = [
  'Refunds on split payments leave the second charge captured',
  'The admin sessions table loads every row at once',
  'Checkout retries charge twice',
  'Settlement export off by a few cents',
];

const DrawerSplitTasks = () => {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    seedBoardScene();
    seedStudioChrome();
    setIsReady(true);
  }, []);

  if (!isReady) {
    return null;
  }

  return (
    <div
      data-testid="drawer-split-tasks"
      className="[&_.w-screen]:w-full"
      style={{ width: WINDOW_WIDTH_PX }}
    >
      <PageCellShell kind="inbox" leftRail={<ScenePlacesRail />}>
        <InboxStudioLayout
          main={
            <PaneShell scroll="body" title="Tasks" meta={`${ROWS.length} items`}>
              <ul className="flex flex-col gap-2 text-ui text-foreground">
                {ROWS.map((row) => (
                  <li key={row}>{row}</li>
                ))}
              </ul>
            </PaneShell>
          }
          drawer={
            <DrawerFrame title="CAS-231" icon={CONCEPT_ICONS.inbox} onClose={noop}>
              <p className="px-4 text-body text-foreground">{ROWS[0]}</p>
            </DrawerFrame>
          }
        />
      </PageCellShell>
    </div>
  );
};

export const U24_DRAWERS_TASKS_SCENES = {
  'drawer-split-tasks': DrawerSplitTasks,
};
