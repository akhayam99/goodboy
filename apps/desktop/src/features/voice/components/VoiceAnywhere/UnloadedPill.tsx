import { Microphone, X } from '@goodboy/ui/icons';
import { Button, IconButton, ICON_SIZE, TOP_BAR_PILL, useEscapeLayer } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { NAMES } from '../../../../shared/utils/names';
import { actionIntentOf } from '../../../actions/actionIntentOf';
import { useRetryUnloadedPhrase } from '../../hooks/useRetryUnloadedPhrase';
import { unloadedTextOf } from '../../unloadedTextOf';

const RETRY = 'Retry';

type Props = {
  readonly heardId: string;
  readonly said: string;
};

const forgetHeard = (): void => useAppStore.getState().voiceForgetHeard();

export const UnloadedPill = ({ heardId, said }: Props) => {
  const retry = useRetryUnloadedPhrase();
  useEscapeLayer(forgetHeard, true);
  return (
    <div data-voice-pill="unloaded" className={TOP_BAR_PILL}>
      <Microphone size={ICON_SIZE.row} aria-hidden className="shrink-0 text-danger" />
      <span className="min-w-0 flex-1 truncate text-foreground">{unloadedTextOf({ said })}</span>
      <Button
        variant="quiet"
        size="xs"
        intent={actionIntentOf({ verb: RETRY })}
        aria-label={NAMES.retryVoiceCommand}
        onClick={() => retry({ heardId })}
      >
        {RETRY}
      </Button>
      <IconButton
        icon={X}
        label={NAMES.dismissNotice}
        tooltip={NAMES.dismissNotice}
        size="xs"
        onClick={forgetHeard}
      />
    </div>
  );
};
