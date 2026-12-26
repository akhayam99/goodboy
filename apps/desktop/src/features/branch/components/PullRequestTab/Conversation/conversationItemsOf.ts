import { isBotLogin, type PullRequestComment } from '@goodboy/core/review-source';
import type { ActivityItem } from '../../../../../shared/components/PullRequestActivity/activityItem';
import { botKeyOf } from '../botKeyOf';

type BotItem = Extract<ActivityItem, { readonly kind: 'bot' }>;

export type ConversationItem =
  | {
      readonly kind: 'events';
      readonly key: string;
      readonly at: string;
      readonly events: ReadonlyArray<ActivityItem>;
    }
  | {
      readonly kind: 'comment';
      readonly key: string;
      readonly at: string;
      readonly comment: PullRequestComment;
      readonly isSent: boolean;
    };

type Params = {
  readonly activity: ReadonlyArray<ActivityItem>;
  readonly comments: ReadonlyArray<PullRequestComment>;
  readonly sentIds: ReadonlySet<string>;
};

type CommentParams = {
  readonly comment: PullRequestComment;
};

const isFromBot = ({ comment }: CommentParams): boolean =>
  isBotLogin({ login: comment.author.login });

type BotsParams = Pick<Params, 'activity' | 'comments'>;

const withBotComments = ({ activity, comments }: BotsParams): ReadonlyArray<ActivityItem> => {
  const byBot = new Map<string, Array<PullRequestComment>>();
  for (const comment of comments) {
    const key = botKeyOf({ login: comment.author.login });
    byBot.set(key, [...(byBot.get(key) ?? []), comment]);
  }
  const joined = activity.map((item): ActivityItem => {
    const key = item.kind === 'bot' ? botKeyOf({ login: item.who }) : null;
    const said = key === null ? undefined : byBot.get(key);
    if (item.kind !== 'bot' || key === null || said === undefined) {
      return item;
    }
    byBot.delete(key);
    const notes = [...item.notes, ...said.map((comment) => comment.body)];
    return { ...item, notes, count: Math.max(item.count, notes.length) };
  });
  const own = [...byBot].flatMap(([key, said]): ReadonlyArray<BotItem> => {
    const last = said.at(-1);
    return last === undefined
      ? []
      : [
          {
            kind: 'bot',
            key: `bot:${key}`,
            at: last.createdAt,
            who: last.author.login,
            avatarUrl: last.author.avatarUrl,
            word: '',
            tone: 'neutral',
            count: said.length,
            notes: said.map((comment) => comment.body),
          },
        ];
  });
  return [...joined, ...own];
};

type EventParams = {
  readonly item: ConversationItem;
};

const isFolding = ({ item }: EventParams): boolean =>
  item.kind === 'events' &&
  item.events.every((event) => event.kind === 'push' || event.kind === 'checks');

type FoldParams = {
  readonly items: ReadonlyArray<ConversationItem>;
};

const foldEvents = ({ items }: FoldParams): ReadonlyArray<ConversationItem> =>
  items.reduce<ReadonlyArray<ConversationItem>>((folded, item) => {
    const last = folded.at(-1);
    if (
      last === undefined ||
      last.kind !== 'events' ||
      item.kind !== 'events' ||
      !isFolding({ item: last }) ||
      !isFolding({ item })
    ) {
      return [...folded, item];
    }
    return [
      ...folded.slice(0, -1),
      { ...last, at: item.at, events: [...last.events, ...item.events] },
    ];
  }, []);

export const conversationItemsOf = ({
  activity,
  comments,
  sentIds,
}: Params): ReadonlyArray<ConversationItem> => {
  const bots = comments.filter((comment) => isFromBot({ comment }));
  const people = comments.filter((comment) => !isFromBot({ comment }));
  const items: ReadonlyArray<ConversationItem> = [
    ...withBotComments({ activity, comments: bots }).map((event): ConversationItem => ({
      kind: 'events',
      key: event.key,
      at: event.at,
      events: [event],
    })),
    ...people.map((comment): ConversationItem => ({
      kind: 'comment',
      key: `comment:${comment.id}`,
      at: comment.createdAt,
      comment,
      isSent: sentIds.has(comment.id),
    })),
  ];
  const sorted = items
    .map((item, index) => ({ item, index, time: Date.parse(item.at) }))
    .sort((left, right) =>
      left.time === right.time ? left.index - right.index : left.time - right.time,
    )
    .map(({ item }) => item);
  return foldEvents({ items: sorted });
};
