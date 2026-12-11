import type { ProjectId, SessionId } from '@goodboy/types';
import { scriptPinId } from '../../../../../features/scripts/scriptPinId';
import { scriptPinsKey } from '../../../../../features/scripts/scriptPinsKey';
import { discoveredScriptId } from '../../../../../features/scripts/scripts';

export const RUN_SCRIPT_GROUPS = [
  {
    source: 'package-json',
    packageName: 'payments-api',
    relDir: '',
    manager: 'pnpm',
    scripts: [
      { name: 'dev', command: 'vite', body: 'vite' },
      { name: 'test', command: 'vitest run', body: 'vitest run' },
      { name: 'build', command: 'tsc -b && vite build', body: 'tsc -b && vite build' },
      { name: 'knip', command: 'knip', body: 'knip' },
      { name: 'lint', command: 'eslint .', body: 'eslint .' },
    ],
  },
];

type Params = {
  readonly worktreePath: string;
  readonly projectId: ProjectId;
  readonly terminalId: string;
  readonly sessionId: SessionId;
  readonly startedAt: number;
  readonly port: number;
};

type NameParams = {
  readonly name: string;
  readonly worktreePath: string;
};

type PinParams = {
  readonly name: string;
};

const keyOf = ({ name, worktreePath }: NameParams): string =>
  discoveredScriptId({ worktreePath, source: 'package-json', relDir: '', name });

const pinOf = ({ name }: PinParams): string =>
  scriptPinId({ source: 'package-json', relDir: '', name, savedId: null });

export const runSeedOf = ({
  worktreePath,
  projectId,
  terminalId,
  sessionId,
  startedAt,
  port,
}: Params) => ({
  settings: {
    [scriptPinsKey({ projectId })]: JSON.stringify([
      pinOf({ name: 'dev' }),
      pinOf({ name: 'test' }),
    ]),
  },
  terminalRuns: {
    [terminalId]: {
      scriptName: 'dev',
      projectName: 'payments-api',
      sessionId,
      startedAt,
      phase: 'opened' as const,
      url: `http://localhost:${port}/`,
      exitCode: null,
      tail: [],
    },
  },
  scriptRuns: {
    [sessionId]: {
      [keyOf({ name: 'test', worktreePath })]: {
        status: 'ok' as const,
        result: { stdout: '', stderr: '', exitCode: 0 },
        runId: 'mock-run-test',
        startedAt: startedAt + 60_000,
        completedAt: startedAt + 102_000,
      },
      [keyOf({ name: 'knip', worktreePath })]: {
        status: 'error' as const,
        result: { stdout: '', stderr: '', exitCode: 1 },
        runId: 'mock-run-knip',
        startedAt: startedAt + 200_000,
        completedAt: startedAt + 210_000,
      },
    },
  },
});
