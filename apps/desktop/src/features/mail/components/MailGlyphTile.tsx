import { GithubIcon, GitlabIcon, ICON_SIZE, cn } from '@goodboy/ui';
import { Calendar, Lock, TriangleAlert } from '@goodboy/ui/icons';
import type { MailGlyph } from '../view/mailEntryTypes';
import type { MailAvatarSize } from './mailAvatarSize';

type Props = {
  readonly glyph: Exclude<MailGlyph, 'person' | 'company'>;
  readonly size: MailAvatarSize;
};

const BOX = {
  sm: 'size-5 rounded-md',
  md: 'size-6 rounded-md',
  lg: 'size-7 rounded-lg',
  xl: 'size-8 rounded-lg',
  '2xl': 'size-10 rounded-lg',
  '3xl': 'size-12 rounded-lg',
} as const satisfies Record<MailAvatarSize, string>;

const MARK = {
  sm: ICON_SIZE.mark,
  md: ICON_SIZE.row,
  lg: ICON_SIZE.control,
  xl: ICON_SIZE.control,
  '2xl': ICON_SIZE.hero,
  '3xl': ICON_SIZE.hero,
} as const satisfies Record<MailAvatarSize, number>;

const ICONS = {
  calendar: Calendar,
  github: GithubIcon,
  gitlab: GitlabIcon,
  lock: Lock,
  warning: TriangleAlert,
} as const;

export const MailGlyphTile = ({ glyph, size }: Props) => {
  const Icon = ICONS[glyph];
  return (
    <span
      aria-hidden
      data-glyph={glyph}
      className={cn(
        'inline-flex shrink-0 items-center justify-center',
        BOX[size],
        glyph === 'warning' ? 'bg-danger-subtle text-danger' : 'bg-fill text-muted-foreground',
      )}
    >
      <Icon size={MARK[size]} aria-hidden />
    </span>
  );
};
