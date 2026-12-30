import type { TeamThreadKey } from '@goodboy/types';
import { maskKeys } from '../../../shared/utils/maskSecrets/maskKeys';
import { maskMailSecrets } from '../../../shared/utils/maskSecrets/maskMailSecrets';
import { issueBriefSourceFor } from '../../inbox/issueBriefSourceFor';
import type { LaunchExternalTask, LaunchSpec } from '../../inbox/launchSpecFor';
import { goalFromThread } from '../../integrations/slack/goalFromThread';
import { PRIVATE_SLACK_TITLES } from '../../integrations/slack/PRIVATE_SLACK_TITLES';
import {
  slackThreadExternalId,
  slackThreadIdentifier,
  slackThreadTitle,
} from '../../integrations/slack/threadFormulas';
import type { TeamMessage } from '../rows/teamSnapshot';
import { teamLineOf } from '../view/teamLineOf';
import type { TeamSpot } from '../view/teamSpotOf';
import type { TeamWords } from '../view/teamWordsTypes';

type Params = {
  readonly thread: TeamThreadKey;
  readonly spot: TeamSpot;
  readonly messages: ReadonlyArray<TeamMessage>;
  readonly words: TeamWords;
};

type NameParams = Omit<Params, 'thread'>;

type ThreadName = Pick<LaunchExternalTask, 'identifier' | 'title'>;

type SpotParams = Pick<Params, 'spot'>;

const MAX_LINE = 20_000;

const hiddenTitleOf = ({ spot: { kind, isTalk } }: SpotParams): string | null => {
  if (kind === 'public') {
    return null;
  }
  return isTalk ? PRIVATE_SLACK_TITLES.talk : PRIVATE_SLACK_TITLES.thread;
};

const threadNameOf = ({ spot, messages, words }: NameParams): ThreadName => {
  const hiddenTitle = hiddenTitleOf({ spot });
  if (hiddenTitle !== null) {
    return { identifier: spot.label, title: hiddenTitle };
  }
  const [head] = messages;
  const line = teamLineOf({
    text: maskKeys({ text: head?.text ?? '' }),
    fileNames: head?.fileNames ?? [],
    words,
    maxLength: MAX_LINE,
  });
  const text = maskMailSecrets({ text: line });
  return {
    identifier: slackThreadIdentifier({ channelName: spot.name, text }),
    title: slackThreadTitle({ text }),
  };
};

export const teamLaunchSpecOf = ({ thread, spot, messages, words }: Params): LaunchSpec => {
  const goalSeed = goalFromThread({
    place: spot.kind === 'public' ? spot.label : null,
    isTalk: spot.isTalk,
    messages,
    userNames: words.userNames,
  });
  const externalTask = {
    provider: 'slack',
    externalId: slackThreadExternalId(thread),
    url: '',
    ...threadNameOf({ spot, messages, words }),
  } satisfies LaunchExternalTask;
  return {
    linkedSessionId: null,
    goalSeed,
    title: hiddenTitleOf({ spot }),
    externalTask,
    briefSource:
      spot.kind === 'public'
        ? issueBriefSourceFor({ task: externalTask, body: goalSeed, noun: 'thread' })
        : null,
  };
};
