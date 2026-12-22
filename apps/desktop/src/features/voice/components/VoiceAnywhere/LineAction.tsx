import { Button } from '@goodboy/ui';
import type { VoicePorts } from '../../../commands/voicePorts';
import { useAppStore } from '../../../../store';
import { NAMES } from '../../../../shared/utils/names';
import type { FloatLineAction } from '../../floatViewOf';

type Props = {
  readonly action: FloatLineAction;
  readonly ports: VoicePorts;
};

export const LineAction = ({ action, ports }: Props) => {
  if (action.kind === 'undo') {
    return (
      <Button
        variant="quiet"
        size="sm"
        aria-label={NAMES.undoVoiceCommand}
        onClick={() =>
          void useAppStore.getState().undoHistoryEntry({ entryId: action.entryId, ports })
        }
      >
        Undo
      </Button>
    );
  }
  if (action.kind === 'askAgain') {
    return (
      <Button
        variant="quiet"
        size="sm"
        onClick={() =>
          void useAppStore.getState().retryHistoryEntry({ entryId: action.entryId, ports })
        }
      >
        Ask again
      </Button>
    );
  }
  if (action.kind === 'retryEntry') {
    return (
      <Button
        variant="quiet"
        size="sm"
        aria-label={NAMES.retryVoiceCommand}
        onClick={() =>
          void useAppStore.getState().retryHistoryEntry({ entryId: action.entryId, ports })
        }
      >
        Retry
      </Button>
    );
  }
  if (action.kind === 'retryStep') {
    return (
      <Button
        variant="quiet"
        size="sm"
        aria-label={NAMES.retryVoiceStep}
        onClick={() =>
          void useAppStore
            .getState()
            .retryStep({ planId: action.planId, stepIndex: action.stepIndex })
        }
      >
        Retry
      </Button>
    );
  }
  return null;
};
