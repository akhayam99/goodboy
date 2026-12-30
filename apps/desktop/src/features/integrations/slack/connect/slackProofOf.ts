import { joinWords } from '../../../../shared/utils/joinWords';
import type { ConnectNeed } from '../../../connect/connectNeed';
import type { ConnectFact, ConnectProof } from '../../../connect/connectProof';
import type { SlackAct } from '../slackRefusalTypes';
import type { SlackTokenProof } from '../slackTokenProof';
import { SLACK_CHOICES } from './slackChoices';

export type SlackProof = ConnectProof & {
  readonly found: SlackTokenProof;
  readonly reads: string;
};

type Params = {
  readonly found: SlackTokenProof;
  readonly need: ConnectNeed;
  readonly act?: SlackAct;
};

type ScopesParams = {
  readonly scopes: ReadonlyArray<string>;
};

const choicesOf = ({ scopes }: ScopesParams) =>
  SLACK_CHOICES.map(({ fact, scopes: asked }) => ({
    fact,
    isAllowed: asked.every((scope) => scopes.includes(scope)),
  }));

const canReplyWith = ({ scopes }: ScopesParams): boolean =>
  scopes.includes('chat:write') || scopes.includes('chat:write:user');

const canReactWith = ({ scopes }: ScopesParams): boolean => scopes.includes('reactions:write');

const writeFactsOf = ({ scopes }: ScopesParams): ReadonlyArray<ConnectFact> => {
  if (!canReplyWith({ scopes })) {
    return [{ isAllowed: false, text: "Can't reply yet" }];
  }
  return canReactWith({ scopes })
    ? [{ isAllowed: true, text: 'Can reply and react as you' }]
    : [
        { isAllowed: true, text: 'Can reply as you' },
        { isAllowed: false, text: "Can't add reactions" },
      ];
};

const proofFactsOf = ({ scopes }: ScopesParams): ReadonlyArray<ConnectFact> => [
  { isAllowed: scopes.includes('channels:history'), text: 'Can read the channels you joined' },
  ...choicesOf({ scopes }).map(({ fact, isAllowed }) => ({
    isAllowed,
    text: `${isAllowed ? 'Can' : "Can't"} read ${fact}`,
  })),
  ...writeFactsOf({ scopes }),
];

const readsOf = ({ scopes }: ScopesParams): string => {
  const granted = choicesOf({ scopes }).flatMap(({ fact, isAllowed }) => (isAllowed ? [fact] : []));
  return `It reads ${joinWords({ words: ['public channels', ...granted] })}.`;
};

export const slackProofOf = ({ found, need, act = 'reply' }: Params): SlackProof => {
  const { connection, scopes } = found;
  const canRead = scopes === null || scopes.includes('channels:history');
  const canActWith = act === 'react' ? canReactWith : canReplyWith;
  const canWrite = scopes === null || canActWith({ scopes });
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
