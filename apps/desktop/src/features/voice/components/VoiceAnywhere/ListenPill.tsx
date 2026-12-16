import { Microphone } from '@goodboy/ui/icons';
import { cn, ICON_SIZE, Kbd, TOP_BAR_CONTROL } from '@goodboy/ui';
import { shortcutGlyphs } from '../../../../shared/keyboard/registry';

type Props = {
  readonly said: string;
  readonly partial: string;
  readonly isWorking: boolean;
};

export const ListenPill = ({ said, partial, isWorking }: Props) => {
  const glyph = shortcutGlyphs('voice.talk');
  const label = isWorking ? 'Working' : `Listening, release ${glyph} to run`;
  return (
    <div
      role="status"
      aria-label={label}
      data-voice-pill={isWorking ? 'working' : 'listening'}
      className={cn(
        TOP_BAR_CONTROL.height,
        TOP_BAR_CONTROL.radius,
        'material-raised flex min-w-0 items-center gap-1 border border-border-soft bg-subtle px-2 in-data-[material=glass]:border-transparent in-data-[material=glass]:bg-(--material-raised-fill) text-chip text-faint-foreground @min-chrome-labels/topbar:w-50 @min-chrome-wide/topbar:w-70',
      )}
    >
      <Microphone
        size={ICON_SIZE.row}
        aria-hidden
        className={cn('shrink-0', isWorking ? 'text-info' : 'text-danger')}
      />
      <span className="flex min-w-0 flex-1 justify-end overflow-hidden whitespace-nowrap">
        <span className="min-w-full shrink-0 text-left">
          <span className="text-foreground">{said}</span>
          <span className="text-muted-foreground">{partial}</span>
        </span>
      </span>
      <Kbd look="inline" aria-hidden className="shrink-0">
        {isWorking ? 'Working' : glyph}
      </Kbd>
    </div>
  );
};
