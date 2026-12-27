import { STORY_COMMENT_BOX } from './storyCommentBox';
import { STORY_REVIEW } from './storyContent';

type Params = {
  readonly root: Document;
};

const TYPE_STEP_MS = 36;
const TYPE_CHUNK = 2;

const typing = new WeakSet<HTMLTextAreaElement>();

export const typeStoryComment = ({ root }: Params): void => {
  const box = root.querySelector<HTMLTextAreaElement>(STORY_COMMENT_BOX);
  const view = root.defaultView;
  if (box === null || view === null || typing.has(box)) {
    return;
  }
  if (box.value === STORY_REVIEW.comment || !STORY_REVIEW.comment.startsWith(box.value)) {
    return;
  }
  const setValue = Object.getOwnPropertyDescriptor(
    view.HTMLTextAreaElement.prototype,
    'value',
  )?.set;
  if (setValue === undefined) {
    return;
  }
  typing.add(box);
  let length = box.value.length;
  const timer = view.setInterval(() => {
    length = Math.min(length + TYPE_CHUNK, STORY_REVIEW.comment.length);
    setValue.call(box, STORY_REVIEW.comment.slice(0, length));
    box.dispatchEvent(new view.Event('input', { bubbles: true }));
    if (length < STORY_REVIEW.comment.length && box.isConnected) {
      return;
    }
    view.clearInterval(timer);
    typing.delete(box);
  }, TYPE_STEP_MS);
};
