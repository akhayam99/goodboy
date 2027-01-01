import { useEffect, useMemo, useRef, useState } from 'react';
import type { WorkspaceId, WorkspaceProfile } from '@goodboy/types';
import { Band } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { answerInTime } from '../../../../shared/lib/answerInTime';
import { ProfileForm } from '../../../../shared/components/ProfileForm';
import { normalizeWorkspaceProfile } from '../../../../shared/utils/normalizeWorkspaceProfile';
import { rebaseProfile } from '../../../../shared/utils/rebaseProfile';
import { WorkspaceLearnings } from '../../../../shared/components/Learnings/WorkspaceLearnings';
import { WHAT_AGENTS_KNOW_LABEL } from '../../whatAgentsKnowLabel';
import { WorkspaceMark } from '../../../../shared/components/WorkspaceMark';
import { NOTHING_CHANGED } from '../../../../store/slices/notifications/errorRecovery';

type Props = {
  readonly workspaceId: WorkspaceId;
};

export const WorkspaceProfileSection = ({ workspaceId }: Props) => {
  const profile = useAppStore(
    (s) => s.workspaces?.find((candidate) => candidate.id === workspaceId)?.profile,
  );
  const workspaceName = useAppStore(
    (s) => s.workspaces?.find((candidate) => candidate.id === workspaceId)?.name ?? '',
  );
  const loadWorkspaceProfile = useAppStore((s) => s.loadWorkspaceProfile);
  const updateWorkspaceProfile = useAppStore((s) => s.updateWorkspaceProfile);
  const reportError = useAppStore((s) => s.reportError);
  const stored = useMemo(() => normalizeWorkspaceProfile({ profile }), [profile]);
  const storedKey = JSON.stringify(stored);
  const [draft, setDraft] = useState<WorkspaceProfile>(stored);
  const baseRef = useRef(stored);

  useEffect(() => {
    const from = baseRef.current;
    baseRef.current = stored;
    setDraft((current) => rebaseProfile({ draft: current, from, to: stored }));
  }, [storedKey]);

  const commit = async (next: WorkspaceProfile) => {
    const normalized = normalizeWorkspaceProfile({ profile: next });
    if (JSON.stringify(normalized) === storedKey) {
      return;
    }
    try {
      await answerInTime({
        promise: loadWorkspaceProfile({ workspaceId }),
        ms: 5_000,
        message: "The saved profile didn't open, so nothing was changed.",
      });
      const latest = normalizeWorkspaceProfile({
        profile: useAppStore.getState().workspaces.find(({ id }) => id === workspaceId)?.profile,
      });
      await updateWorkspaceProfile({
        workspaceId,
        profile: rebaseProfile({ draft: normalized, from: stored, to: latest }),
      });
    } catch (error) {
      void reportError({
        title: "Couldn't save what agents know about you",
        error,
        workspaceId,
        recovery: NOTHING_CHANGED,
      });
    }
  };

  return (
    <Band
      inset="content"
      label={WHAT_AGENTS_KNOW_LABEL}
      ariaLabel={WHAT_AGENTS_KNOW_LABEL}
      headingLevel={2}
      meta={<WorkspaceMark name={workspaceName} />}
    >
      <ProfileForm
        value={draft}
        onChange={setDraft}
        onCommit={(next) => void commit(next)}
        learned={<WorkspaceLearnings workspaceId={workspaceId} topics={stored.explainMore} />}
      />
    </Band>
  );
};
