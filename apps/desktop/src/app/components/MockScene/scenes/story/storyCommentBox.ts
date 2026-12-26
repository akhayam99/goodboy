import { STORY_REVIEW } from './storyContent';

const FILE = `[data-file-path="${STORY_REVIEW.path}"]`;

export const STORY_LINE = `${FILE} [data-gutter="new:${STORY_REVIEW.line}"]`;

export const STORY_COMMENT_BOX = `${FILE} [data-slot="comment-composer"] textarea[aria-label$=" ${STORY_REVIEW.line}"]`;
