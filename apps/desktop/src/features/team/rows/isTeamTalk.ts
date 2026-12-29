import type { TeamMessage } from './teamSnapshot';

type Params = {
  readonly message: TeamMessage;
};

const HOUSEKEEPING: ReadonlySet<string> = new Set([
  'bot_add',
  'bot_remove',
  'channel_archive',
  'channel_convert_to_private',
  'channel_join',
  'channel_leave',
  'channel_name',
  'channel_posting_permissions',
  'channel_purpose',
  'channel_topic',
  'channel_unarchive',
  'group_archive',
  'group_join',
  'group_leave',
  'group_name',
  'group_purpose',
  'group_topic',
  'group_unarchive',
  'pinned_item',
  'reminder_add',
  'unpinned_item',
]);

export const isTeamTalk = ({ message }: Params): boolean =>
  message.subtype === null || !HOUSEKEEPING.has(message.subtype);
