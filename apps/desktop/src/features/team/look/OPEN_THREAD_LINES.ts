export const OPEN_THREAD_LINES = {
  source: 'slack threads',
  noWorkspace: 'Open a workspace first.',
  notConnected: "Slack isn't connected in this workspace. It is connected in Accounts.",
  notRead: "Slack isn't read yet. Ask again in a minute.",
  noAnswer: "Slack doesn't answer now, so nothing was read. Ask again in a minute.",
  keyRefused: 'Slack refused the key, so nothing was read. A new key goes in Accounts.',
  keyUnread:
    "The Slack key couldn't be read on this computer, so nothing was read. Ask again in a minute.",
  stale: 'The last read of Slack failed: say that newer messages can be missing.',
  changed: 'Slack was connected again while it was read. Ask again.',
  noHandle: 'Name a thread with a handle of look.threads.',
  elsewhere: 'That thread is in another workspace.',
  deleted: "That thread isn't in Slack anymore, or they can't see it now.",
  closed:
    'Fido reads only public channels they follow. Tell them to ask about this one in the thread itself.',
  leftOut: "Private channels, direct messages and channels they don't follow aren't read.",
  noGroups: "This key doesn't read their groups, so a mention of a group can be missing.",
  noneHolds: 'None of these holds the words of the query: say it if they asked about someone.',
  noChannel: 'They follow no public channel with that name.',
  noWord: 'There is no word to look for in that. Ask which word.',
  nothingWaits: 'No thread waits for them in the public channels they follow.',
  notFound:
    "I didn't find that in the public channels they follow, in the days read so far. It can still be in Slack: never say that it was not said.",
} as const;
