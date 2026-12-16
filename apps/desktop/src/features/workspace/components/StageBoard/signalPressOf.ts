import type { MouseEvent } from 'react';
import type { BoardSignal } from './boardSignalOf';

type Params = {
  readonly signal: BoardSignal;
  readonly onOpenRequest?: ((event: MouseEvent) => void) | undefined;
  readonly onOpenAttention?: (() => void) | undefined;
};

type PressParams = {
  readonly event: MouseEvent;
};

type SignalPress = Readonly<{
  label: string;
  run: (params: PressParams) => void;
}>;

export const signalPressOf = ({
  signal,
  onOpenRequest,
  onOpenAttention,
}: Params): SignalPress | null => {
  if (signal.kind === 'attention' && onOpenAttention !== undefined) {
    return { label: signal.label, run: onOpenAttention };
  }
  if (signal.kind === 'request' && signal.requests.length > 0 && onOpenRequest !== undefined) {
    const numbers = signal.requests.flatMap((request) =>
      request.number === undefined ? [] : [String(request.number)],
    );
    const noun = signal.requests.length > 1 ? 'pull requests' : 'pull request';
    return {
      label: `Open ${noun} ${numbers.join(', ')}`.trim(),
      run: ({ event }) => onOpenRequest(event),
    };
  }
  return null;
};
