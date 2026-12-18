import type { GetFn, SetFn } from './types';

type Params = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly text: string;
  readonly planId?: string;
};

export const stopLoop = ({ set, get, text, planId }: Params): void => {
  const loop = get().voiceLoop;
  const isActive = loop !== null && (loop.status === 'working' || loop.status === 'acting');
  if (loop === null || !isActive || (planId !== undefined && loop.planId !== planId)) {
    return;
  }
  set({
    voiceLoop: {
      ...loop,
      status: 'stopped',
      items: [...loop.items, { kind: 'end', text }],
    },
  });
};
