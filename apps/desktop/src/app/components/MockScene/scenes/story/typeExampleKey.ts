import { STORY_EXAMPLE_KEY } from './storyTasks';
import { STORY_KEY_FIELD } from './storyKeyField';

type Params = {
  readonly root: Document;
};

const TYPE_STEP_MS = 42;
const TYPE_CHUNK = 2;

const HAVE_KEY = 'I have a key';
const FRAME_BUTTONS = 'section[aria-label="Connect Linear"] button';

const haveKeyButtonOf = ({ root }: Params): HTMLElement | undefined =>
  [...root.querySelectorAll<HTMLElement>(FRAME_BUTTONS)].find(
    (button) => button.textContent === HAVE_KEY,
  );

const typing = new WeakSet<HTMLInputElement>();

export const typeExampleKey = ({ root }: Params): boolean => {
  const input = root.querySelector<HTMLInputElement>(STORY_KEY_FIELD);
  const view = root.defaultView;
  if (input === null) {
    haveKeyButtonOf({ root })?.click();
    return false;
  }
  if (view === null) {
    return false;
  }
  if (typing.has(input)) {
    return true;
  }
  const setValue = Object.getOwnPropertyDescriptor(view.HTMLInputElement.prototype, 'value')?.set;
  if (setValue === undefined) {
    return false;
  }
  input.focus();
  typing.add(input);
  let length = 0;
  const timer = view.setInterval(() => {
    length = Math.min(length + TYPE_CHUNK, STORY_EXAMPLE_KEY.length);
    setValue.call(input, STORY_EXAMPLE_KEY.slice(0, length));
    input.dispatchEvent(new view.Event('input', { bubbles: true }));
    if (length < STORY_EXAMPLE_KEY.length) {
      return;
    }
    view.clearInterval(timer);
    view.setTimeout(() => {
      typing.delete(input);
      input.dispatchEvent(new view.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    }, TYPE_STEP_MS);
  }, TYPE_STEP_MS);
  return true;
};
