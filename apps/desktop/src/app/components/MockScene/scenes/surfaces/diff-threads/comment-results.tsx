import { CommentResultsScene } from './CommentResultsScene';

export const DIFF_THREADS_COMMENT_RESULTS_SCENES = {
  'diff-comment-fix-ready': () => <CommentResultsScene variant="fix-ready" />,
  'diff-comment-answered': () => <CommentResultsScene variant="answered" />,
  'diff-comment-applied': () => <CommentResultsScene variant="applied" />,
  'diff-comment-failed': () => <CommentResultsScene variant="failed" />,
  'diff-comment-question': () => <CommentResultsScene variant="question" />,
  'diff-comment-at-work': () => <CommentResultsScene variant="at-work" />,
  'diff-comment-waits': () => <CommentResultsScene variant="waits" />,
  'diff-comment-gone': () => <CommentResultsScene variant="gone" />,
};
