import { Button, Kbd } from '@goodboy/ui';
import { Microphone, MicrophoneSlash, Send } from '@goodboy/ui/icons';
import { useAppStore } from '../../../../store';
import { NAMES } from '../../../../shared/utils/names';
import { voiceTalkPort } from '../../voiceTalkPort';

type Props = {
  readonly draft: string;
  readonly onDraft: (draft: string) => void;
  readonly onSend: () => void;
};

const HOLD_KEYS = new Set([' ', 'Enter']);

const press = (): void => voiceTalkPort.hold?.press();

const release = (): void => voiceTalkPort.hold?.release();

export const TalkBox = ({ draft, onDraft, onSend }: Props) => {
  const mic = useAppStore((state) => state.voiceMic);
  const said = useAppStore((state) => state.voiceHeard?.said ?? '');
  const partial = useAppStore((state) => state.voiceHeard?.partial ?? '');
  const verdict = useAppStore((state) => state.voiceHeard?.verdict ?? 'idle');
  const isListening = mic === 'listening';
  const canListen = mic !== 'blocked' && mic !== 'downloading';
  const isHeardShown = verdict === 'listening' || verdict === 'working';

  return (
    <div className="material-raised flex min-w-0 items-center gap-default rounded-xl border border-border-soft bg-subtle p-default">
      <Button
        variant="primary"
        className="size-11 shrink-0 rounded-full"
        aria-label={NAMES.holdToTalk}
        aria-pressed={isListening}
        disabled={!canListen}
        onPointerDown={press}
        onPointerUp={release}
        onPointerLeave={release}
        onKeyDown={(event) => {
          if (!HOLD_KEYS.has(event.key)) {
            return;
          }
          event.preventDefault();
          if (!event.repeat) {
            press();
          }
        }}
        onKeyUp={(event) => {
          if (!HOLD_KEYS.has(event.key)) {
            return;
          }
          event.preventDefault();
          release();
        }}
      >
        {canListen ? <Microphone aria-hidden /> : <MicrophoneSlash aria-hidden />}
      </Button>
      <div className="flex min-w-0 flex-1 flex-col gap-tight">
        {isHeardShown ? (
          <p data-voice-transcript="" className="min-w-0 truncate text-prose">
            <span className="text-foreground">{said}</span>
            <span className="text-muted-foreground">{partial}</span>
          </p>
        ) : (
          <input
            type="text"
            value={draft}
            onChange={(event) => onDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                event.preventDefault();
                onSend();
                return;
              }
              if (event.key === 'Escape' && draft !== '') {
                event.preventDefault();
                onDraft('');
              }
            }}
            aria-label={NAMES.voicePhrase}
            placeholder={NAMES.voicePhrase}
            className="min-w-0 bg-transparent text-prose text-foreground placeholder:text-faint-foreground focus:outline-none"
          />
        )}
        <span className="flex items-center gap-tight text-meta text-faint-foreground">
          <span>{isListening ? 'Release' : 'Hold'}</span>
          <Kbd>⌥ Space</Kbd>
          <span>{isListening ? 'to send' : 'to talk, or type and press Enter'}</span>
        </span>
      </div>
      {draft.trim() === '' || isHeardShown ? null : (
        <Button variant="quiet" size="sm" aria-label={NAMES.sendPhrase} onClick={onSend}>
          <Send aria-hidden />
        </Button>
      )}
    </div>
  );
};
