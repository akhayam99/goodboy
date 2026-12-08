import { useEffect, useMemo, useState } from 'react';
import { EmptyLine, SkeletonText } from '@goodboy/ui';
import { useAppStore } from '../../store';
import { useNow } from '../../shared/hooks/useNow';
import { captureDoneSinceOf } from './captureDoneSinceOf';
import { YourListSection } from './components/YourListPage/YourListSection';
import { yourListSectionsOf } from './yourListSectionsOf';

const CLOCK_MS = 30_000;

export const YourListDrawerList = () => {
  const now = useNow(CLOCK_MS);
  const [isLoaded, setIsLoaded] = useState(false);
  const workspaceId = useAppStore((state) => state.currentWorkspaceId);
  const entries = useAppStore((state) => state.captureEntries);
  const sections = useMemo(
    () =>
      yourListSectionsOf({
        entries: entries.filter((entry) => entry.workspaceId === workspaceId),
        now,
      }),
    [entries, workspaceId, now],
  );

  useEffect(() => {
    if (workspaceId === null) {
      return;
    }
    let isLive = true;
    void useAppStore
      .getState()
      .loadCaptureEntries({ workspaceId, doneSince: captureDoneSinceOf({ now: Date.now() }) })
      .then(() => {
        if (isLive) {
          setIsLoaded(true);
        }
      });
    return () => {
      isLive = false;
    };
  }, [workspaceId]);

  if (isLoaded && sections.length === 0) {
    return <EmptyLine>Nothing here yet. Press the pen in the top bar to jot a line.</EmptyLine>;
  }
  if (!isLoaded && sections.length === 0) {
    return <SkeletonText lines={3} label="Reading your list" />;
  }
  return (
    <div data-notes-your-list="" className="flex min-w-0 flex-col gap-4">
      {sections.map((section) => (
        <YourListSection key={section.id} section={section} now={now} workspaceNames={null} />
      ))}
    </div>
  );
};
