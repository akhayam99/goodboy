import { Button } from '@goodboy/ui';
import { NAMES } from '../../../../shared/utils/names';
import { actionIntentOf } from '../../../actions/actionIntentOf';

type Props = {
  readonly canDiscard: boolean;
  readonly canDraft: boolean;
  readonly hasDraft: boolean;
  readonly isDrafting: boolean;
  readonly onDiscard: () => void;
  readonly onStop: () => void;
  readonly onDraft: () => void;
};

export const TeamReplyVerbs = ({
  canDiscard,
  canDraft,
  hasDraft,
  isDrafting,
  onDiscard,
  onStop,
  onDraft,
}: Props) => (
  <>
    {canDiscard ? (
      <Button
        variant="ghost"
        size="sm"
        intent={actionIntentOf({ verb: 'discard' })}
        onClick={onDiscard}
      >
        Discard
      </Button>
    ) : null}
    {isDrafting ? (
      <Button
        variant="secondary"
        size="sm"
        intent={actionIntentOf({ verb: NAMES.stop })}
        onClick={onStop}
      >
        {NAMES.stop}
      </Button>
    ) : null}
    {canDraft ? (
      <Button
        variant="secondary"
        size="sm"
        onMouseDown={(event) => event.preventDefault()}
        onClick={onDraft}
      >
        {hasDraft ? 'Draft again' : 'Draft it'}
      </Button>
    ) : null}
  </>
);
