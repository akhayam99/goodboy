import {
  CircleAlert,
  CircleCheck,
  CircleDashed,
  CircleDot,
  CircleMinus,
  CircleX,
  Undo2,
  type IconGlyph,
} from '@goodboy/ui/icons';
import { ICON_SIZE } from '@goodboy/ui';
import type { StepStatus } from '../../../commands/plan';
import { stepLookOf } from '../../stepLookOf';

type Props = {
  readonly status: StepStatus;
};

const GLYPHS = {
  waiting: CircleDashed,
  running: CircleDot,
  done: CircleCheck,
  needs: CircleAlert,
  failed: CircleX,
  skipped: CircleMinus,
  undone: Undo2,
} as const satisfies Record<StepStatus, IconGlyph>;

export const ActionGlyph = ({ status }: Props) => {
  const Glyph = GLYPHS[status];
  const look = stepLookOf({ status });
  const tone = status === 'done' ? 'text-success' : look.className;
  return (
    <span role="img" aria-label={look.word} className={`flex size-4 shrink-0 ${tone}`}>
      <Glyph size={ICON_SIZE.notice} aria-hidden />
    </span>
  );
};
