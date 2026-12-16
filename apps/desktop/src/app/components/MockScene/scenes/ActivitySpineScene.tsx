import { useState } from 'react';
import { Button, ICON_SIZE } from '@goodboy/ui';
import { ActivitySpine, type ActivitySpineItem } from '@goodboy/ui/run-spine';
import { actionIntentOf } from '../../../../features/actions/actionIntentOf';
import { agentKindPalette } from '../../../../features/session/agent-kind';

type LinkParams = {
  readonly kind: string;
  readonly label: string;
};

const agentLinkOf = ({ kind, label }: LinkParams) => {
  const palette = agentKindPalette({ kind });
  const Icon = palette.icon;
  return (
    <Button variant="quiet" size="xs">
      <Icon size={ICON_SIZE.control} weight="bold" aria-hidden className={palette.fg} />
      {label}
    </Button>
  );
};

type VerbParams = {
  readonly verb: string;
  readonly label: string;
};

const verbOf = ({ verb, label }: VerbParams) => (
  <Button variant="secondary" size="sm" intent={actionIntentOf({ verb })}>
    {label}
  </Button>
);

const ITEMS: ReadonlyArray<ActivitySpineItem> = [
  { kind: 'day', id: 'today', label: 'Today, now' },
  {
    kind: 'run',
    id: 'duplicate-credit',
    state: 'needsYou',
    stateWord: 'Needs you',
    title: 'Duplicate credit fix',
    meta: 'Lead, 9 agents, 1 refused, $2.74, started 21:12',
    time: '22:10',
    isUnread: true,
    laneTone: 'lead',
    verbs: verbOf({ verb: 'open', label: 'Open run' }),
    events: [
      {
        id: 'ask',
        time: '22:10',
        tone: 'question',
        content: (
          <>
            {agentLinkOf({ kind: 'investigator', label: 'Investigator 4.2' })} asked you how many
            retries count as stuck
          </>
        ),
        action: verbOf({ verb: 'answer', label: 'Answer' }),
      },
      {
        id: 'review',
        time: '22:02',
        tone: 'bad',
        content: (
          <>
            {agentLinkOf({ kind: 'reviewer', label: 'Reviewer 4.1' })} said not ok: two retry tests
            fail
          </>
        ),
      },
      {
        id: 'change',
        time: '21:58',
        tone: 'neutral',
        content: (
          <>
            {agentLinkOf({ kind: 'implementer', label: 'Implementer 4' })} changed 3 files in
            notify-relay
          </>
        ),
        verbs: verbOf({ verb: 'open', label: 'Open changes' }),
      },
      {
        id: 'plan',
        time: '21:19',
        tone: 'ok',
        content: <>{agentLinkOf({ kind: 'planner', label: 'Planner 2' })} wrote Plan v1</>,
        verbs: verbOf({ verb: 'open', label: 'Open plan' }),
      },
    ],
  },
  {
    kind: 'run',
    id: 'fix-311',
    state: 'running',
    stateWord: 'Running',
    title: 'Fix run on #311',
    meta: '2 agents, $0.41, started 20:02',
    laneTone: 'build',
    time: '20:31',
    verbs: verbOf({ verb: 'open', label: 'Open run' }),
    events: [
      {
        id: 'lint',
        time: '20:31',
        tone: 'neutral',
        content: (
          <>{agentLinkOf({ kind: 'ci-fixer', label: 'Resolver 2' })} is fixing the lint check</>
        ),
      },
      {
        id: 'push',
        time: '20:24',
        tone: 'ok',
        content: <>{agentLinkOf({ kind: 'ci-fixer', label: 'Resolver 1' })} pushed 2 commits</>,
      },
    ],
  },
  {
    kind: 'fact',
    id: 'merged',
    time: '20:44',
    content: 'Pull request #311 merged in payments-api',
  },
  {
    kind: 'run',
    id: 'rebase',
    state: 'stopped',
    stateWord: 'Stopped',
    title: 'Rebase on main',
    meta: 'History rewriter, a conflict in ledger.ts',
    time: '20:58',
    verbs: verbOf({ verb: 'open', label: 'Open rebase' }),
    events: [],
  },
  { kind: 'day', id: 'yesterday', label: 'Yesterday' },
  {
    kind: 'run',
    id: 'scout',
    state: 'done',
    stateWord: 'Done',
    title: 'Where does applyCredit return the first result',
    meta: 'Scout, $0.03',
    laneTone: 'explore',
    time: '18:42',
    events: [
      {
        id: 'report',
        time: '18:42',
        tone: 'ok',
        content: <>{agentLinkOf({ kind: 'scout', label: 'Scout' })} wrote a report</>,
      },
    ],
  },
  {
    kind: 'fact',
    id: 'issue',
    time: '18:31',
    content: 'Issue NW-482 unlinked',
    verbs: verbOf({ verb: 'open', label: 'Open issue' }),
  },
];

export const ActivitySpineScene = () => {
  const [openIds, setOpenIds] = useState<ReadonlyArray<string>>(['duplicate-credit', 'fix-311']);
  return (
    <main className="flex min-h-screen w-full flex-col gap-default bg-background p-6 text-foreground">
      <div className="max-w-4xl">
        <ActivitySpine
          label="Activity"
          items={ITEMS}
          openIds={openIds}
          onToggle={({ id }) =>
            setOpenIds((ids) =>
              ids.includes(id) ? ids.filter((value) => value !== id) : [...ids, id],
            )
          }
        />
      </div>
    </main>
  );
};
