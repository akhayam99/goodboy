import { addSlackReaction } from './addSlackReaction';
import { refreshSlackChannels } from './refreshSlackChannels';
import { refreshSlackThread } from './refreshSlackThread';
import { refreshSlackUsers } from './refreshSlackUsers';
import { removeSlackReaction } from './removeSlackReaction';
import { replyToSlackThread } from './replyToSlackThread';
import type { SliceDeps } from '../../slice-types';

export { slackThreadsInitialState, slackThreadKey } from './state';

export const createSlackThreadsSlice = ({ set, get }: SliceDeps) => ({
  refreshSlackChannels: refreshSlackChannels(set, get),
  refreshSlackUsers: refreshSlackUsers(set, get),
  refreshSlackThread: refreshSlackThread(set, get),
  replyToSlackThread: replyToSlackThread(get),
  addSlackReaction: addSlackReaction(get),
  removeSlackReaction: removeSlackReaction({ get }),
});
