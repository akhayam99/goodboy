import type { ToolClass } from '@goodboy/core/permissions';
import { askReader } from '../../shared/platform/askReader';
import { denialReasonOf } from './denialReasonOf';

type Request = Readonly<{
  toolName: string;
  call: string | null;
  isUnanswered: boolean;
  reason: string | null;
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
  const kind = askReader().toolClassOf({ toolName: first.toolName });
  const more = requests.length - 1;
  const isOneKind = requests.every(
    ({ toolName }) => askReader().toolClassOf({ toolName }) === kind,
  );
  const others = more === 0 ? '' : ` and ${more} more`;
  const notDone = `${more === 0 ? 'was' : 'were'} not ${isOneKind ? VERB[kind].done : 'done'}.`;
  const it = more === 0 ? 'it' : 'they';
  const whyOf = (): string => {
    if (requests.every(({ isUnanswered }) => isUnanswered)) {
      return `Nobody answered, so ${it} ${notDone}`;
    }
    return more === 0 && first.reason !== null
      ? denialReasonOf({ reason: first.reason })
      : `${more === 0 ? 'It' : 'They'} ${notDone}`;
  };
  return {
    asked: VERB[kind].asked,
    call: first.call ?? first.toolName,
    outcome: `${others}. ${whyOf()}`,
  };
};
