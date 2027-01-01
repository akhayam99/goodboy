import type { TurnEvent } from '@goodboy/types';

type Params = {
  readonly events: ReadonlyArray<TurnEvent>;
};

type Held = {
  readonly runId: string;
  readonly tokens: number;
};

const MIN_HELD = 20_000;
const SHORTENED_SHARE = 0.7;

export const hasHeldLess = ({ events }: Params): boolean => {
  let held: ReadonlyArray<Held> = [];
  let sessionId: string | null = null;
  for (const event of events) {
    if (event.kind === 'provider_session_init') {
      const isSame = sessionId === null || sessionId === event.providerSessionId;
      held = isSame ? held : held.filter((entry) => entry.runId === event.runId);
      sessionId = event.providerSessionId;
      continue;
    }
    const tokens = event.kind === 'usage' ? event.usage.contextTokens : undefined;
    if (event.kind === 'usage' && tokens !== undefined) {
      held = [
        ...held.filter((entry) => entry.runId !== event.runId),
        { runId: event.runId, tokens },
      ];
    }
  }
  const last = held.at(-1);
  const before = held.at(-2);
  return (
    last !== undefined &&
    before !== undefined &&
    before.tokens >= MIN_HELD &&
    last.tokens < before.tokens * SHORTENED_SHARE
  );
};
