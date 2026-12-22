import { StatusDot } from '@goodboy/ui';
import { busyWordOf } from '../../actions/busyWordOf';
import type { RebaseJobState } from '../rebaseJob';
import type { MountGitWork } from '../mountGitWorkOf';

type Props = {
  readonly state: RebaseJobState;
  readonly title: string;
  readonly work: MountGitWork;
};

export const RebaseRunningLine = ({ state, title, work }: Props) => (
  <section
    aria-label="Rebase job"
    role="status"
    data-state={state}
    className="flex min-h-7 min-w-0 items-center gap-tight"
  >
    <StatusDot tone="info" size="sm" pulsing />
    <span className="min-w-0 flex-1 truncate text-ui text-foreground text-shimmer">{title}</span>
    <span className="shrink-0 text-meta text-muted-foreground">
      {busyWordOf({ word: work.word, step: work.step, seconds: null }).label}
      {work.seconds === null ? null : (
        <span aria-hidden>{`${work.step === null ? ' ' : ' · '}${work.seconds}s`}</span>
      )}
    </span>
  </section>
);
