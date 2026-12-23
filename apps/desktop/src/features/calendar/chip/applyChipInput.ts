import { useCallQuietStore } from '../../notifications/away/callQuietStore';
import { openLinkOrThrow } from '../../open/openLinkOrThrow';
import { createLatestOnly } from '../../../store/runtime/state-writes/latestOnly';
import { useCallChipStore } from './callChipStore';
import { useCallChipTranscribeStore } from './callChipTranscribeStore';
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

const joins = createLatestOnly();

const clearJoinFault = (): void => {
  const { intent } = useCallChipTranscribeStore.getState();
  if (intent.kind === 'fault' && intent.retry === 'join') {
    useCallChipTranscribeStore.setState({ intent: { kind: 'none' } });
  }
};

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
    const mine = joins.claim({ key: call.id });
    openLinkOrThrow({ url: call.link, sessionId: null, place: 'outside' })
      .then(() => {
        joins.cancel({ key: call.id });
        clearJoinFault();
        applyChipInput({ input: { kind: 'joined', call }, now: Date.now() });
      })
      .catch((error: unknown) => {
        if (!mine.isCurrent()) {
          return;
        }
        showChipFault({
          title: TRANSCRIBE_CHIP_COPY.joinFailedTitle,
          error,
          retry: 'join',
          call: null,
        });
      });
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
