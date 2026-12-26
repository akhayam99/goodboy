import { loadConversation } from './conversation/loadConversation';
import { sendConversationComment } from './conversation/sendConversationComment';
import { setConversationDraft } from './conversation/setConversationDraft';
import { loadPullRequestView } from './loadPullRequestView';
import { notePullRequestEdit } from './notePullRequestEdit';
import { pullRequestViewInitialState } from './state';
import type {
  LoadPullRequestViewParams,
  NotePullRequestEditParams,
  PullRequestViewSlice,
} from './types';
import type { SliceDeps } from '../../slice-types';

export const createPullRequestViewSlice = ({ set, get }: SliceDeps): PullRequestViewSlice => ({
  ...pullRequestViewInitialState,
  loadConversation: loadConversation({ set, get }),
  setConversationDraft: setConversationDraft({ set }),
  sendConversationComment: sendConversationComment({ set, get }),
  loadPullRequestView: (params: LoadPullRequestViewParams) =>
    loadPullRequestView({ set, get, ...params }),
  notePullRequestEdit: (params: NotePullRequestEditParams) =>
    notePullRequestEdit({ set, ...params }),
});
