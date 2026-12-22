import { parseChildClosing } from '../closing';
import {
  buildDelegationResult,
  type DelegationResultV1,
  type ResultChangedFile,
  type ResultCheck,
  type ResultChecksRun,
  type ResultRemote,
} from '../result';

const ID = 'agent-implementer-1';

type WriterResultParams = {
  readonly paths?: ReadonlyArray<string>;
  readonly lines?: number | null;
  readonly files?: ReadonlyArray<ResultChangedFile>;
  readonly checks?: ReadonlyArray<ResultCheck>;
  readonly checksRun?: ResultChecksRun | null;
  readonly remote?: ResultRemote | null;
  readonly verdict?: 'ok' | 'not_ok' | 'blocked';
};

export const writerResultOf = ({
  paths = ['src/retry/policy.ts'],
  lines = 4,
  files,
  checks = [],
  checksRun = null,
  remote = null,
  verdict = 'ok',
}: WriterResultParams = {}): DelegationResultV1 =>
  buildDelegationResult({
    delegationId: 'delegation-1',
    attemptId: 'attempt-1',
    treeId: 'tree-1',
    generation: 1,
    childAgentId: ID,
    role: 'implementer',
    routing: { provider: 'anthropic', model: 'sonnet', effort: 'medium', reason: 'a change' },
    exit: 'ok',
    isTimedOut: false,
    turns: 1,
    durationMs: 1_000,
    closing: parseChildClosing({
      text:
        verdict === 'ok'
          ? `Done.\n<<step-done id="${ID}">>`
          : `Stuck.\n<<step-done id="${ID}" status="${verdict}">>`,
      childAgentId: ID,
    }),
    summary: null,
    summarySource: 'child',
    changedFiles: files ?? paths.map((path) => ({ path, ownership: 'attempt' as const })),
    changedLines: lines,
    checks,
    checksRun,
    remote,
    artifacts: [],
    artifactPersistence: 'not_applicable',
    isArtifactExpected: false,
    openQuestions: [],
    costUsd: 0.1,
  });
