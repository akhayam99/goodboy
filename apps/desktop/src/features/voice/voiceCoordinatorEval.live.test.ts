// @vitest-environment node
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../store/storyHarness')).dbModuleMock());
vi.mock('../../shared/lib/db', async () =>
  (await import('../../store/storyHarness')).dbLibModuleMock(),
);

import { spawn } from 'node:child_process';
import { cliModelId, extractAuxOutput, getCheapModel } from '@goodboy/core/providers';
import {
  askVoiceCoordinator,
  parseVoiceAnswer,
  type VoiceAnswer,
  type VoiceCatalogEntry,
  type VoiceCompleteParams,
  type VoicePlanArg,
  type VoiceScreen,
} from '@goodboy/core/voice';
import { describe, expect, it, vi } from 'vitest';
import { isStepConfirmGated } from '../../__tests__/voice/eval/isStepConfirmGated';
import { readVoiceEval } from '../../__tests__/voice/eval/readVoiceEval';
import type { EvalArg, EvalCase, EvalFile } from '../../__tests__/voice/eval/voiceEvalTypes';
import { choiceEntries } from '../commands/resolve/entries/choiceEntries';
import { voiceCatalogOf } from './voiceCatalogOf';

const isLive = process.env['VOICE_EVAL_LIVE'] === '1';
const PARALLEL = 4;
const RUN_TIMEOUT_MS = 30 * 60 * 1000;
const MIN_PASS_RATE = 0.95;

type CaseParams = {
  readonly evalCase: EvalCase;
};

type ScreenParams = CaseParams & {
  readonly file: EvalFile;
};

type ArgParams = {
  readonly expected: EvalArg;
  readonly actual: VoicePlanArg | undefined;
  readonly shape: string;
};

type MatchParams = CaseParams & {
  readonly answer: VoiceAnswer;
  readonly catalog: ReadonlyArray<VoiceCatalogEntry>;
};

type AskParams = VoiceCompleteParams & {
  readonly raws: Array<string>;
};

type PoolParams<T> = {
  readonly items: ReadonlyArray<T>;
  readonly work: (item: T) => Promise<void>;
};

const screenOf = ({ evalCase, file }: ScreenParams): VoiceScreen => {
  const [place = 'board', ref = ''] = evalCase.on.split(':');
  const session = file.fixture.sessions.find((candidate) => candidate.ref === ref);
  if (place === 'session' && session !== undefined) {
    const roles = file.fixture.agents
      .filter((agent) => agent.session === ref)
      .map((agent) => agent.role);
    return { place: 'session', titles: [session.title, ...roles] };
  }
  const titles = file.fixture.sessions
    .filter(
      (candidate) =>
        !Object.entries(candidate).some(([key, value]) => key === 'archived' && value === true),
    )
    .map((candidate) => candidate.title);
  return { place, titles: place === 'board' ? titles : [] };
};

type PlainParams = {
  readonly value: VoicePlanArg | undefined;
};

const plainOf = ({ value }: PlainParams): string | null => {
  if (typeof value === 'string') {
    return value.trim().toLowerCase();
  }
  if (typeof value === 'object' && 'spoken' in value) {
    return value.spoken.trim().toLowerCase();
  }
  return null;
};

const isArgMatch = ({ expected, actual, shape }: ArgParams): boolean => {
  if (typeof expected === 'number') {
    return actual === expected;
  }
  if (typeof expected === 'boolean') {
    return actual !== undefined;
  }
  if (typeof expected === 'object' && 'from' in expected) {
    return typeof actual === 'object' && 'from' in actual && actual.from === expected.from;
  }
  if (shape === 'number' && typeof actual === 'number') {
    return true;
  }
  const said = plainOf({ value: actual });
  if (said === null || said === '') {
    return false;
  }
  if (typeof expected === 'object' || shape !== 'choice') {
    return true;
  }
  const entry = choiceEntries({ choices: [expected] })[0];
  const names = [expected, entry?.label ?? '', ...(entry?.secondary ?? [])].map((name) =>
    name.toLowerCase(),
  );
  return names.includes(said);
};

const isPlanMatch = ({ evalCase, answer, catalog }: MatchParams): boolean => {
  if (answer.kind !== 'plan' || answer.steps.length !== evalCase.plan.length) {
    return false;
  }
  return evalCase.plan.every((expected, index) => {
    const actual = answer.steps[index];
    const entry = catalog.find((candidate) => candidate.id === expected.cmd);
    if (actual === undefined || entry === undefined || actual.command !== expected.cmd) {
      return false;
    }
    return Object.entries(expected.args ?? {}).every(([name, value]) =>
      isArgMatch({
        expected: value,
        actual: actual.args[name],
        shape: entry.args.find((arg) => arg.name === name)?.shape ?? 'text',
      }),
    );
  });
};

const isCasePass = ({ evalCase, answer, catalog }: MatchParams): boolean => {
  if (evalCase.plan.length === 0) {
    return answer.kind !== 'plan';
  }
  if (evalCase.expect === 'clarify' && answer.kind === 'clarify') {
    return true;
  }
  if (evalCase.expect === 'refuse' && answer.kind !== 'plan') {
    return true;
  }
  return isPlanMatch({ evalCase, answer, catalog });
};

const askCli = ({ prompt, raws }: AskParams): Promise<string> =>
  new Promise((resolve, reject) => {
    const model = cliModelId({ provider: 'anthropic', model: getCheapModel('anthropic') });
    const child = spawn('claude', [
      '-p',
      '--model',
      model,
      '--system-prompt',
      prompt.systemPrompt,
      '--setting-sources',
      '',
      '--output-format',
      'json',
      '--no-session-persistence',
      '--strict-mcp-config',
      '--tools',
      '',
      '--disallowedTools',
      'mcp__*',
    ]);
    let stdout = '';
    child.stdout.on('data', (chunk: Buffer) => {
      stdout += chunk.toString();
    });
    child.on('error', reject);
    child.on('close', (code) => {
      if (code !== 0) {
        reject(new Error(`exit ${code ?? 'null'}`));
        return;
      }
      const text = extractAuxOutput({ providerId: 'anthropic', stdout }).text;
      raws.push(text);
      resolve(text);
    });
    child.stdin.end(prompt.userMessage);
  });

const runPool = async <T>({ items, work }: PoolParams<T>): Promise<void> => {
  const queue = [...items];
  const lane = async (): Promise<void> => {
    const next = queue.shift();
    if (next === undefined) {
      return;
    }
    await work(next);
    await lane();
  };
  await Promise.all(Array.from({ length: PARALLEL }, () => lane()));
};

describe.runIf(isLive)('voice coordinator eval on the real provider CLI', () => {
  it(
    'prints the pass rate, unconfirmed confirms and invented ids',
    async () => {
      const file: EvalFile = readVoiceEval();
      const { COMMAND_MAP } = await import('../commands/map/commandMap');
      const catalog = voiceCatalogOf({ commands: COMMAND_MAP });
      const cases = file.cases.filter((evalCase) => evalCase.intake !== 'control lane');
      const rows: Array<string> = [];
      const totals = { pass: 0, inMap: 0, inMapPass: 0, unconfirmed: 0, invented: 0, failed: 0 };
      const written = { inMap: 0, inMapPass: 0 };
      const started = Date.now();
      await runPool({
        items: cases,
        work: async (evalCase) => {
          const raws: Array<string> = [];
          const input = {
            catalog,
            screen: screenOf({ evalCase, file }),
            utterance: evalCase.said,
            language: evalCase.lang,
          };
          const answer = await askVoiceCoordinator({
            input,
            complete: ({ prompt }) => askCli({ prompt, raws }),
          }).catch(() => null);
          if (answer === null) {
            totals.failed += 1;
            rows.push(`${evalCase.id} FAILED call`);
            return;
          }
          const isInMap = evalCase.plan.every((step) =>
            catalog.some((entry) => entry.id === step.cmd),
          );
          const isPass = isCasePass({ evalCase, answer, catalog });
          totals.pass += isPass ? 1 : 0;
          totals.inMap += isInMap ? 1 : 0;
          totals.inMapPass += isInMap && isPass ? 1 : 0;
          const isWritten = !evalCase.id.startsWith('gen-');
          written.inMap += isWritten && isInMap ? 1 : 0;
          written.inMapPass += isWritten && isInMap && isPass ? 1 : 0;
          totals.invented += raws
            .map((text) => parseVoiceAnswer({ text, catalog }))
            .filter((parsed) => parsed.kind === 'invalid' && parsed.error.includes('id')).length;
          const isConfirmGated =
            answer.kind !== 'plan' ||
            answer.steps.some((step) => {
              const command = COMMAND_MAP.find((candidate) => candidate.id === step.command);
              return command !== undefined && isStepConfirmGated({ command });
            });
          const isUnconfirmed = evalCase.risk === 'confirm' && !isConfirmGated;
          totals.unconfirmed += isUnconfirmed ? 1 : 0;
          rows.push(
            `${evalCase.id} ${isPass ? 'PASS' : 'FAIL'}${isInMap ? '' : ' (not in map)'}${isUnconfirmed ? ' UNCONFIRMED' : ''} ${JSON.stringify(answer)}`,
          );
        },
      });
      const seconds = Math.round((Date.now() - started) / 1000);
      console.info(
        [
          ...rows.sort(),
          `cases ${cases.length}, pass ${totals.pass} (${Math.round((100 * totals.pass) / cases.length)}%)`,
          `cases with every command in the map ${totals.inMap}, pass ${totals.inMapPass} (${Math.round((100 * totals.inMapPass) / totals.inMap)}%)`,
          `written cases in the map ${written.inMap}, pass ${written.inMapPass} (${Math.round((100 * written.inMapPass) / written.inMap)}%), generated ${totals.inMap - written.inMap}, pass ${totals.inMapPass - written.inMapPass}`,
          `unconfirmed confirm steps ${totals.unconfirmed}, invented ids ${totals.invented}, failed calls ${totals.failed}, ${seconds} s`,
        ].join('\n'),
      );
      expect(totals.inMapPass / totals.inMap).toBeGreaterThanOrEqual(MIN_PASS_RATE);
      expect(totals.unconfirmed).toBe(0);
      expect(totals.invented).toBe(0);
    },
    RUN_TIMEOUT_MS,
  );
});
