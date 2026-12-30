import { joinWords } from '../../../../shared/utils/joinWords';
import type { ConnectNeed } from '../../../connect/connectNeed';
import type { ConnectFact, ConnectProof } from '../../../connect/connectProof';
import type { SlackTokenProof } from '../slackTokenProof';
import { SLACK_CHOICES } from './slackChoices';

export type SlackProof = ConnectProof & {
  readonly found: SlackTokenProof;
  readonly reads: string;
};

type Params = {
  readonly found: SlackTokenProof;
  readonly need: ConnectNeed;
};

type ScopesParams = {
  readonly scopes: ReadonlyArray<string>;
};

const choicesOf = ({ scopes }: ScopesParams) =>
  SLACK_CHOICES.map(({ fact, scopes: asked }) => ({
    fact,
    isAllowed: asked.every((scope) => scopes.includes(scope)),
  }));

const replyFactOf = ({ scopes }: ScopesParams): ConnectFact => {
  if (!scopes.includes('chat:write')) {
    return { isAllowed: false, text: "Can't reply yet" };
  }
  const canReact = scopes.includes('reactions:write');
  return { isAllowed: true, text: canReact ? 'Can reply and react as you' : 'Can reply as you' };
};

const proofFactsOf = ({ scopes }: ScopesParams): ReadonlyArray<ConnectFact> => [
  { isAllowed: scopes.includes('channels:history'), text: 'Can read the channels you joined' },
  ...choicesOf({ scopes }).map(({ fact, isAllowed }) => ({
    isAllowed,
    text: `${isAllowed ? 'Can' : "Can't"} read ${fact}`,
  })),
  replyFactOf({ scopes }),
];

const readsOf = ({ scopes }: ScopesParams): string => {
  const granted = choicesOf({ scopes }).flatMap(({ fact, isAllowed }) => (isAllowed ? [fact] : []));
  return `It reads ${joinWords({ words: ['public channels', ...granted] })}.`;
};

export const slackProofOf = ({ found, need }: Params): SlackProof => {
  const { connection, scopes } = found;
  const canRead = scopes === null || scopes.includes('channels:history');
  const canWrite = scopes === null || scopes.includes('chat:write');
  return {
    who: connection.userName,
    name: connection.userName,
    where: connection.teamName,
    accountKey: `${connection.teamId}:${connection.userId}`,
    facts:
      scopes === null
        ? [{ isAllowed: false, text: "Slack doesn't say what this key can do" }]
        : proofFactsOf({ scopes }),
    items: [],
    endsAt: null,
    isEnough: canRead && (need === 'read' || canWrite),
    canRead,
    found,
    reads: readsOf({ scopes: scopes ?? [] }),
  };
};
