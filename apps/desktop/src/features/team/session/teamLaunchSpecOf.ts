import type { TeamThreadKey } from '@goodboy/types';
import { issueBriefSourceFor } from '../../inbox/issueBriefSourceFor';
import type { LaunchExternalTask, LaunchSpec } from '../../inbox/launchSpecFor';
import { goalFromThread } from '../../integrations/slack/goalFromThread';
import {
  slackThreadExternalId,
  slackThreadIdentifier,
  slackThreadTitle,
} from '../../integrations/slack/threadFormulas';
import type { TeamMessage } from '../rows/teamSnapshot';
import { teamLineOf } from '../view/teamLineOf';
import type { TeamWords } from '../view/teamWordsTypes';

type Params = {
  readonly thread: TeamThreadKey;
  readonly channelName: string;
  readonly messages: ReadonlyArray<TeamMessage>;
  readonly words: TeamWords;
};

export const teamLaunchSpecOf = ({ thread, channelName, messages, words }: Params): LaunchSpec => {
  const [head] = messages;
  const text = teamLineOf({ text: head?.text ?? '', fileNames: head?.fileNames ?? [], words });
  const goalSeed = goalFromThread({ channelName, messages, userNames: words.userNames });
  const externalTask = {
    provider: 'slack',
    externalId: slackThreadExternalId(thread),
    identifier: slackThreadIdentifier({ channelName, text }),
    url: '',
    title: slackThreadTitle({ text }),
  } satisfies LaunchExternalTask;
  return {
    linkedSessionId: null,
    goalSeed,
    externalTask,
    briefSource: issueBriefSourceFor({ task: externalTask, body: goalSeed, noun: 'thread' }),
  };
};
