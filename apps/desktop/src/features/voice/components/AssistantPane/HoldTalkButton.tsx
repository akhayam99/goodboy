import { IconButton } from '@goodboy/ui';
import { Microphone, MicrophoneSlash } from '@goodboy/ui/icons';
import { useAppStore } from '../../../../store';
import { NAMES } from '../../../../shared/utils/names';
import { voiceTalkPort } from '../../voiceTalkPort';

const HOLD_KEYS = new Set([' ', 'Enter']);

const pressTalk = (): void => voiceTalkPort.hold?.press();

const releaseTalk = (): void => voiceTalkPort.hold?.release();

export const HoldTalkButton = () => {
  const mic = useAppStore((state) => state.voiceMic);
  const isListening = mic === 'listening';
  const canListen = mic !== 'blocked' && mic !== 'downloading';
  return (
    <IconButton
      icon={canListen ? Microphone : MicrophoneSlash}
      label={NAMES.holdToTalk}
      tooltip={canListen ? NAMES.holdToTalk : NAMES.voicePhraseTypeOnly}
      size="sm"
      tone={isListening ? 'danger' : 'neutral'}
      aria-keyshortcuts="Alt+Space"
      aria-pressed={isListening}
      disabled={!canListen}
      onPointerDown={pressTalk}
      onPointerUp={releaseTalk}
      onPointerLeave={releaseTalk}
      onKeyDown={(event) => {
        if (!HOLD_KEYS.has(event.key)) {
          return;
        }
        event.preventDefault();
        if (!event.repeat) {
          pressTalk();
        }
      }}
      onKeyUp={(event) => {
        if (!HOLD_KEYS.has(event.key)) {
          return;
        }
        event.preventDefault();
        releaseTalk();
      }}
    />
  );
};
