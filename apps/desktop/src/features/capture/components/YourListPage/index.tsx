import { useEffect, useMemo, useState } from 'react';
import { EmptyLine, PaneShell, SegmentedTabs } from '@goodboy/ui';
import type { WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { PageGuideButton } from '../../../../features/help/PageGuideButton';
import { useNow } from '../../../../shared/hooks/useNow';
import { useStudioBack } from '../../../../shared/hooks/useStudioBack';
import { openDestination } from '../../../../shared/navigation/openDestination';
import { StudioDetail } from '../../../../shared/components/StudioShell/StudioDetail';
import { NAMES } from '../../../../shared/utils/names';
import { captureDoneSinceOf } from '../../captureDoneSinceOf';
import { yourListSectionsOf } from '../../yourListSectionsOf';
import { YourListSection } from './YourListSection';

type Props = {
  readonly workspaceId: WorkspaceId;
};

type Scope = 'workspace' | 'all';

const CLOCK_MS = 30_000;
const SUBTITLE = 'Todos, notes and reminders you jotted.';

export const YourListPage = ({ workspaceId }: Props) => {
  const back = useStudioBack({
    word: NAMES.calendar,
    onBack: () => openDestination({ id: 'calendar' }),
  });
  const now = useNow(CLOCK_MS);
  const [scope, setScope] = useState<Scope>('workspace');
  const [isLoaded, setIsLoaded] = useState(false);
  const entries = useAppStore((state) => state.captureEntries);
  const workspaces = useAppStore((state) => state.workspaces);
  const workspaceName = workspaces.find((workspace) => workspace.id === workspaceId)?.name ?? '';
  const scoped = useMemo(
    () =>
      scope === 'all' ? entries : entries.filter((entry) => entry.workspaceId === workspaceId),
    [entries, scope, workspaceId],
  );
  const sections = useMemo(() => yourListSectionsOf({ entries: scoped, now }), [scoped, now]);
  const workspaceNames = useMemo(
    () =>
      scope === 'all'
        ? new Map(workspaces.map((workspace) => [workspace.id, workspace.name]))
        : null,
    [scope, workspaces],
  );

  useEffect(() => {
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

  return (
    <StudioDetail>
      <PaneShell
        page="yourList"
        back={back}
        title={NAMES.yourList}
        meta={SUBTITLE}
        guide={<PageGuideButton />}
        toolbar={
          <SegmentedTabs<Scope>
            size="xs"
            ariaLabel="Whose lines to show"
            options={[
              {
                value: 'workspace',
                label: workspaceName === '' ? 'Workspace' : workspaceName,
              },
              { value: 'all', label: 'All workspaces' },
            ]}
            value={scope}
            onChange={setScope}
          />
        }
      >
        <div className="flex flex-col gap-section">
          {isLoaded && sections.length === 0 ? <EmptyLine>Nothing jotted yet.</EmptyLine> : null}
          {sections.map((section) => (
            <YourListSection
              key={section.id}
              section={section}
              now={now}
              workspaceNames={workspaceNames}
            />
          ))}
        </div>
      </PaneShell>
    </StudioDetail>
  );
};
