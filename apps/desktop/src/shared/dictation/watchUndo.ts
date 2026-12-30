import { currentPlatform } from '../platform';
import { finishedDictations } from './finishedDictations';
import { selectText } from './selectText';

type Params = {
  readonly element: HTMLElement;
};

type KeyParams = {
  readonly event: KeyboardEvent;
};

const watched = new WeakSet<HTMLElement>();

const isUndoKey = ({ event }: KeyParams): boolean => {
  const isHeld = currentPlatform() === 'darwin' ? event.metaKey : event.ctrlKey;
  return isHeld && !event.shiftKey && !event.altKey && event.key.toLowerCase() === 'z';
};

export const watchUndo = ({ element }: Params): void => {
  if (watched.has(element)) {
    return;
  }
  watched.add(element);
  element.addEventListener('keydown', (event) => {
    if (!isUndoKey({ event })) {
      return;
    }
    const last = [...finishedDictations.list()]
      .reverse()
      .find(
        (finished) =>
          finished.element.deref() === element &&
          finished.place === finished.field.getPlace() &&
          finished.value === finished.field.getValue(),
      );
    if (last === undefined) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    last.field.setValue({ value: last.valueBefore });
    requestAnimationFrame(() => selectText({ element, span: last.selectedBefore }));
  });
};
