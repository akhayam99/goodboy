import { currentPlatform } from '../../platform';

type Params = {
  readonly event: KeyboardEvent;
};

const LINE_START = '\x01';
const LINE_END = '\x05';
const LINE_KILL = '\x15';
const WORD_BACK = '\x1bb';
const WORD_FORWARD = '\x1bf';
const WORD_KILL = '\x1b\x7f';

export const macEditSequenceOf = ({ event }: Params): string | null => {
  if (event.type !== 'keydown' || currentPlatform() !== 'darwin') {
    return null;
  }
  if (event.ctrlKey || event.shiftKey) {
    return null;
  }
  if (event.metaKey && !event.altKey) {
    if (event.key === 'ArrowLeft') {
      return LINE_START;
    }
    if (event.key === 'ArrowRight') {
      return LINE_END;
    }
    return event.key === 'Backspace' ? LINE_KILL : null;
  }
  if (event.altKey && !event.metaKey) {
    if (event.key === 'ArrowLeft') {
      return WORD_BACK;
    }
    if (event.key === 'ArrowRight') {
      return WORD_FORWARD;
    }
    return event.key === 'Backspace' ? WORD_KILL : null;
  }
  return null;
};
