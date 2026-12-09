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
    case 'drag':
      return 'Hidden for now';
    default: {
      const unreachable: never = reason;
      return unreachable;
    }
  }
};
