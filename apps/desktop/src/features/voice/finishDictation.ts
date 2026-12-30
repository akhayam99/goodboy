import type { DictationHold } from '../../shared/dictation/dictationTypes';
import { finishedDictations } from '../../shared/dictation/finishedDictations';

type Params = {
  readonly hold: DictationHold;
  readonly heard: string;
};

export const finishDictation = ({ hold, heard }: Params): void => {
  const { fieldId, element, field, captureId, before, selected, after, applied } = hold;
  if (applied === null) {
    return;
  }
  const start = before.length;
  const end = applied.length - after.length;
  finishedDictations.add({
    finished: {
      fieldId,
      name: field.name,
      element: new WeakRef(element),
      field,
      captureId,
      heard,
      written: applied.slice(start, end),
      span: { start, end },
      value: applied,
      valueBefore: `${before}${selected}${after}`,
      selectedBefore: { start, end: start + selected.length },
    },
  });
};
