import { useCallQuietStore } from '../../notifications/away/callQuietStore';
import { openLinkOrThrow } from '../../open/openLinkOrThrow';
import { useCallChipStore } from './callChipStore';
import type { ChipEffect, ChipInput } from './callChipTypes';
import { useCallOfferStore } from './callOfferStore';
import { reduceCallChip } from './reduceCallChip';
import { showChipFault } from './showChipFault';
import { silencedUntilOf } from './silencedUntilOf';
import { TRANSCRIBE_CHIP_COPY } from './transcribeChipCopy';

type Params = {
  readonly input: ChipInput;
  readonly now: number;
};

type EffectParams = {
  readonly effect: ChipEffect;
};

const ANSWERED_KEPT = 24;

const runEffect = ({ effect }: EffectParams): void => {
  if (effect.kind === 'answered') {
    const { call, at, isDeclined } = effect;
    useCallOfferStore.setState((current) => ({
      answered: [...current.answered.filter((id) => id !== call.id), call.id].slice(-ANSWERED_KEPT),
      silencedUntil: isDeclined
        ? silencedUntilOf({
            active: current.active,
            call,
            at,
            silencedUntil: current.silencedUntil,
          })
        : current.silencedUntil,
    }));
    return;
  }
  if (effect.kind === 'open-link') {
    const { call } = effect;
    if (call.link === null) {
      return;
    }
    openLinkOrThrow({ url: call.link, sessionId: null, place: 'outside' })
      .then(() => applyChipInput({ input: { kind: 'joined', call }, now: Date.now() }))
      .catch((error: unknown) =>
        showChipFault({ title: TRANSCRIBE_CHIP_COPY.joinFailedTitle, error, retry: 'join' }),
      );
    return;
  }
  useCallQuietStore
    .getState()
    .startQuiet({ quiet: { eventId: effect.eventId, until: effect.until } });
};

export const applyChipInput = ({ input, now }: Params): void => {
  const reduced = reduceCallChip({
    state: useCallChipStore.getState().state,
    input,
    answered: useCallOfferStore.getState().answered,
    now,
  });
  useCallChipStore.setState({ state: reduced.state });
  for (const effect of reduced.effects) {
    runEffect({ effect });
  }
};
