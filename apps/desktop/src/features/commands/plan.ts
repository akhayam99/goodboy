import type { SessionId, VoiceHistorySource, WorkspaceId } from '@goodboy/types';
import type { TerminalTabId } from '../../shared/types/terminal';
import type { CommandId } from './commandId';
import type { RawArgs } from './rawArgs';
import type { ResolvedArgs, ResolvedValue } from './resolvedArgs';
import type { StepOutcome } from './stepOutcome';

export type StepStatus = 'waiting' | 'needs' | 'running' | 'done' | 'failed' | 'skipped' | 'undone';

export type PlanStatus = 'running' | 'needs' | 'done' | 'failed' | 'cancelled';

export type Candidate = {
  readonly label: string;
  readonly detail: string | null;
  readonly value: ResolvedValue;
};

export type StepGrant = {
  readonly text: string;
  readonly args: ResolvedArgs;
  readonly seen: ResolvedArgs | null;
};

export type CoveredStep = StepGrant & {
  readonly index: number;
};

export type PendingConfirm = {
  readonly kind: 'confirm';
  readonly text: string;
  readonly verb: string;
  readonly reason?: 'outsideText';
  readonly covers?: ReadonlyArray<CoveredStep>;
};

export type PendingClarify = {
  readonly kind: 'clarify';
  readonly question: string;
  readonly argName: string;
  readonly candidates: ReadonlyArray<Candidate>;
  readonly more?: number;
};

export type PendingStep = PendingConfirm | PendingClarify;

export type ScreenContext = {
  readonly sessionId: SessionId | null;
  readonly terminalTabId?: TerminalTabId | null;
  readonly workspaceId?: WorkspaceId | null;
  readonly askKey?: string | null;
};

export type StepCondition = {
  readonly index: number;
  readonly outcome: 'ok' | 'failed';
};

export type PlanInputStep = {
  readonly commandId: CommandId;
  readonly args: RawArgs;
  readonly onlyIf?: StepCondition;
  readonly resolved?: ResolvedArgs;
  readonly isReworded?: boolean;
};

export type StepInverse = {
  readonly commandId: CommandId;
  readonly args: ResolvedArgs;
};

export type PlanStep = {
  readonly index: number;
  readonly commandId: CommandId;
  readonly raw: RawArgs;
  readonly status: StepStatus;
  readonly describe: string | null;
  readonly quoted?: string | null;
  readonly resolved: ResolvedArgs | null;
  readonly picked: ResolvedArgs;
  readonly pending: PendingStep | null;
  readonly isConfirmed: boolean;
  readonly grant?: StepGrant | null;
  readonly askedText?: string;
  readonly askedQuestion?: string;
  readonly askedIn?: string | null;
  readonly askedAt?: number;
  readonly outcome: StepOutcome | null;
  readonly reason: string | null;
  readonly undoId: string | null;
  readonly inverse: StepInverse | null;
  readonly seen: ResolvedArgs | null;
  readonly onlyIf?: StepCondition;
  readonly isReworded?: boolean;
  readonly restoredText?: string;
  readonly keptNoun?: string;
  readonly fromEarlier?: ReadonlyArray<string>;
};

export type Plan = {
  readonly id: string;
  readonly utterance: string;
  readonly language: string | null;
  readonly source: VoiceHistorySource;
  readonly status: PlanStatus;
  readonly screen: ScreenContext;
  readonly steps: ReadonlyArray<PlanStep>;
};
