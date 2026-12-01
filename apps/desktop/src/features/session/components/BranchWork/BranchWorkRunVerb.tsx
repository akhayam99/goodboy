import type { Session } from '@goodboy/types';
import { Button } from '@goodboy/ui';
import { NAMES } from '../../../../shared/utils/names';
import { ROW_ACTION_LABEL } from '../../../workTreeModel/rowActionLabels';
import type { BranchRunNeed } from '../../branchRunNeedOf';
import { RunRowVerb } from '../SessionWorkspace/parts/RunsGrid/RunRowVerb';

type Props = {
  readonly session: Session;
  readonly need: BranchRunNeed | null;
  readonly isBusy: boolean;
  readonly onOpen: () => void;
  readonly onAnswer: () => void;
  readonly onVerb: () => void;
};

export const BranchWorkRunVerb = ({ session, need, isBusy, onOpen, onAnswer, onVerb }: Props) => {
  if (need === null) {
    return null;
  }
  if (need.kind === 'verb') {
    return <RunRowVerb session={session} verb={need.verb} isBusy={isBusy} onPress={onVerb} />;
  }
  if (need.kind === 'answer') {
    return (
      <Button variant="quiet" size="xs" onClick={onAnswer}>
        {ROW_ACTION_LABEL.answer}
      </Button>
    );
  }
  return (
    <Button variant="quiet" size="xs" onClick={onOpen}>
      {NAMES.review}
    </Button>
  );
};
