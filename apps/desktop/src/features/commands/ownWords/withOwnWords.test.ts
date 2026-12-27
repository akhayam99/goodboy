vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).dbLibModuleMock(),
);

import { beforeAll, describe, expect, it, vi } from 'vitest';
import { importStore, STORE_IMPORT_TIMEOUT_MS } from '../../../store/storyHarness';
import type { PlanInputStep } from '../plan';
import type { AnyVoiceCommand } from '../voiceCommand';
import { withOwnWords } from './withOwnWords';

let commands: ReadonlyArray<AnyVoiceCommand>;

beforeAll(async () => {
  await importStore();
  commands = (await import('../map/commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

type StepParams = {
  readonly said: string;
  readonly step: PlanInputStep;
};

const argsOf = ({ said, step }: StepParams) => withOwnWords({ steps: [step], commands, said })[0];

describe('withOwnWords', () => {
  it('puts what the assistant adds after the words, with its name', () => {
    const step = argsOf({
      said: 'tell the Lead to use the code review skill',
      step: {
        commandId: 'lead.send',
        args: {
          session: { spoken: 'this' },
          text: 'use the code review skill',
          note: 'The pull request is the one for the webhook retry.',
        },
      },
    });

    expect(step?.args).toEqual({
      session: { spoken: 'this' },
      text: 'use the code review skill\n\n(Added by Fido: The pull request is the one for the webhook retry.)',
    });
  });

  it('keeps what a bare them stands for beside the words', () => {
    const step = argsOf({
      said: 'check why the checks fail and tell the Lead to fix them',
      step: {
        commandId: 'lead.send',
        args: { text: 'Lint and unit are red on the export totals' },
      },
    });

    expect(step?.args.text).toBe(
      'check why the checks fail and tell the Lead to fix them\n\n(Added by Fido: Lint and unit are red on the export totals)',
    );
  });

  it('says so when the assistant was asked to write the message', () => {
    const step = argsOf({
      said: 'scrivi tu un messaggio al Lead che spiega il problema dei webhook',
      step: {
        commandId: 'lead.send',
        args: { text: 'Webhooks retry twice, so credits are doubled.' },
      },
    });

    expect(step?.args.text).toBe(
      '(Written by Fido)\n\nWebhooks retry twice, so credits are doubled.',
    );
  });

  it('starts a session with the words said and still asks when the model had others', () => {
    const step = argsOf({
      said: 'sistema il doppio accredito dei webhook',
      step: { commandId: 'session.start', args: { goal: 'Fix duplicated credits' } },
    });

    expect(step).toEqual({
      commandId: 'session.start',
      args: { goal: 'sistema il doppio accredito dei webhook' },
      isReworded: true,
    });
  });

  it('says the words are of Fido when the person only said yes to an offer', () => {
    const step = argsOf({
      said: 'yes please',
      step: {
        commandId: 'lead.send',
        args: { text: 'Fix the rounding of the settlement export' },
      },
    });

    expect(step?.args.text).toBe('(Written by Fido)\n\nFix the rounding of the settlement export');
  });

  it.each([
    { said: 'start a session to fix the retries', goal: 'fix the retries', isAsked: undefined },
    {
      said: 'start a session to fix the retries and tell me if it holds',
      goal: 'fix the retries',
      isAsked: undefined,
    },
    { said: 'yes please', goal: 'fix the retries', isAsked: true },
  ])(
    'asks before a start only when the words are not all said: $said',
    ({ said, goal, isAsked }) => {
      const step = argsOf({ said, step: { commandId: 'session.start', args: { goal } } });

      expect(step?.isReworded).toBe(isAsked);
    },
  );

  it('asks before a start whose phrase lost more than its opening', () => {
    const said = 'start a session to fix the retries and then show me the board';
    const [step] = withOwnWords({
      steps: [
        { commandId: 'session.start', args: { goal: 'fix the retries' } },
        { commandId: 'board.open', args: {} },
      ],
      commands,
      said,
    });

    expect(step).toEqual({
      commandId: 'session.start',
      args: { goal: 'fix the retries' },
      isReworded: true,
    });
  });

  it('leaves a command with no message as it is', () => {
    const step: PlanInputStep = { commandId: 'session.rename', args: { title: 'Webhooks' } };

    expect(argsOf({ said: 'rinominala in Webhook', step })).toBe(step);
  });
});
