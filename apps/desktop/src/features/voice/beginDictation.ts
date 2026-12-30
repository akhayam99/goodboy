import type { AppStore } from '../../store/store';
import { dictationCaretPort } from './dictationCaretPort';
import { dictationHoldPort } from '../../shared/dictation/dictationHoldPort';
import type { DictationHold, DictationTarget } from '../../shared/dictation/dictationTypes';
import { selectionOf } from '../../shared/dictation/selectionOf';
import { watchHold } from '../../shared/dictation/watchHold';
import { watchUndo } from '../../shared/dictation/watchUndo';
import { retireCorrections } from './words/retireCorrections';
import { settleCorrections } from './words/settleCorrections';

type Params = {
  readonly target: DictationTarget;
  readonly getState: () => AppStore;
};

const MAX_AWAITED = 8;

const leaveCurrent = (): void => {
  const before = dictationHoldPort.current;
  if (before === null) {
    return;
  }
  before.release();
  before.settle?.({ outcome: 'dropped' });
  before.settle = null;
  if (before.captureId !== null) {
    dictationHoldPort.awaited = [...dictationHoldPort.awaited, before].slice(-MAX_AWAITED);
  }
};

export const beginDictation = ({ target, getState }: Params): void => {
  const { element, field, fieldId, name } = target;
  const value = field.getValue();
  const pending = dictationCaretPort.pending;
  const isCaretPending = pending !== null && pending.element === element && pending.value === value;
  const selection = selectionOf({ element }) ?? { start: value.length, end: value.length };
  const start = isCaretPending ? pending.caret : selection.start;
  const end = isCaretPending ? pending.caret : selection.end;
  leaveCurrent();
  settleCorrections({ element, getState });
  if (end > start) {
    retireCorrections({ element });
  }
  const hold: DictationHold = {
    fieldId,
    element,
    field,
    place: field.getPlace(),
    afterCaptureId: dictationHoldPort.keptCaptureId,
    captureId: null,
    before: value.slice(0, start),
    selected: value.slice(start, end),
    after: value.slice(end),
    heard: '',
    kept: '',
    applied: null,
    replaced: null,
    hasTyped: false,
    isWriting: false,
    isComposing: false,
    onComposed: null,
    release: () => undefined,
    settle: null,
  };
  dictationHoldPort.current = hold;
  hold.release = watchHold({ hold });
  watchUndo({ element });
  getState().voiceDictateStart({ fieldId, name });
};
