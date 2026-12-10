import { brandId, type IsoDateTime, type ProviderRunId, type TurnEvent } from '@goodboy/types';
import { sceneClock } from '../../../sceneClock';
import { agentsTraceSceneOf } from './agentsTraceSeed';
import type { AgentsCardScene } from './agentsCardSeed';

const clock = sceneClock({ anchor: '2026-10-13T12:21:00.000Z' });

type TimeParams = {
  readonly time: string;
};

type ToolParams = {
  readonly id: string;
  readonly name: string;
  readonly path: string;
  readonly time: string;
};

const at = ({ time }: TimeParams): IsoDateTime => clock.iso({ at: `2026-10-13T${time}.000Z` });
const run = brandId<ProviderRunId>({ value: 'mock-agents-lead-run' });

const toolOf = ({ id, name, path, time }: ToolParams): ReadonlyArray<TurnEvent> => [
  {
    kind: 'tool_call_start',
    runId: run,
    toolUseId: id,
    toolName: name,
    input: { file_path: path },
    at: at({ time }),
  },
  {
    kind: 'tool_call_end',
    runId: run,
    toolUseId: id,
    output: 'ok',
    isError: false,
    at: at({ time }),
  },
];

export const agentsLeadSceneOf = (): AgentsCardScene => {
  const scene = agentsTraceSceneOf({ count: 3, phase: 'lead' });
  const delegations = scene.view.delegations.map((delegation, index) =>
    index === 1
      ? {
          ...delegation,
          request: {
            ...delegation.request,
            continueWith: { from: 'auto', text: 'Make the notify-relay retry idempotent' },
          },
        }
      : delegation,
  );
  const events: ReadonlyArray<TurnEvent> = [
    {
      kind: 'user_text',
      runId: run,
      text: 'Round the ledger totals once and make the notify-relay retry idempotent.',
      at: at({ time: '12:04:00' }),
    },
    {
      kind: 'assistant_text',
      runId: run,
      delta:
        'I am splitting this in three. The Scout maps the rounding first, so the Implementer changes it in one place only.',
      at: at({ time: '12:04:10' }),
    },
    ...toolOf({
      id: 't1',
      name: 'Read',
      path: 'packages/ledger-core/src/totals.ts',
      time: '12:19:00',
    }),
    ...toolOf({ id: 't2', name: 'Grep', path: 'packages/notify-relay/src', time: '12:19:01' }),
    {
      kind: 'lead_edit',
      runId: run,
      state: 'applied',
      sha: 'a1f3c9e',
      parentSha: 'b2e4d8f',
      mountId: 'mount-notify-relay',
      worktreePath: '/work/harborline/notify-relay',
      branch: 'ak/harborline-notify-relay-webhook-retry-keys-and-ledger-core-rounding-docs',
      summary: 'fix: retry once',
      files: [{ path: 'packages/notify-relay/src/retry.ts', added: 12, removed: 4 }],
      at: at({ time: '12:19:10' }),
    },
    {
      kind: 'assistant_text',
      runId: run,
      delta: 'The retry is idempotent now. The Implementer is finishing the rounding.',
      at: at({ time: '12:19:20' }),
    },
  ];
  return {
    ...scene,
    view: { ...scene.view, delegations },
    facts: { ...scene.facts, events },
  };
};
