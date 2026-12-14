import { Chip, ICON_SIZE, Tooltip, cn } from '@goodboy/ui';
import { agentKindPalette, type AgentKind } from '../../../features/session/agent-kind';

type AgentKindChipDensity = 'label' | 'glyph' | 'bare';

type Props = {
  readonly kind: AgentKind;
  readonly density?: AgentKindChipDensity;
  readonly label?: string;
  readonly muted?: boolean;
  readonly title?: string;
  readonly isDecorative?: boolean;
  readonly className?: string;
};

export const AgentKindChip = ({
  kind,
  density = 'label',
  label,
  muted,
  title,
  isDecorative = false,
  className,
}: Props) => {
  const palette = agentKindPalette({ kind });
  const text = label ?? palette.label;
  const Icon = palette.icon;

  if (density === 'bare') {
    const bare = (
      <span
        role={isDecorative ? undefined : 'img'}
        aria-label={isDecorative ? undefined : (title ?? text)}
        aria-hidden={isDecorative ? true : undefined}
        className={cn(
          'inline-flex size-4 shrink-0 items-center justify-center',
          palette.fg,
          className,
        )}
      >
        <Icon size={ICON_SIZE.control} aria-hidden />
      </span>
    );
    if (isDecorative) {
      return bare;
    }
    return (
      <Tooltip content={title ?? text} anchorClassName="inline-flex shrink-0">
        {bare}
      </Tooltip>
    );
  }

  if (density === 'glyph') {
    const glyph = (
      <span
        role={isDecorative ? undefined : 'img'}
        aria-label={isDecorative ? undefined : (title ?? text)}
        aria-hidden={isDecorative ? true : undefined}
        className={cn(
          'inline-flex size-4.5 shrink-0 items-center justify-center rounded-full',
          palette.fg,
          'bg-current/12',
          className,
        )}
      >
        <Icon size={ICON_SIZE.mark} aria-hidden />
      </span>
    );
    if (isDecorative) {
      return glyph;
    }
    return (
      <Tooltip content={title ?? text} anchorClassName="inline-flex shrink-0">
        {glyph}
      </Tooltip>
    );
  }

  return (
    <Chip
      tone="neutral"
      kind="state"
      icon={
        <Icon
          size={ICON_SIZE.mark}
          aria-hidden
          className={cn('shrink-0', muted === true ? '' : palette.fg)}
        />
      }
      label={text}
      title={title}
      className={cn(
        'shrink-0 whitespace-nowrap',
        muted === true ? 'bg-muted text-faint-foreground' : [palette.wash, palette.ring],
        className,
      )}
    />
  );
};
