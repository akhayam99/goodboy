import type { DictationHold } from '../../shared/dictation/dictationTypes';
import { holdValueOf } from '../../shared/dictation/holdValueOf';
import { isHoldOpen } from '../../shared/dictation/isHoldOpen';
import { rebaseHold } from '../../shared/dictation/rebaseHold';
import { selectionOf } from '../../shared/dictation/selectionOf';
import { selectText } from '../../shared/dictation/selectText';
import { textControlOf } from '../../shared/dictation/textControlOf';
import { writeHold } from '../../shared/dictation/writeHold';
import { dictationCaretPort } from './dictationCaretPort';
import type { Dictated } from './dictationTextOf';
import { joinDictation } from './joinDictation';
import { laterWordsOf } from './laterWordsOf';
import { snapNamesOf } from './snapNamesOf';

type Params = {
  readonly hold: DictationHold;
  readonly dictated: Dictated;
  readonly names: ReadonlyArray<string>;
  readonly words: ReadonlyMap<string, string>;
};

type CaretParams = Pick<Params, 'hold'> & {
  readonly written: string;
};

const caretAfter = ({ hold, written }: CaretParams): number => {
  const chunkStart = hold.before.length;
  const old = holdValueOf({ hold });
  const chunkEnd = old.length - hold.after.length;
  const newEnd = chunkStart + written.length;
  const { pending } = dictationCaretPort;
  const isCaretPending = pending?.element === hold.element && pending.value === old;
  const caret = isCaretPending
    ? pending.caret
    : (selectionOf({ element: hold.element })?.end ?? chunkEnd);
  if (caret < chunkStart) {
    return caret;
  }
  return caret > chunkEnd ? caret + newEnd - chunkEnd : newEnd;
};

const roomOf = ({ hold }: Pick<Params, 'hold'>): number => {
  const max = textControlOf({ element: hold.element })?.maxLength ?? -1;
  return max < 0 ? Number.POSITIVE_INFINITY : max - hold.before.length - hold.after.length;
};

export const applyDictation = ({ hold, dictated, names, words }: Params): boolean => {
  if (!isHoldOpen({ hold }) || !rebaseHold({ hold })) {
    return false;
  }
  const text = laterWordsOf({ heard: dictated.text, kept: hold.kept })
    .split('\n')
    .map((line) => (words.size === 0 ? line : snapNamesOf({ text: line, names: [], words })))
    .join('\n');
  hold.heard = dictated.text;
  if (text === '' && hold.applied === null) {
    return true;
  }
  const { element } = hold;
  const written = joinDictation({
    before: hold.before,
    after: hold.after,
    text,
    isEndSaid: dictated.isEndSaid,
    isHeardFromStart: hold.kept === '',
    isOneLine: element instanceof HTMLInputElement,
    room: roomOf({ hold }),
    names,
  });
  const value = `${hold.before}${written}${hold.after}`;
  if (hold.applied === value) {
    return true;
  }
  const caret = caretAfter({ hold, written });
  writeHold({ hold, value });
  const { applied } = hold;
  dictationCaretPort.pending = { element, value, caret };
  requestAnimationFrame(() => {
    if (dictationCaretPort.pending?.value === value) {
      dictationCaretPort.pending = null;
    }
    if (hold.field.getValue() === applied) {
      selectText({ element, span: { start: caret, end: caret } });
    }
  });
  return true;
};
