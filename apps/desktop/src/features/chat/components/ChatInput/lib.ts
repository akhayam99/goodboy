import { PROVIDER_IDS } from '@goodboy/types';
import type { AgentId, TurnProviderOverride } from '@goodboy/types';
import type { StoredAttachment } from '../../../attachments/pendingAttachment';
import { PREFIXES, type QuickActionGroup } from '../../../quick-actions/grammar';

export const RUNNING_KINDS = new Set(['starting', 'running']);

const CHAT_GROUP_ORDER: ReadonlyArray<QuickActionGroup> = ['script', 'workflow', 'agent'];

export const CHAT_PREFIXES = CHAT_GROUP_ORDER.flatMap((group) =>
  PREFIXES.filter((prefix) => prefix.group === group),
);

const escapeForClass = (symbol: string): string => symbol.replace(/[\\\]^-]/g, '\\$&');

export const CHAT_PREFIX_RE = new RegExp(
  `^\\s*[${CHAT_PREFIXES.map((prefix) => escapeForClass(prefix.symbol)).join('')}][^\\s]*$`,
);

type ComposerPlaceholderParams = {
  readonly firstMessagePrompt: string | null;
  readonly agentNoun: string | null;
};

export const composerPlaceholder = ({
  firstMessagePrompt,
  agentNoun,
}: ComposerPlaceholderParams): string => {
  if (firstMessagePrompt !== null) {
    return firstMessagePrompt;
  }
  if (agentNoun !== null) {
    return `Message ${agentNoun}`;
  }
  return 'Message the agent';
};

export const VALID_PROVIDERS = PROVIDER_IDS;

export type QueuedTurn = {
  readonly id: string;
  readonly agentId: AgentId;
  readonly content: string;
  readonly attachments: ReadonlyArray<StoredAttachment>;
  readonly override: TurnProviderOverride | undefined;
};
