import { importToolLabelOf, type ImportedConversation } from '@goodboy/core/session-import';
import { canReachPullRequest } from '../../turn/reach/canReachPullRequest';

type Params = {
  readonly conversation: Pick<ImportedConversation, 'title' | 'tool'>;
};

export const importedTitleOf = ({ conversation: { title, tool } }: Params): string =>
  canReachPullRequest({ goal: title, content: '', guidance: null, merging: 'goal' })
    ? `Imported from ${importToolLabelOf({ tool })}`
    : title;
