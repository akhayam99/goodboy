import {
  autoRoleArtifactOf,
  buildDelegationResult,
  parseAutoDelegationRole,
  type AutoDelegationRole,
  type ChecksVerdict,
  type ChildClosing,
  type DelegationResultV1,
  type ProcessExit,
  type ResultPublish,
  type ResultArtifact,
  type ResultChangedFile,
  type ResultChangedTotals,
  type ResultQuestion,
  type ResultRemote,
  type ResultSetAside,
} from '@goodboy/core/auto';
import type { AutoAttempt, AutoDelegation } from '@goodboy/db';

export type AttemptEnvelopeParams = Readonly<{
  delegation: AutoDelegation;
  attempt: Pick<AutoAttempt, 'id'>;
  generation: number;
  exit: ProcessExit;
  isTimedOut?: boolean;
  closing: ChildClosing | null;
  changedFiles?: ReadonlyArray<ResultChangedFile>;
  changedTotals?: ResultChangedTotals | null;
  changedLines?: number | null;
  isChangeListUnsaved?: boolean;
  remote?: ResultRemote | null;
  verification?: ChecksVerdict | null;
  publish?: ResultPublish | null;
  artifacts?: ReadonlyArray<ResultArtifact>;
  artifactPersistence?: DelegationResultV1['artifactPersistence'];
  openQuestions?: ReadonlyArray<ResultQuestion>;
  costUsd: number | null;
  turns?: number;
  durationMs?: number;
  summary?: string | null;
  deniedCalls?: ReadonlyArray<string>;
  setAside?: ResultSetAside | null;
}>;

type RoutingTextParams = {
  readonly delegation: AutoDelegation;
  readonly key: string;
};

const routingText = ({ delegation, key }: RoutingTextParams): string => {
  const value = delegation.routing[key];
  return typeof value === 'string' ? value : '';
};

type RoleParams = {
  readonly delegation: AutoDelegation;
};

export const delegationRoleOf = ({ delegation }: RoleParams): AutoDelegationRole =>
  parseAutoDelegationRole({ role: delegation.role }) ?? 'scout';

export const isArtifactRole = ({ delegation }: RoleParams): boolean =>
  autoRoleArtifactOf({ role: delegationRoleOf({ delegation }) }) !== null;

type LinesParams = {
  readonly delegation: AutoDelegation;
};

const failoverLinesOf = ({ delegation }: LinesParams): ReadonlyArray<string> => {
  const lines = delegation.routing['failovers'];
  return Array.isArray(lines)
    ? lines.filter((line): line is string => typeof line === 'string')
    : [];
};

export const attemptEnvelope = ({
  delegation,
  attempt,
  generation,
  exit,
  isTimedOut = false,
  closing,
  changedFiles = [],
  changedTotals = null,
  changedLines = null,
  isChangeListUnsaved = false,
  remote = null,
  verification = null,
  publish = null,
  artifacts = [],
  artifactPersistence,
  openQuestions = [],
  costUsd,
  turns = 1,
  durationMs = 0,
  summary = null,
  deniedCalls = [],
  setAside = null,
}: AttemptEnvelopeParams): DelegationResultV1 => {
  const role = delegationRoleOf({ delegation });
  const isExpected = isArtifactRole({ delegation });
  return buildDelegationResult({
    delegationId: delegation.id,
    attemptId: attempt.id,
    treeId: delegation.treeId,
    generation,
    childAgentId: delegation.childAgentId,
    role,
    routing: {
      provider: routingText({ delegation, key: 'provider' }),
      model: routingText({ delegation, key: 'model' }),
      effort: routingText({ delegation, key: 'effort' }),
      reason: routingText({ delegation, key: 'reason' }),
    },
    failovers: failoverLinesOf({ delegation }),
    exit,
    isTimedOut,
    turns,
    durationMs,
    closing,
    summary,
    summarySource: summary === null ? 'child' : 'summarizer',
    changedFiles,
    changedTotals,
    changedLines,
    isChangeListUnsaved,
    checks: verification?.checks ?? [],
    checksRun: verification?.run ?? null,
    publish,
    remote,
    artifacts,
    artifactPersistence: artifactPersistence ?? (isExpected ? 'failed' : 'not_applicable'),
    isArtifactExpected: isExpected,
    openQuestions,
    costUsd,
    deniedCalls,
    setAside,
  });
};
