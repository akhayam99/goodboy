import type { TeamThreadKey } from '@goodboy/types';
import { maskKeys } from '../../../shared/utils/maskSecrets/maskKeys';
import { maskMailSecrets } from '../../../shared/utils/maskSecrets/maskMailSecrets';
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

const MAX_LINE = 20_000;

const threadNameOf = ({ spot, messages, words }: NameParams): ThreadName => {
  const { kind, name, label, isTalk } = spot;
  if (isTalk) {
    return { identifier: label, title: `Messages with ${label}` };
  }
  if (kind !== 'public') {
    return { identifier: label, title: `Thread in ${label}` };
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
    identifier: slackThreadIdentifier({ channelName: name, text }),
    title: slackThreadTitle({ text }),
  };
};

export const teamLaunchSpecOf = ({ thread, spot, messages, words }: Params): LaunchSpec => {
  const goalSeed = goalFromThread({
    place: spot.label,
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
    externalTask,
    briefSource:
      spot.kind === 'public'
        ? issueBriefSourceFor({ task: externalTask, body: goalSeed, noun: 'thread' })
        : null,
  };
};
