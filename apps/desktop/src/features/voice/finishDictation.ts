import type { AppStore } from '../../store/store';
import type { DictationHold } from '../../shared/dictation/dictationTypes';
import { finishedDictations } from '../../shared/dictation/finishedDictations';
import { watchCorrections } from './words/watchCorrections';

type Params = {
  readonly hold: DictationHold;
  readonly heard: string;
  readonly language: string;
  readonly getState: () => AppStore;
};

export const finishDictation = ({ hold, heard, language, getState }: Params): void => {
  const { fieldId, element, field, place, captureId, before, selected, after, applied } = hold;
  if (applied === null) {
    return;
  }
  const start = before.length;
  const end = applied.length - after.length;
  const finished = {
    fieldId,
    name: field.name,
    element: new WeakRef(element),
    field,
    place,
    captureId,
    heard,
    language,
    written: applied.slice(start, end),
    span: { start, end },
    value: applied,
    valueBefore: `${before}${selected}${after}`,
    selectedBefore: { start, end: start + selected.length },
  };
  finishedDictations.add({ finished });
  watchCorrections({ finished, getState });
};
