import { READ_FAILED } from '../../../../../store/slices/notifications/errorRecovery';
import { useEffect, useMemo, useState } from 'react';
import type { WorkspaceId } from '@goodboy/types';
import { Button, Notice, Reveal } from '@goodboy/ui';
import { useAppStore } from '../../../../../store';
import { pluralize } from '../../../../../shared/utils/pluralize';
import { SavedModelsRow } from './SavedModelsRow';
import { pagePinsOf, type PagePins } from './pagePinsOf';
import { savedModelFacts } from './savedModelFacts';

type Props = {
  readonly workspaceId: WorkspaceId;
};

export const SavedModelsNotice = ({ workspaceId }: Props) => {
  const projects = useAppStore((state) => state.projects);
  const saved = useAppStore((state) => state.savedProjectModels);
  const loadSavedProjectModels = useAppStore((state) => state.loadSavedProjectModels);
  const discardSavedProjectModels = useAppStore((state) => state.discardSavedProjectModels);
  const pageOverrides = useAppStore((state) => state.workspaceOverrides[workspaceId]);
  const patchWorkspaceOverrides = useAppStore((state) => state.patchWorkspaceOverrides);
  const reportError = useAppStore((state) => state.reportError);
  const [isExpanded, setIsExpanded] = useState(false);
  const [heldPage, setHeldPage] = useState<PagePins | null>(null);

  useEffect(() => {
    void loadSavedProjectModels().catch((error: unknown) =>
      reportError({
        recovery: READ_FAILED,
        title: "Couldn't read the saved folder model settings",
        error,
        workspaceId,
      }),
    );
  }, [loadSavedProjectModels, reportError, workspaceId]);

  const entries = useMemo(
    () => savedModelFacts({ projects, saved, workspaceId }),
    [projects, saved, workspaceId],
  );
  const livePage = useMemo(() => pagePinsOf({ overrides: pageOverrides }), [pageOverrides]);
  const page = heldPage ?? livePage;
  const pinCount = page.pinCount + entries.reduce((sum, entry) => sum + entry.pinCount, 0);
  if (pinCount === 0) {
    return null;
  }

  const discardPagePins = async () => {
    const roleModels = {
      ...(useAppStore.getState().workspaceOverrides[workspaceId]?.roleModels ?? {}),
    };
    for (const role of page.roles) {
      delete roleModels[role];
    }
    setHeldPage(page);
    try {
      await patchWorkspaceOverrides({
        workspaceId,
        patch: {
          taskModels: null,
          roleModels: Object.keys(roleModels).length > 0 ? roleModels : null,
        },
      });
    } finally {
      setHeldPage(null);
    }
  };

  return (
    <Notice
      tone="info"
      placement="inline"
      role="status"
      title={`${pluralize(pinCount, 'model')} you fixed earlier ${pinCount === 1 ? 'is' : 'are'} no longer used.`}
      actions={
        <Button
          variant="ghost"
          size="sm"
          aria-expanded={isExpanded}
          onClick={() => setIsExpanded((isOpen) => !isOpen)}
        >
          {isExpanded ? 'Hide' : 'Show'}
        </Button>
      }
    >
      <Reveal open={isExpanded} className="w-full">
        <ul aria-label="Saved model settings" className="flex flex-col gap-tight">
          {page.pinCount > 0 ? (
            <SavedModelsRow
              name="Models page"
              facts={[pluralize(page.pinCount, 'pin')]}
              onDiscard={discardPagePins}
            />
          ) : null}
          {entries.map((entry) => (
            <SavedModelsRow
              key={entry.projectId}
              name={entry.name}
              facts={entry.facts}
              onDiscard={() => discardSavedProjectModels({ projectId: entry.projectId })}
            />
          ))}
        </ul>
      </Reveal>
    </Notice>
  );
};
