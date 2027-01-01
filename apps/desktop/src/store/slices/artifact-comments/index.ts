import { addArtifactComment } from './addArtifactComment';
import { editArtifactComment } from './editArtifactComment';
import { loadArtifactComments } from './loadArtifactComments';
import { removeArtifactComment } from './removeArtifactComment';
import { onDemandActions } from '../../onDemandActions';
import type { SliceDeps } from '../../slice-types';

export { artifactCommentsInitialState } from './state';

export const createArtifactCommentsSlice = ({ set, get }: SliceDeps) => {
  const sends = onDemandActions({
    get,
    title: "Couldn't send the comments",
    load: async () => (await import('./commentSendActions')).createCommentSendActions({ set, get }),
  });
  return {
    loadArtifactComments: loadArtifactComments(set, get),
    addArtifactComment: addArtifactComment(set),
    editArtifactComment: editArtifactComment(set),
    removeArtifactComment: removeArtifactComment(set, get),
    sendArtifactComments: sends((actions) => actions.sendArtifactComments),
    sendArtifactCommentsToAgent: sends((actions) => actions.sendArtifactCommentsToAgent),
  };
};
