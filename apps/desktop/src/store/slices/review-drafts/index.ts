import { addReviewDraft } from './addReviewDraft';
import { discardReviewDraft } from './discardReviewDraft';
import { loadReviewDrafts } from './loadReviewDrafts';
import { publishPrReview } from './publishPrReview';
import { discardReview, setReviewSubmission, submitReview } from './reviewSubmission';
import { queueAgentReviewComments } from './queueAgentReviewComments';
import { updateReviewDraft } from './updateReviewDraft';
import type { SliceDeps } from '../../slice-types';

export const createReviewDraftsSlice = ({ set, get }: SliceDeps) => {
  return {
    loadReviewDrafts: loadReviewDrafts(set),
    addReviewDraft: addReviewDraft(set),
    updateReviewDraft: updateReviewDraft(set),
    discardReviewDraft: discardReviewDraft(set),
    queueAgentReviewComments: queueAgentReviewComments(set, get),
    publishPrReview: publishPrReview(set, get),
    setReviewSubmission: setReviewSubmission(set),
    submitReview: submitReview(set, get),
    discardReview: discardReview(set, get),
  };
};
export { reviewDraftsInitialState } from './state';
