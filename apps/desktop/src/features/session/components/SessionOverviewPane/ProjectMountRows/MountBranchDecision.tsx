import { NAMES } from '../../../../../shared/utils/names';
import { CHECK_STATE } from '../../../../../store/slices/notifications/errorRecovery';
import { useEffect, useState } from 'react';
import { Button, Notice } from '@goodboy/ui';
import type {
  MountBranchObservation,
  MountBranchResolution,
  MountId,
  SessionId,
} from '@goodboy/types';
import { worktreeBranchHolder } from '../../../../worktree/worktree';
import { useAppStore } from '../../../../../store';
import { usePressed } from '../../../../../shared/hooks/usePressed';
import type { MountBranchHolder } from '../../../../../store/slices/project-mounts/mountRowModel';
import { buildBranchDecision } from './branchDecision';
import { BranchExpectedLine } from './BranchExpectedLine';

type Props = {
  readonly sessionId: SessionId;
  readonly mountId: MountId;
  readonly projectName: string;
  readonly repoRoot: string;
  readonly worktreePath: string | null;
  readonly observation: MountBranchObservation;
  readonly holder: MountBranchHolder | null;
  readonly onDismiss: () => void;
};

type ResolveParams = {
  readonly key: string;
  readonly resolution: MountBranchResolution;
};

export const MountBranchDecision = ({
  sessionId,
  mountId,
  projectName,
  repoRoot,
  worktreePath,
  observation,
  holder,
  onDismiss,
}: Props) => {
  const resolveMountBranchMismatch = useAppStore((state) => state.resolveMountBranchMismatch);
  const reportError = useAppStore((state) => state.reportError);
  const pressed = usePressed();
  const isBusy = pressed.pressedKey !== null;
  const [resolvedHolder, setResolvedHolder] = useState<MountBranchHolder | 'checking' | null>(
    holder ?? 'checking',
  );
  const targetBranch =
    observation.state === 'mismatch' ? observation.observedBranch : observation.recordedBranch;

  useEffect(() => {
    if (observation.state === 'unavailable' || targetBranch === null || worktreePath === null) {
      setResolvedHolder(null);
      return;
    }
    if (holder !== null) {
      setResolvedHolder(holder);
      return;
    }
    let isCancelled = false;
    setResolvedHolder('checking');
    void worktreeBranchHolder({ repoPath: repoRoot, branch: targetBranch })
      .then((holderPath) => {
        if (isCancelled) {
          return;
        }
        setResolvedHolder(
          holderPath !== null && holderPath !== worktreePath
            ? { mountId: null, label: null }
            : null,
        );
      })
      .catch(() => {
        if (!isCancelled) {
          setResolvedHolder(null);
        }
      });
    return () => {
      isCancelled = true;
    };
  }, [holder, observation.state, repoRoot, targetBranch, worktreePath]);

  const decision = buildBranchDecision({ observation, projectName, holder: resolvedHolder });

  if (decision === null) {
    return null;
  }

  const alt = decision.alt;

  const resolve = ({ key, resolution }: ResolveParams) =>
    pressed.press({
      key,
      task: async () => {
        try {
          await resolveMountBranchMismatch({ sessionId, mountId, resolution });
          onDismiss();
        } catch (error) {
          void reportError({
            recovery: CHECK_STATE,
            title: "Couldn't change the branch",
            error,
            sessionId,
          });
        }
      },
    });

  return (
    <Notice
      tone="warning"
      placement="inline"
      role="alert"
      title={decision.title}
      body={
        <BranchExpectedLine
          expected={decision.expected}
          found={decision.found}
          note={decision.note}
        />
      }
      actions={
        <>
          <Button
            variant="secondary"
            size="sm"
            disabled={isBusy || decision.confirm.isDisabled}
            isBusy={pressed.pressedKey === 'confirm'}
            onClick={() =>
              void resolve({ key: 'confirm', resolution: decision.confirm.resolution })
            }
          >
            {decision.confirm.label}
          </Button>
          {alt === null ? null : (
            <Button
              variant="secondary"
              size="sm"
              disabled={isBusy || alt.isDisabled}
              isBusy={pressed.pressedKey === 'alt'}
              onClick={() => void resolve({ key: 'alt', resolution: alt.resolution })}
            >
              {alt.label}
            </Button>
          )}
          <Button variant="secondary" size="sm" disabled={isBusy} onClick={onDismiss}>
            {NAMES.notNow}
          </Button>
        </>
      }
    />
  );
};
