import type { MountId, PullRequestState, SessionId } from '@goodboy/types';
import type { BranchTab } from '../../../../../store/slices/navigation/types';
import type { BranchControls } from '../../../hooks/useBranchControls';
import { ChecksRow } from './ChecksRow';
import type { MergeBox as MergeBoxModel, MergeBoxRow as Row } from './mergeBox';
import { MergeBoxPassing } from './MergeBoxPassing';
import { MergeBoxRow } from './MergeBoxRow';
import { MergeBoxSkeleton } from './MergeBoxSkeleton';
import { OpenOnHostButton, type HostControls } from './OpenOnHostButton';
import { rerunnableCheckOf } from './rerunnableCheckOf';
import { RowVerbs } from './RowVerbs';
import { shownStepsOf } from './shownStepsOf';
import { StopWorkButton } from './StopWorkButton';

type OpenParams = {
  readonly tab: BranchTab;
};

export type MergeBoxControls = Pick<
  BranchControls,
  'controlsOf' | 'press' | 'rebaseWork' | 'byStep' | 'secondary' | 'step'
> & {
  readonly pullRequestControls: HostControls;
};

type Props = {
  readonly sessionId: SessionId;
  readonly mountId: MountId | null;
  readonly pr: Pick<PullRequestState, 'state'>;
  readonly box: MergeBoxModel | null;
  readonly controls: MergeBoxControls;
  readonly isOffline: boolean;
  readonly onStop: (() => Promise<void>) | null;
  readonly onOpen: (params: OpenParams) => void;
};

type RowParams = {
  readonly row: Row;
};

const LABEL = 'What to do';

const FRAME = '@container flex min-w-0 flex-col rounded-lg border border-border-soft bg-subtle p-1';

export const MergeBox = ({
  sessionId,
  mountId,
  pr,
  box,
  controls,
  isOffline,
  onStop,
  onOpen,
}: Props) => {
  if (box === null) {
    return (
      <section
        aria-label={LABEL}
        aria-busy="true"
        data-merge-box=""
        data-pending=""
        className={FRAME}
      >
        <MergeBoxSkeleton />
      </section>
    );
  }
  if (box.rows.length === 0 && box.passing.length === 0) {
    return null;
  }
  const shared = {
    controls,
    byStep: controls.byStep,
    replace: controls.step === 'bringIn' ? controls.secondary : null,
    isOffline,
    onRead: () => onOpen({ tab: 'comments' }),
  };
  const drawRow = ({ row }: RowParams) => {
    const check = isOffline ? null : rerunnableCheckOf({ runs: row.failingRuns });
    if (check !== null && mountId !== null) {
      return (
        <ChecksRow
          {...shared}
          sessionId={sessionId}
          mountId={mountId}
          pr={pr}
          check={check}
          row={row}
          onOpen={onOpen}
        />
      );
    }
    if (row.id === 'work' && onStop !== null) {
      return <MergeBoxRow row={row} verbs={<StopWorkButton onStop={onStop} />} onOpen={onOpen} />;
    }
    if (row.id === 'threads') {
      return (
        <MergeBoxRow
          row={row}
          verbs={<OpenOnHostButton controls={controls.pullRequestControls} />}
          onOpen={onOpen}
        />
      );
    }
    const isActing = shownStepsOf({ row, byStep: controls.byStep, isOffline }).length > 0;
    return (
      <MergeBoxRow
        row={row}
        verbs={isActing ? <RowVerbs {...shared} row={row} /> : null}
        onOpen={onOpen}
      />
    );
  };
  return (
    <section aria-label={LABEL} data-merge-box="" className={FRAME}>
      {box.rows.length === 0 ? null : (
        <ul className="flex min-w-0 flex-col">
          {box.rows.map((row) => (
            <li key={row.id} className="flex min-w-0">
              {drawRow({ row })}
            </li>
          ))}
        </ul>
      )}
      <MergeBoxPassing passing={box.passing} />
    </section>
  );
};
