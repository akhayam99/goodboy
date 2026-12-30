import { addReviewDraft } from './addReviewDraft';
import { discardReviewDraft } from './discardReviewDraft';
import { loadReviewDrafts } from './loadReviewDrafts';
import { discardReview, setReviewSubmission, submitReview } from './reviewSubmission';
import { queueAgentReviewComments } from './queueAgentReviewComments';
import { updateReviewDraft } from './updateReviewDraft';
import { onDemandActions } from '../../onDemandActions';
import type { SliceDeps } from '../../slice-types';

export const createReviewDraftsSlice = ({ set, get }: SliceDeps) => {
  const later = onDemandActions({
    get,
    title: "Couldn't send your review",
    load: async () => (await import('./publishPrReview')).publishPrReview(set, get),
  });
  return {
    loadReviewDrafts: loadReviewDrafts(set),
    addReviewDraft: addReviewDraft(set),
    updateReviewDraft: updateReviewDraft(set),
    discardReviewDraft: discardReviewDraft(set),
    queueAgentReviewComments: queueAgentReviewComments(set, get),
    publishPrReview: later((publish) => publish),
    setReviewSubmission: setReviewSubmission(set),
    submitReview: submitReview(set, get),
    discardReview: discardReview(set, get),
  };
};
export { reviewDraftsInitialState } from './state';
