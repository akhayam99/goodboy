import type { KeyboardEvent } from 'react';

type Params = {
  readonly event: Pick<KeyboardEvent, 'key' | 'metaKey' | 'ctrlKey' | 'altKey' | 'shiftKey'>;
};

const STEP: Readonly<Partial<Record<string, -1 | 1>>> = { ArrowLeft: -1, ArrowRight: 1 };

export const stepKeyOf = ({ event }: Params): -1 | 1 | null =>
  event.metaKey || event.ctrlKey || event.altKey || event.shiftKey
    ? null
    : (STEP[event.key] ?? null);
