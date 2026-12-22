import { Microphone } from '@goodboy/ui/icons';
import { cn, DecodingText, ICON_SIZE, Kbd, TOP_BAR_PILL, TruncatedText } from '@goodboy/ui';
import { shortcutGlyphs } from '../../../../shared/keyboard/registry';
import { useIsVoiced } from '../../hooks/useIsVoiced';

type Props = {
  readonly said: string;
  readonly pendingWords: number;
  readonly isWorking: boolean;
  readonly dictationName?: string;
};

type LookParams = {
  readonly isWorking: boolean;
  readonly dictationName: string | undefined;
  readonly glyph: string;
};

type Look = {
  readonly label: string;
  readonly kind: 'working' | 'dictating' | 'listening';
};

const lookOf = ({ isWorking, dictationName, glyph }: LookParams): Look => {
  if (isWorking) {
    return { label: 'Working', kind: 'working' };
  }
  if (dictationName !== undefined) {
    return {
      label: `Dictating into ${dictationName}, release ${glyph} to stop`,
      kind: 'dictating',
    };
  }
  return { label: `Listening, release ${glyph} to run`, kind: 'listening' };
};

export const ListenPill = ({ said, pendingWords, isWorking, dictationName }: Props) => {
  const isVoiced = useIsVoiced();
  const glyph = shortcutGlyphs('voice.talk');
  const look = lookOf({ isWorking, dictationName, glyph });
  return (
    <div aria-label={look.label} data-voice-pill={look.kind} className={TOP_BAR_PILL}>
      <Microphone
        size={ICON_SIZE.row}
        aria-hidden
        className={cn('shrink-0', isWorking ? 'text-info' : 'text-danger')}
      />
      {dictationName === undefined ? null : (
        <TruncatedText className="max-w-1/3 shrink-0 text-faint-foreground">
          {`Dictating · ${dictationName}`}
        </TruncatedText>
      )}
      <span className="flex min-w-0 flex-1 justify-end overflow-hidden whitespace-nowrap">
        <span className="min-w-full shrink-0 text-left">
          <DecodingText
            committed={said}
            pendingCount={pendingWords}
            isFinal={isWorking}
            isVoiced={isVoiced}
          />
        </span>
      </span>
      {isWorking ? (
        <span aria-hidden className="shrink-0 text-chip text-muted-foreground">
          Working
        </span>
      ) : (
        <Kbd look="inline" aria-hidden className="shrink-0">
          {glyph}
        </Kbd>
      )}
    </div>
  );
};
