import type { SlackChannel } from '../../../../../../features/integrations/slack/client';
import { SLACK_CHOICES } from '../../../../../../features/integrations/slack/connect/slackChoices';
import { slackScopesOf } from '../../../../../../features/integrations/slack/connect/slackScopesOf';

export type SlackSceneVariant =
  | 'open'
  | 'paste'
  | 'app'
  | 'refused'
  | 'admin'
  | 'channels'
  | 'many'
  | 'long'
  | 'none'
  | 'failed'
  | 'slow';

type VariantParams = {
  readonly variant: SlackSceneVariant;
};

type RefusalParams = {
  readonly kind: string;
  readonly message: string;
  readonly failureKind: string;
};

type ChannelParams = {
  readonly name: string;
  readonly index: number;
};

const NAMES = [
  'general',
  'payments-api',
  'ledger-core',
  'notify-relay',
  'design',
  'on-call',
  'releases',
  'support',
];
const LONG_NAMES = [
  'customer-northwind-settlement-export-and-reconciliation-war-room-2026-q4-follow-up',
  'proj-harborline-ledger-core-double-entry-migration-and-rollback-rehearsal',
];
const COUNTS = { many: 2_000, long: 12, none: 0 } as const;

const channelOf = ({ name, index }: ChannelParams): SlackChannel => ({
  id: `C-SCENE-${index}`,
  name,
  isMember: true,
  kind: index % 5 === 3 ? 'private' : 'public',
  topic: null,
  memberCount: 4 + ((index * 7) % 180),
});

const channelsOf = ({ variant }: VariantParams): ReadonlyArray<SlackChannel> => {
  const count =
    variant === 'many' || variant === 'long' || variant === 'none' ? COUNTS[variant] : 42;
  const first = variant === 'long' ? [...LONG_NAMES, ...NAMES] : NAMES;
  return Array.from({ length: count }, (_, index) =>
    channelOf({ name: first[index] ?? `team-${index + 1}`, index }),
  );
};

const refuse =
  ({ kind, message, failureKind }: RefusalParams) =>
  (): never => {
    throw { kind, message, failureKind };
  };

const proofOf = ({ variant }: VariantParams): unknown => {
  if (variant === 'refused') {
    return refuse({ kind: 'auth', message: 'token_revoked', failureKind: 'bad_credentials' });
  }
  if (variant === 'admin') {
    return refuse({ kind: 'api', message: 'team_access_not_granted', failureKind: 'denied' });
  }
  return {
    connection: {
      teamId: 'T1',
      teamName: 'Harborline',
      userId: 'U1',
      userName: variant === 'long' ? 'maximiliana.featherstonehaugh-cholmondeley' : 'robin',
    },
    scopes: slackScopesOf({ chosen: new Set(SLACK_CHOICES.map(({ id }) => id)) }),
  };
};

const listOf = ({ variant }: VariantParams): unknown => {
  if (variant === 'failed') {
    return refuse({ kind: 'http', message: 'offline', failureKind: 'network' });
  }
  if (variant === 'slow') {
    return () => new Promise(() => undefined);
  }
  return channelsOf({ variant });
};

export const slackSceneAnswers = ({
  variant,
}: VariantParams): Readonly<Record<string, unknown>> => ({
  slack_token_proof: proofOf({ variant }),
  slack_list_channels: listOf({ variant }),
});
