import type { ReminderKind } from '@goodboy/types';

type Params = {
  readonly kind: ReminderKind;
};

export const captureKindWordOf = ({ kind }: Params): string => {
  switch (kind) {
    case 'todo':
      return 'Todo';
    case 'reminder':
      return 'Reminder';
    case 'note':
      return 'Note';
    default: {
      const unreachable: never = kind;
      return unreachable;
    }
  }
};
