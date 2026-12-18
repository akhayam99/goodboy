import type { TurnEvent } from '@goodboy/types';

type DeniedCallsParams = {
  readonly events: ReadonlyArray<TurnEvent>;
  readonly runId: string;
};

export const deniedCallsOf = ({ events, runId }: DeniedCallsParams): ReadonlyArray<string> => {
  const allowed = new Set<string>();
  for (const event of events) {
    if (
      event.kind === 'permission_decision' &&
      event.runId === runId &&
      event.decision === 'allow'
    ) {
      allowed.add(event.toolUseId);
    }
  }
  return events.flatMap((event) =>
    event.kind === 'permission_request' && event.runId === runId && !allowed.has(event.toolUseId)
      ? [event.toolName]
      : [],
  );
};
