import type { SliceDeps } from '../../slice-types';
import { sendArtifactComments } from './sendArtifactComments';
import { sendArtifactCommentsToAgent } from './sendArtifactCommentsToAgent';

export const createCommentSendActions = ({ set, get }: SliceDeps) => ({
  sendArtifactComments: sendArtifactComments(set, get),
  sendArtifactCommentsToAgent: sendArtifactCommentsToAgent({ set, get }),
});
