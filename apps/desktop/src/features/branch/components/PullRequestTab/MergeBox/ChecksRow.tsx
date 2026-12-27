import type { MountId, PrCheckRun, PullRequestState, SessionId } from '@goodboy/types';
import type { BranchTab } from '../../../../../store/slices/navigation/types';
import { CheckRerunButton } from '../../CheckRerunButton';
import { useCheckRerun } from '../../../hooks/useCheckRerun';
import type { MergeBoxRow as Row } from './mergeBox';
import { MergeBoxRow } from './MergeBoxRow';
import { RowVerbs, type RowVerbsProps } from './RowVerbs';

type OpenParams = {
  readonly tab: BranchTab;
};

type Props = RowVerbsProps & {
  readonly sessionId: SessionId;
  readonly mountId: MountId;
  readonly pr: Pick<PullRequestState, 'state'>;
  readonly check: PrCheckRun;
  readonly row: Row;
  readonly onOpen: (params: OpenParams) => void;
};

export const ChecksRow = ({ sessionId, mountId, pr, check, row, onOpen, ...verbs }: Props) => {
  const rerun = useCheckRerun({ sessionId, mountId, check, pullRequest: pr });
  const name = row.verbTarget ?? 'the failed checks';
  if (rerun.phase === 'asked') {
    return (
      <MergeBoxRow
        row={{
          ...row,
          glyph: 'running',
          tone: 'info',
          title: row.verbTarget === null ? 'The failed checks run again' : `${name} runs again`,
          detail: 'Asked just now',
        }}
        verbs={null}
        onOpen={onOpen}
      />
    );
  }
  return (
    <MergeBoxRow
      row={row}
      note={rerun.failure}
      onOpen={onOpen}
      verbs={
        <>
          <CheckRerunButton checkName={name} rerun={rerun} />
          <RowVerbs {...verbs} row={row} />
        </>
      }
    />
  );
};
