import { Bell, NotebookText, SquareCheck, type IconGlyph } from '@goodboy/ui/icons';
import type { ReminderKind } from '@goodboy/types';

type Params = {
  readonly kind: ReminderKind;
};

export const captureKindIconOf = ({ kind }: Params): IconGlyph => {
  switch (kind) {
    case 'todo':
      return SquareCheck;
    case 'reminder':
      return Bell;
    case 'note':
      return NotebookText;
    default: {
      const unreachable: never = kind;
      return unreachable;
    }
  }
};
