import { parseOutcomeLine, stripOutcomeLine } from '@goodboy/core/auto';
import {
  extractAllCommentAnalysis,
  extractAllCommentReplies,
  extractAllCommentResolved,
  extractAllCommentWontfix,
  extractHandoff,
  extractPlanFromMarker,
  isReviewThreadId,
  stripControlMarkers,
} from '@goodboy/core/context';
import { carriesPullRequestText } from '../../../shared/utils/scribeProposal';

type Params = {
  readonly text: string;
};

type MarkersParams = {
  readonly markers: ReadonlyArray<{ readonly threadId: string }>;
};

const hasReviewThread = ({ markers }: MarkersParams): boolean =>
  markers.some((marker) => isReviewThreadId(marker.threadId));

export const isAssistantTextBlank = ({ text }: Params): boolean =>
  stripControlMarkers(stripOutcomeLine({ text })) === '' &&
  parseOutcomeLine({ text }) === null &&
  extractPlanFromMarker(text) === null &&
  extractHandoff(text) === null &&
  !carriesPullRequestText({ text }) &&
  !hasReviewThread({ markers: extractAllCommentAnalysis(text) }) &&
  !hasReviewThread({ markers: extractAllCommentResolved(text) }) &&
  !hasReviewThread({ markers: extractAllCommentWontfix(text) }) &&
  !hasReviewThread({ markers: extractAllCommentReplies(text) });
