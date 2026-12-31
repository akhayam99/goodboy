import type { LookContext, LookNeed, LookOffer, LookSource } from './threadLookTypes';

type Params = {
  readonly need: LookNeed;
  readonly offer: LookOffer;
  readonly context: Pick<LookContext, 'channelId' | 'labels'>;
};

type NameParams = Omit<Params, 'context'> & Pick<LookContext, 'channelId' | 'labels'>;

type SourceName = Pick<LookSource, 'key' | 'label'>;

const sourceNameOf = ({ need, offer, channelId, labels }: NameParams): SourceName => {
  switch (need.from) {
    case 'channel':
      return { key: `channel:${channelId}`, label: `#${offer.channelName ?? ''}` };
    case 'threads':
      return { key: 'threads', label: 'other threads' };
    case 'thread':
      return { key: `thread:${need.id}`, label: labels.get(need.id) ?? 'the linked thread' };
    case 'tasks':
      return { key: 'tasks', label: 'your tasks' };
    case 'task':
      return { key: `task:${need.id}`, label: labels.get(need.id) ?? 'a task' };
    case 'meetings':
      return { key: 'meetings', label: 'your meetings' };
    case 'report':
    case 'said':
      return { key: `meeting:${need.id}`, label: labels.get(need.id) ?? 'a meeting' };
    case 'code': {
      const [only] = offer.projects;
      const label = offer.projects.length === 1 && only !== undefined ? only : 'your code';
      return { key: `code:${label}`, label };
    }
    default: {
      const exhaustive: never = need;
      return exhaustive;
    }
  }
};

export const missedSourceOf = ({ need, offer, context }: Params): LookSource => ({
  ...sourceNameOf({ need, offer, ...context }),
  read: 'none',
  place: null,
  replaces: [],
});
