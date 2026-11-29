import type { ReminderKind } from '@goodboy/types';

type Params = {
  readonly kind: ReminderKind;
};

export const nextCaptureKindOf = ({ kind }: Params): ReminderKind => {
  switch (kind) {
    case 'todo':
      return 'reminder';
    case 'reminder':
      return 'note';
    case 'note':
      return 'todo';
    default: {
      const unreachable: never = kind;
      return unreachable;
    }
  }
};
