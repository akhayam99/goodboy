export type SlackChoice = 'private' | 'direct' | 'groups';

type SlackChoiceFacts = {
  readonly id: SlackChoice;
  readonly title: string;
  readonly help: string;
  readonly fact: string;
  readonly scopes: ReadonlyArray<string>;
};

export const SLACK_CHOICES = [
  {
    id: 'private',
    title: 'Private channels',
    help: 'Only those you joined',
    fact: 'private channels',
    scopes: ['groups:read', 'groups:history'],
  },
  {
    id: 'direct',
    title: 'Direct messages',
    help: 'Yours, with one person or a few',
    fact: 'direct messages',
    scopes: ['im:read', 'im:history', 'mpim:read', 'mpim:history'],
  },
  {
    id: 'groups',
    title: 'Your groups',
    help: 'To know when @payments means you',
    fact: 'your groups',
    scopes: ['usergroups:read'],
  },
] as const satisfies ReadonlyArray<SlackChoiceFacts>;
