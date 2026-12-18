import { useState, type RefObject } from 'react';
import { Button, DecodingText, Kbd, Meter, Tooltip } from '@goodboy/ui';
import { Microphone, MicrophoneSlash, Send } from '@goodboy/ui/icons';
import { useAppStore } from '../../../../store';
import { shortcutKeysOf } from '../../../../shared/keyboard/shortcutKeysOf';
import { NAMES } from '../../../../shared/utils/names';
import { DICTATION_TARGETS } from '../../../../shared/dictation/dictationTargets';
import { useDictationField } from '../../../../shared/hooks/useDictationField';
import { voiceTalkPort } from '../../voiceTalkPort';
import { useIsVoiced } from '../../hooks/useIsVoiced';

type Props = {
  readonly draft: string;
  readonly inputRef: RefObject<HTMLInputElement | null>;
  readonly onDraft: (draft: string) => void;
  readonly onSend: () => void;
  readonly onFocusInput: () => void;
};

const HOLD_KEYS = new Set([' ', 'Enter']);

const pressTalk = (): void => voiceTalkPort.hold?.press();

const releaseTalk = (): void => voiceTalkPort.hold?.release();

export const TalkBox = ({ draft, inputRef, onDraft, onSend, onFocusInput }: Props) => {
  const mic = useAppStore((state) => state.voiceMic);
  const level = useAppStore((state) => state.voiceLevel);
  const said = useAppStore((state) => state.voiceHeard?.said ?? state.voicePlan?.utterance ?? '');
  const pendingWords = useAppStore((state) => state.voiceHeard?.pendingWords ?? 0);
  const isVoiced = useIsVoiced();
  const isTyped = useAppStore(
    (state) => (state.voiceHeard?.source ?? state.voicePlan?.source ?? null) === 'typed',
  );
  const isDictating = useAppStore((state) => state.voiceDictation !== null);
  const dictation = useDictationField({
    name: DICTATION_TARGETS.voiceBox,
    value: draft,
    onChange: onDraft,
  });
  const [isFocused, setIsFocused] = useState(false);
  const isListening = mic === 'listening';
  const canListen = mic !== 'blocked' && mic !== 'downloading';
  const isPhraseShown =
    !isDictating &&
    (isListening || (draft === '' && !isFocused && (said !== '' || pendingWords > 0)));

  return (
    <div className="material-raised flex min-w-0 items-center gap-default rounded-lg border border-border-soft bg-subtle p-default">
      <Tooltip content={canListen ? NAMES.holdToTalk : NAMES.voicePhraseTypeOnly}>
        <Button
          variant="primary"
          className="size-11 shrink-0 rounded-full"
          aria-label={NAMES.holdToTalk}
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
        >
          {canListen ? <Microphone aria-hidden /> : <MicrophoneSlash aria-hidden />}
        </Button>
      </Tooltip>
      <div className="flex min-w-0 flex-1 flex-col gap-tight">
        <div className="relative flex min-h-10 min-w-0 items-center">
          <input
            ref={inputRef}
            type="text"
            data-voice-input=""
            {...dictation}
            value={draft}
            onChange={(event) => onDraft(event.target.value)}
            onFocus={() => {
              setIsFocused(true);
              onFocusInput();
            }}
            onBlur={() => setIsFocused(false)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                event.preventDefault();
                onSend();
              }
            }}
            aria-label={NAMES.voiceCommandBox}
            placeholder={
              canListen
                ? `Hold ${shortcutKeysOf({ id: 'voice.talk' }).join(' ')} and speak, or type what you want done`
                : NAMES.voicePhraseTypeOnly
            }
            className={`w-full min-w-0 bg-transparent text-prose text-foreground placeholder:text-faint-foreground focus:outline-none ${isPhraseShown ? 'opacity-0' : ''}`}
          />
          {isPhraseShown ? (
            <p
              data-voice-transcript=""
              className="pointer-events-none absolute inset-0 flex min-w-0 items-center gap-tight"
            >
              <span className="min-w-0 truncate text-prose">
                <DecodingText
                  committed={said}
                  pendingCount={pendingWords}
                  isFinal={!isListening}
                  isVoiced={isVoiced}
                />
              </span>
              {isTyped && !isListening ? (
                <span className="shrink-0 text-meta text-faint-foreground">Typed</span>
              ) : null}
            </p>
          ) : null}
        </div>
        {isListening ? (
          <Meter
            size="xs"
            tone="danger"
            label={NAMES.voiceLevel}
            value={level}
            max={1}
            className="motion-reduce:hidden"
          />
        ) : null}
      </div>
      {canListen ? (
        <span
          aria-hidden
          className="flex shrink-0 items-center gap-tight text-meta text-faint-foreground"
        >
          <span>{isListening ? 'Release' : 'Hold'}</span>
          {shortcutKeysOf({ id: 'voice.talk' }).map((key) => (
            <Kbd key={key}>{key}</Kbd>
          ))}
        </span>
      ) : null}
      {draft.trim() === '' ? null : (
        <Tooltip content={NAMES.sendPhrase}>
          <Button variant="quiet" size="sm" aria-label={NAMES.sendPhrase} onClick={onSend}>
            <Send aria-hidden />
          </Button>
        </Tooltip>
      )}
    </div>
  );
};
