import { useState } from 'react';
import type { AgentKindLabel } from '@goodboy/core/first-turn-classifier';
import { Button, ICON_SIZE, cn } from '@goodboy/ui';
import {
  RunSpine,
  SPINE_STATES,
  SpineRing,
  type SpineRowData,
  type SpineState,
} from '@goodboy/ui/run-spine';
import { ProviderIcon } from '../../../../features/providers/components/ProviderIcon';
import { actionIntentOf } from '../../../../features/actions/actionIntentOf';
import { agentKindPalette } from '../../../../features/session/agent-kind';
import { agentToneOf } from '../../../../features/session/agentKindTone';

type RowSpec = {
  readonly id: string;
  readonly kind: AgentKindLabel;
  readonly state: SpineState;
  readonly word: string;
  readonly title: string;
  readonly model: string;
  readonly provider: 'anthropic' | 'codex';
  readonly time: string | null;
  readonly parentId?: string;
  readonly hasAnswer?: boolean;
};

const ANSWER_VERB = 'answer';

const SPECS: ReadonlyArray<RowSpec> = [
  {
    id: '10',
    kind: 'implementer',
    state: 'needsYou',
    word: 'Needs you',
    title: 'Add an idempotency key to the Harborline payout export',
    model: 'Sonnet 5.5',
    provider: 'anthropic',
    time: '4m',
    hasAnswer: true,
  },
  {
    id: '9',
    kind: 'reviewer',
    state: 'needsApproval',
    word: 'Needs approval',
    title: 'Review the ledger-core posting change',
    model: 'GPT-6.1 Sol',
    provider: 'codex',
    time: '1m',
  },
  {
    id: '8',
    kind: 'implementer',
    state: 'running',
    word: 'Running',
    title: 'Stop retried webhooks posting a second credit',
    model: 'Sonnet 5.5',
    provider: 'anthropic',
    time: '9m',
  },
  {
    id: '8.1',
    kind: 'tester',
    state: 'queued',
    word: 'Queued',
    title: 'Run the notify-relay suite',
    model: 'Haiku 4.5',
    provider: 'anthropic',
    time: null,
    parentId: '8',
  },
  {
    id: '8.2',
    kind: 'scout',
    state: 'running',
    word: 'Running',
    title: 'Read the payments-api retry path',
    model: 'Haiku 4.5',
    provider: 'anthropic',
    time: '2m',
    parentId: '8',
  },
  {
    id: '7',
    kind: 'planner',
    state: 'paused',
    word: 'Paused',
    title: 'Plan the Northwind refund flow',
    model: 'Sonnet 5.5',
    provider: 'anthropic',
    time: '6m',
  },
  {
    id: '6',
    kind: 'implementer',
    state: 'done',
    word: 'Done',
    title: 'Fix half-cent rounding in Acme invoices',
    model: 'GPT-6.1 Sol',
    provider: 'codex',
    time: '12m',
  },
  {
    id: '6.1',
    kind: 'reviewer',
    state: 'done',
    word: 'Done',
    title: 'Review the rounding fix',
    model: 'Sonnet 5.5',
    provider: 'anthropic',
    time: '3m',
    parentId: '6',
  },
  {
    id: '6.2',
    kind: 'tester',
    state: 'failed',
    word: 'Failed',
    title: 'Run the Acme invoice suite',
    model: 'Haiku 4.5',
    provider: 'anthropic',
    time: '1m',
    parentId: '6',
  },
  {
    id: '5',
    kind: 'scout',
    state: 'timedOut',
    word: 'Timed out',
    title: 'Map the Cascadia export callers',
    model: 'Haiku 4.5',
    provider: 'anthropic',
    time: '20m',
  },
  {
    id: '4',
    kind: 'implementer',
    state: 'refused',
    word: 'Refused',
    title: 'Delete the Cascadia ledger archive',
    model: 'Sonnet 5.5',
    provider: 'anthropic',
    time: null,
  },
  {
    id: '3',
    kind: 'scribe',
    state: 'stopped',
    word: 'Stopped',
    title: 'Write the Robin Hale hand-off note',
    model: 'Haiku 4.5',
    provider: 'anthropic',
    time: '1m',
  },
  {
    id: '2',
    kind: 'debugger',
    state: 'blocked',
    word: 'Blocked',
    title: 'Check the Northwind sandbox credentials',
    model: 'Sonnet 5.5',
    provider: 'anthropic',
    time: null,
  },
  {
    id: '1',
    kind: 'scout',
    state: 'skipped',
    word: 'Skipped',
    title: 'Read the Harborline changelog',
    model: 'Haiku 4.5',
    provider: 'anthropic',
    time: null,
  },
];

const SETTLED: ReadonlyArray<SpineState> = [
  'done',
  'failed',
  'refused',
  'stopped',
  'skipped',
  'timedOut',
];

type RowParams = {
  readonly spec: RowSpec;
};

const laneKindOf = ({ spec }: RowParams): AgentKindLabel =>
  SPECS.filter((other) => other.parentId === spec.parentId).at(-1)?.kind ?? spec.kind;

const rowOf = ({ spec }: RowParams): SpineRowData => {
  const palette = agentKindPalette({ kind: spec.kind });
  const Icon = palette.icon;
  return {
    id: spec.id,
    number: spec.id,
    lane: spec.parentId === undefined ? 0 : 1,
    parentId: spec.parentId ?? null,
    state: spec.state,
    isSettled: SETTLED.includes(spec.state),
    ...(spec.parentId === undefined
      ? {}
      : { laneTone: agentToneOf({ kind: laneKindOf({ spec }) }) }),
    stateWord: spec.word,
    title: spec.title,
    mark: <Icon size={ICON_SIZE.control} aria-hidden className={palette.fg} />,
    head: <span className="truncate text-ui text-foreground">{spec.title}</span>,
    news: (
      <span className="flex min-w-0 items-center gap-tight text-meta text-muted-foreground">
        <span>{spec.word}</span>
        <ProviderIcon provider={spec.provider} variant="glyph" />
        <span>{spec.model}</span>
        <span>{spec.time}</span>
      </span>
    ),
    action:
      spec.hasAnswer === true ? (
        <Button variant="secondary" size="sm" intent={actionIntentOf({ verb: ANSWER_VERB })}>
          Answer
        </Button>
      ) : null,
    story: (
      <p className={cn('max-w-xl text-body text-muted-foreground')}>
        {`${spec.word}. ${spec.title} ran on ${spec.model}.`}
      </p>
    ),
  };
};

const ROWS: ReadonlyArray<SpineRowData> = SPECS.map((spec) => rowOf({ spec }));

type WordParams = {
  readonly state: SpineState;
};

const wordOf = ({ state }: WordParams): string =>
  SPECS.find((spec) => spec.state === state)?.word ?? state;

export const RunSpineScene = () => {
  const [openId, setOpenId] = useState<string | null>('10');
  return (
    <main className="flex min-h-screen w-full flex-col gap-default bg-background p-6 text-foreground">
      <ul aria-label="Every ring" className="flex max-w-4xl flex-wrap gap-default">
        {SPINE_STATES.map((state) => (
          <li key={state} className="flex items-center gap-tight text-meta text-muted-foreground">
            <SpineRing state={state} label={wordOf({ state })} />
            <span>{wordOf({ state })}</span>
          </li>
        ))}
      </ul>
      <div className="max-w-4xl">
        <RunSpine
          label="Agents of this run"
          rows={ROWS}
          openId={openId}
          onOpenChange={({ id }) => setOpenId(id)}
        />
      </div>
    </main>
  );
};
