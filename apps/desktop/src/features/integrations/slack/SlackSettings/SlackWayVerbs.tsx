import { Button } from '@goodboy/ui';
import { NAMES } from '../../../../shared/utils/names';
import { actionIntentOf } from '../../../actions/actionIntentOf';

type Props = {
  readonly isKnown: boolean;
  readonly isLearning: boolean;
  readonly canLearn: boolean;
  readonly onLearn: () => void;
  readonly onStop: () => void;
  readonly onDelete: () => void;
};

export const SlackWayVerbs = ({
  isKnown,
  isLearning,
  canLearn,
  onLearn,
  onStop,
  onDelete,
}: Props) => {
  if (isLearning) {
    return (
      <Button
        size="sm"
        variant="secondary"
        intent={actionIntentOf({ verb: NAMES.stop })}
        onClick={onStop}
      >
        {NAMES.stop}
      </Button>
    );
  }
  if (!isKnown && !canLearn) {
    return null;
  }
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-tight">
      {isKnown ? (
        <Button
          size="sm"
          variant="ghost"
          intent={actionIntentOf({ verb: 'delete' })}
          onClick={onDelete}
        >
          Delete
        </Button>
      ) : null}
      {canLearn ? (
        <Button size="sm" variant="secondary" onClick={onLearn}>
          {isKnown ? 'Learn again' : 'Write like me'}
        </Button>
      ) : null}
    </div>
  );
};
