import { Microphone } from '@goodboy/ui/icons';
import { cn, DecodingText, ICON_SIZE, Kbd, TOP_BAR_PILL } from '@goodboy/ui';
import { shortcutGlyphs } from '../../../../shared/keyboard/registry';
import { useIsVoiced } from '../../hooks/useIsVoiced';

type Props = {
  readonly said: string;
  readonly pendingWords: number;
  readonly isWorking: boolean;
};

export const ListenPill = ({ said, pendingWords, isWorking }: Props) => {
  const isVoiced = useIsVoiced();
  const glyph = shortcutGlyphs('voice.talk');
  const label = isWorking ? 'Working' : `Listening, release ${glyph} to run`;
  return (
    <div
      aria-label={label}
      data-voice-pill={isWorking ? 'working' : 'listening'}
      className={TOP_BAR_PILL}
    >
      <Microphone
        size={ICON_SIZE.row}
        aria-hidden
        className={cn('shrink-0', isWorking ? 'text-info' : 'text-danger')}
      />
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
