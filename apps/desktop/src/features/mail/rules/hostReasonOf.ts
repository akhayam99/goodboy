import type { HostEventKind } from './mailRuleTypes';

type Params = { readonly reason: string };

const KINDS: ReadonlyMap<string, HostEventKind> = new Map([
  ['review_requested', 'review'],
  ['assign', 'mention'],
  ['assigned', 'mention'],
  ['mention', 'mention'],
  ['mentioned', 'mention'],
  ['team_mention', 'mention'],
  ['security_alert', 'security'],
]);

export const hostReasonOf = ({ reason }: Params): HostEventKind => KINDS.get(reason) ?? 'update';
