import { CircleAlert, CircleCheck, RefreshCw, TriangleAlert } from '@goodboy/ui/icons';
import { ICON_SIZE, cn, tintClasses, type Tone } from '@goodboy/ui';

type Props = {
  readonly word: string;
  readonly tone: Tone;
  readonly dataAttributes?: Readonly<Record<`data-${string}`, string>>;
};

const TONE_ICON: Readonly<Partial<Record<Tone, typeof CircleCheck>>> = {
  success: CircleCheck,
  info: RefreshCw,
  warning: TriangleAlert,
  danger: CircleAlert,
};

export const ToneWord = ({ word, tone, dataAttributes }: Props) => {
  const Icon = TONE_ICON[tone];
  return (
    <span
      data-tone={tone}
      {...dataAttributes}
      className={cn(
        'inline-flex shrink-0 items-center gap-1 text-meta',
        tone === 'neutral' ? 'text-muted-foreground' : tintClasses(tone).text,
      )}
    >
      {Icon === undefined ? null : <Icon size={ICON_SIZE.row} aria-hidden className="shrink-0" />}
      {word}
    </span>
  );
};
