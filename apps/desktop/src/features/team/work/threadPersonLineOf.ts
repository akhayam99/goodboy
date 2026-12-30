import type { WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { mailFactLineOf } from '../../mail/work/mailFactLineOf';
import type { TeamWords } from '../view/teamWordsTypes';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly words: TeamWords;
};

const MAX_NAME = 80;

export const threadPersonLineOf = ({ workspaceId, words }: Params): string => {
  const userId = useAppStore.getState().teamFeeds[workspaceId]?.person.userId ?? '';
  const name = mailFactLineOf({ text: words.people.get(userId)?.name ?? '', max: MAX_NAME });
  return `The name of the person in Slack: ${name === '' ? 'unknown' : JSON.stringify(name)}`;
};
