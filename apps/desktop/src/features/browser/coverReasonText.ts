import type { CoverReason } from './createOverlayWatch';

type Params = {
  readonly reason: CoverReason;
};

export const coverReasonText = ({ reason }: Params): string | null => {
  switch (reason) {
    case 'menu':
    case 'dialog':
    case 'tooltip':
    case 'page':
      return 'Hidden for now';
    case 'drag':
      return null;
    default: {
      const unreachable: never = reason;
      return unreachable;
    }
  }
};
