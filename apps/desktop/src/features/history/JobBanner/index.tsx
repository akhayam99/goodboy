import { StatusDot, cn, type Tone } from '@goodboy/ui';
import { useState } from 'react';
import type { SessionId } from '@goodboy/types';
import type { RebaseJobState, RebaseJobTone } from '../rebaseJob';
import { useMountGitWork } from '../../../store/hooks/useMountGitWork';
import { RebaseRunningLine } from './RebaseRunningLine';
import { useJobBannerActions } from '../hooks/useJobBannerActions';
import { useGitRebaseInProgress } from '../hooks/useGitRebaseInProgress';
import { useRebaseJob } from '../useRebaseJob';
import { GitRebaseRow } from './GitRebaseRow';
import { JobBannerActions } from './JobBannerActions';
import { JobBannerLine } from './JobBannerLine';
import { JobBannerNote } from './JobBannerNote';
import { JobBannerReview } from './JobBannerReview';
import { RebaseSettledLine } from './RebaseSettledLine';
import { RebaseStopPanel } from '../components/RebaseStopPanel';
import { REBASE_STOP_PANEL_STATES } from '../components/rebaseStopPanelStates';

type Props = {
  readonly sessionId: SessionId;
  readonly worktreePath: string | null;
};

const NO_MOUNT = 'none';

const TONE_OF: Readonly<Record<RebaseJobTone, Tone>> = {
  info: 'info',
  ok: 'success',
  warn: 'warning',
  danger: 'danger',
};

const RUNNING_LINE_STATES: ReadonlySet<RebaseJobState> = new Set<RebaseJobState>([
  'checking',
  'replaying',
  'checking-result',
  'waiting',
  'moving',
  'updating-online',
]);

export const JobBanner = ({ sessionId, worktreePath }: Props) => {
  const controls = useRebaseJob({ sessionId, worktreePath });
  const actions = useJobBannerActions({
    sessionId,
    worktreePath,
    agentId: controls?.agentId ?? null,
  });
  const isGitRebasing = useGitRebaseInProgress({ sessionId, worktreePath });
  const work = useMountGitWork({ sessionId, mountId: actions.mountId });
  const noteMountKey = actions.mountId ?? NO_MOUNT;
  const [noteOpenFor, setNoteOpenFor] = useState<string | null>(null);
  const isNoteOpen = noteOpenFor === noteMountKey;
  if (controls === null && isGitRebasing && worktreePath !== null) {
    return <GitRebaseRow sessionId={sessionId} worktreePath={worktreePath} actions={actions} />;
  }
  if (controls === null) {
    return actions.mountId === null ? null : <RebaseSettledLine mountId={actions.mountId} />;
  }
  if (RUNNING_LINE_STATES.has(controls.job.state)) {
    return work === null ? null : (
      <RebaseRunningLine state={controls.job.state} title={controls.job.title} work={work} />
    );
  }
  const { job } = controls;
  if (REBASE_STOP_PANEL_STATES.has(job.state) && worktreePath !== null) {
    return (
      <RebaseStopPanel
        sessionId={sessionId}
        worktreePath={worktreePath}
        controls={controls}
        actions={actions}
      />
    );
  }
  const isNoteShown = isNoteOpen && job.state === 'stuck';
  const tone = TONE_OF[job.tone];
  const isAlert = job.isSettled && (job.tone === 'warn' || job.tone === 'danger');
  return (
    <section
      aria-label="Rebase job"
      role={isAlert ? 'alert' : 'region'}
      aria-busy={job.isRunning ? true : undefined}
      data-state={job.state}
      className="flex min-w-0 flex-col gap-1"
    >
      <div className="flex min-h-7 min-w-0 items-center gap-tight">
        {job.tone === 'ok' && !job.isRunning ? null : (
          <StatusDot tone={tone} size="sm" pulsing={job.isRunning} />
        )}
        <span
          className={cn(
            'min-w-0 flex-1 truncate text-ui text-foreground',
            job.isRunning && 'text-shimmer',
          )}
        >
          {job.title}
        </span>
        {work === null ? null : (
          <span className="shrink-0 text-meta text-muted-foreground">{work.label}</span>
        )}
        <div className="flex shrink-0 items-center gap-tight">
          <JobBannerActions
            controls={controls}
            actions={actions}
            isNoteOpen={isNoteShown}
            onToggleNote={() =>
              setNoteOpenFor((current) => (current === noteMountKey ? null : noteMountKey))
            }
          />
        </div>
      </div>
      <div className="flex min-w-0 flex-col gap-tight">
        <JobBannerLine job={job} />
        <JobBannerReview sessionId={sessionId} mountId={actions.mountId} />
      </div>
      {isNoteShown ? (
        <JobBannerNote
          isPending={actions.pendingKeys.has('retry-note')}
          onSubmit={({ note }) => {
            actions.retryWithNote({ note });
            setNoteOpenFor(null);
          }}
          onCollapse={() => setNoteOpenFor(null)}
        />
      ) : null}
    </section>
  );
};
