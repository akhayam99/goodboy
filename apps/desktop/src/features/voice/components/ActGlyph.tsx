import { CircleCheck, CircleMinus, CircleX, Undo2, type IconGlyph } from '@goodboy/ui/icons';
import { ICON_SIZE, StateDot, type DotState } from '@goodboy/ui';
import type { StepStatus } from '../../commands/plan';
import { stepWordOf } from '../stepWordOf';

type Props = {
  readonly status: StepStatus;
};

type Mark = { readonly dot: DotState } | { readonly icon: IconGlyph; readonly className: string };

const MARKS = {
  waiting: { dot: 'idle' },
  running: { dot: 'running' },
  needs: { dot: 'needsYou' },
  done: { icon: CircleCheck, className: 'text-success' },
  failed: { icon: CircleX, className: 'text-danger' },
  skipped: { icon: CircleMinus, className: 'text-faint-foreground' },
  undone: { icon: Undo2, className: 'text-faint-foreground' },
} as const satisfies Record<StepStatus, Mark>;

export const ActGlyph = ({ status }: Props) => {
  const word = stepWordOf({ status });
  const mark: Mark = MARKS[status];
  if ('dot' in mark) {
    return (
      <span className="flex h-[1lh] w-4 shrink-0 items-center justify-center">
        <StateDot state={mark.dot} isLive label={word} />
      </span>
    );
  }
  const Icon = mark.icon;
  return (
    <span
      role="img"
      aria-label={word}
      className={`flex h-[1lh] w-4 shrink-0 items-center justify-center ${mark.className}`}
    >
      <Icon size={ICON_SIZE.notice} aria-hidden />
    </span>
  );
};
