import { STORY_EXAMPLE_KEY } from './storyTasks';

type Params = {
  readonly frame: Element;
};

const READING_MS = 900;

const pasted = new WeakSet<Element>();

export const pasteExampleKey = ({ frame }: Params): void => {
  if (pasted.has(frame)) {
    return;
  }
  pasted.add(frame);
  window.setTimeout(() => {
    const clipboardData = new DataTransfer();
    clipboardData.setData('text/plain', STORY_EXAMPLE_KEY);
    frame.dispatchEvent(
      new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData }),
    );
  }, READING_MS);
};
