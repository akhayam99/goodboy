import { toolClassOf, type ToolClass } from '@goodboy/core/permissions';

type Request = Readonly<{
  toolName: string;
  call: string | null;
}>;

type Params = {
  readonly requests: ReadonlyArray<Request>;
};

export type UnansweredWords = Readonly<{
  asked: string;
  call: string;
  outcome: string;
}>;

const VERB = {
  shell: { asked: 'Asked to run', done: 'run' },
  edit: { asked: 'Asked to change', done: 'changed' },
  read: { asked: 'Asked to read', done: 'read' },
  other: { asked: 'Asked to use', done: 'used' },
} as const satisfies Record<ToolClass, Readonly<{ asked: string; done: string }>>;

export const unansweredRequestOf = ({ requests }: Params): UnansweredWords | null => {
  const first = requests[0];
  if (first === undefined) {
    return null;
  }
  const kind = toolClassOf({ toolName: first.toolName });
  const more = requests.length - 1;
  const isOneKind = requests.every(({ toolName }) => toolClassOf({ toolName }) === kind);
  const what = more === 0 ? 'it was' : 'they were';
  return {
    asked: VERB[kind].asked,
    call: first.call ?? first.toolName,
    outcome: `${more === 0 ? '' : ` and ${more} more`}. Nobody answered, so ${what} not ${
      isOneKind ? VERB[kind].done : 'done'
    }.`,
  };
};
