import { TriangleAlert, ArrowDown, ArrowUp, Check, GitMerge, Pencil } from '@goodboy/ui/icons';
import { Button, ICON_SIZE, SkeletonRow } from '@goodboy/ui';
import type { Project, WorkspaceGitStatus } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { NOTHING_CHANGED } from '../../../../store/slices/notifications/errorRecovery';
import { isReportedError } from '../../../../store/slices/notifications/reportedError';
import { initRepo } from '../../../../shared/lib/repo';
import {
  changedCount,
  distanceAhead,
  distanceBehind,
  operationLabel,
  unknownReasonLabel,
  unmergedCount,
} from '../../../../shared/lib/gitStatus';
import { InitGuide } from './InitGuide';
import {
  hasReadFailure,
  projectUpdateBlockReasonOf,
} from '../../../../shared/lib/projectGitPresentation';

type Props = {
  readonly project: Project;
  readonly status: WorkspaceGitStatus | null;
  readonly isPullElsewhere?: boolean;
};

type Detail = {
  readonly key: string;
  readonly label: string;
  readonly icon: typeof ArrowDown;
};

type StatusParams = {
  readonly status: WorkspaceGitStatus;
};

type CapitalizeParams = {
  readonly value: string;
};

const unknownNotesOf = ({ status }: StatusParams): ReadonlyArray<string> => {
  const notes: Array<string> = [];
  if (
    status.upstreamDistance.kind === 'unknown' &&
    status.upstreamDistance.reason !== 'no-upstream'
  ) {
    notes.push(unknownReasonLabel({ reason: status.upstreamDistance.reason }));
  }
  if (status.workingTree.kind === 'unknown') {
    notes.push(unknownReasonLabel({ reason: status.workingTree.reason }));
  }
  if (status.inProgress != null) {
    notes.push(`a ${operationLabel({ operation: status.inProgress })} is in progress`);
  }
  return notes;
};

const detailsOf = ({ status }: StatusParams): ReadonlyArray<Detail> => {
  const details: Array<Detail> = [];
  const behind = distanceBehind({ distance: status.upstreamDistance });
  const ahead = distanceAhead({ distance: status.upstreamDistance });
  const changed = changedCount({ workingTree: status.workingTree });
  const unmerged = unmergedCount({ workingTree: status.workingTree });
  if (behind != null && behind > 0) {
    details.push({ key: 'behind', label: `${behind} to pull`, icon: ArrowDown });
  }
  if (ahead != null && ahead > 0) {
    details.push({ key: 'ahead', label: `${ahead} to push`, icon: ArrowUp });
  }
  if (changed != null && changed > 0) {
    details.push({ key: 'changed', label: `${changed} uncommitted`, icon: Pencil });
  }
  if (unmerged != null && unmerged > 0) {
    details.push({ key: 'unmerged', label: `${unmerged} conflicted`, icon: GitMerge });
  }
  return details;
};

const capitalize = ({ value }: CapitalizeParams): string =>
  `${value.charAt(0).toUpperCase()}${value.slice(1)}`;

const sentenceOf = ({ value }: CapitalizeParams): string => {
  const text = capitalize({ value });
  return text.endsWith('.') ? text : `${text}.`;
};

export const ProjectGitDetail = ({ project, status, isPullElsewhere = false }: Props) => {
  const reportError = useAppStore((state) => state.reportError);
  const pulling = useAppStore((state) => state.projectCheckoutPulling[project.id] === true);
  const fastForwardProjectCheckout = useAppStore((state) => state.fastForwardProjectCheckout);
  const loadProjectGitStatus = useAppStore((state) => state.loadProjectGitStatus);
  const isFirstLap = useAppStore(
    (state) => state.bootstrapPhase[project.id]?.stage === 'first-lap',
  );
  const isReady = status?.state === 'ready';
  const details = isReady
    ? detailsOf({ status }).filter(({ key }) => !isPullElsewhere || key !== 'behind')
    : [];
  const notes = isReady ? unknownNotesOf({ status }) : [];
  const readFailure = isReady && hasReadFailure({ status });
  const branch = isReady ? (status.branch ?? 'detached HEAD') : '';
  const blockedReason = isReady ? projectUpdateBlockReasonOf({ status }) : null;
  const canPull = isReady && blockedReason == null && !pulling;
  const pullLabel = isReady
    ? status.upstream != null
      ? `Fast-forward ${branch} to ${status.upstream}`
      : `Fast-forward ${branch}`
    : 'Fast-forward';

  const onStartRepository = async () => {
    await initRepo({ path: project.rootPath });
    await loadProjectGitStatus({ projectId: project.id });
  };
  const onPull = async (): Promise<boolean> => {
    try {
      await fastForwardProjectCheckout({ projectId: project.id });
      return true;
    } catch (error) {
      if (!isReportedError(error)) {
        void reportError({
          title: `Couldn't fast-forward ${project.name}`,
          error,
          recovery: NOTHING_CHANGED,
          workspaceId: project.workspaceId,
          retry: onPull,
        });
      }
      return false;
    }
  };
  return (
    <div className="flex flex-col gap-1">
      {status == null ? (
        <SkeletonRow label="Reading git status" />
      ) : status.state === 'missing' ? (
        <div className="flex items-start gap-tight text-meta text-danger">
          <TriangleAlert size={ICON_SIZE.row} aria-hidden className="shrink-0" />
          <span>
            <span className="font-mono text-meta">{project.rootPath}</span> is out of reach.
            Reconnect the workspace once the folder is back.
          </span>
        </div>
      ) : status.state === 'absent' || status.state === 'unborn' ? (
        <InitGuide rootPath={project.rootPath} state={status.state} onStart={onStartRepository} />
      ) : (
        <div className="flex flex-col items-start gap-1">
          <div className="flex flex-wrap gap-x-default gap-y-1">
            {details.length === 0 && notes.length === 0 && !isPullElsewhere ? (
              <span className="flex items-center gap-1 text-meta text-muted-foreground">
                <Check size={ICON_SIZE.mark} aria-hidden />
                {status.upstream != null ? 'In sync and clean' : 'Clean, no upstream yet'}
              </span>
            ) : null}
            {details.map((detail) => (
              <span
                key={detail.key}
                className="flex items-center gap-2 text-meta text-muted-foreground"
              >
                <detail.icon size={ICON_SIZE.mark} aria-hidden />
                {detail.label}
              </span>
            ))}
            {readFailure ? (
              <span className="flex items-center gap-1 text-meta text-warning">
                <TriangleAlert size={ICON_SIZE.mark} aria-hidden />
                This checkout can&apos;t be read
              </span>
            ) : null}
            {notes.map((note) => (
              <span key={note} className="text-meta text-muted-foreground">
                {note}
              </span>
            ))}
          </div>
          {!isPullElsewhere && (canPull || pulling) ? (
            <Button size="sm" variant="ghost" disabled={!canPull} onClick={() => void onPull()}>
              <ArrowDown size={ICON_SIZE.row} aria-hidden />
              {pulling ? 'Pulling' : pullLabel}
            </Button>
          ) : null}
          {blockedReason === null || blockedReason === 'already up to date' ? null : (
            <span className="text-meta text-muted-foreground">
              {sentenceOf({ value: blockedReason })}
            </span>
          )}
        </div>
      )}
      <span className="text-meta text-faint-foreground">
        {isFirstLap
          ? 'Work happens in this folder itself until it is published.'
          : 'Sessions keep working in their own worktree, never on this checkout.'}
      </span>
    </div>
  );
};
