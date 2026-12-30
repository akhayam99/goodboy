import type { AppStore } from '../../../store/store';
import { dictationHoldPort } from '../../../shared/dictation/dictationHoldPort';
import type { DictationHold } from '../../../shared/dictation/dictationTypes';
import type { FinishedDictation } from '../../../shared/dictation/finishedDictations';
import { textControlOf } from '../../../shared/dictation/textControlOf';
import { startPoll } from '../../../shared/lib/usePoll/startPoll';
import { correctionWatches } from './correctionWatches';
import { settleCorrections } from './settleCorrections';

type Params = {
  readonly finished: FinishedDictation;
  readonly getState: () => AppStore;
};

type WatchParams = Pick<Params, 'getState'> & {
  readonly element: HTMLElement;
};

type ElementParams = Pick<WatchParams, 'element'>;

const MAX_TRACKS = 8;
const LEFT_CHECK_MS = 500;

const shownTextOf = ({ element }: ElementParams): string =>
  textControlOf({ element })?.value ?? element.textContent ?? '';

const holdsOf = ({ element }: ElementParams): ReadonlyArray<DictationHold> =>
  [dictationHoldPort.current, ...dictationHoldPort.awaited].filter(
    (hold): hold is DictationHold => hold?.element === element,
  );

const leave = ({ element, getState }: WatchParams): void => {
  settleCorrections({ element, getState });
  const watch = correctionWatches.get(element);
  if (watch !== undefined) {
    watch.tracks = [];
  }
};

const leaveIfChanged = ({ element, getState }: WatchParams): void => {
  const watch = correctionWatches.get(element);
  if (watch === undefined || watch.tracks.length === 0 || holdsOf({ element }).length > 0) {
    return;
  }
  if (!element.isConnected || shownTextOf({ element }) !== watch.text) {
    leave({ element, getState });
  }
};

const noteTyping = ({ element, getState }: WatchParams): void => {
  const watch = correctionWatches.get(element);
  if (watch === undefined || watch.tracks.length === 0) {
    return;
  }
  watch.text = shownTextOf({ element });
  if (holdsOf({ element }).some((hold) => hold.isWriting)) {
    return;
  }
  watch.stopWaiting ??= startPoll({
    run: () => leaveIfChanged({ element, getState }),
    everyMs: LEFT_CHECK_MS,
    gate: 'always',
    isImmediate: false,
  });
};

const listen = ({ element, getState }: WatchParams): void => {
  element.addEventListener('beforeinput', () => leaveIfChanged({ element, getState }));
  element.addEventListener('input', () => noteTyping({ element, getState }));
  element.addEventListener('focusout', () => settleCorrections({ element, getState }));
};

export const watchCorrections = ({ finished, getState }: Params): void => {
  const element = finished.element.deref();
  if (element === undefined || getState().appStudio?.kind === 'mail') {
    return;
  }
  const track = { finished, counted: new Set<string>() };
  const watch = correctionWatches.get(element);
  if (watch === undefined) {
    correctionWatches.set(element, { tracks: [track], text: finished.value, stopWaiting: null });
    listen({ element, getState });
    return;
  }
  watch.tracks = [...watch.tracks, track].slice(-MAX_TRACKS);
  watch.text = finished.value;
};
