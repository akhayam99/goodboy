import type { SessionId, WorkspaceId } from '@goodboy/types';
import type { TerminalSelection, TerminalTab, TerminalTabId } from '../../../shared/types/terminal';

export type TerminalFinish = {
  readonly terminalId: TerminalTabId;
  readonly title: string;
  readonly command: string | null;
  readonly durationMs: number;
};

export type TerminalRunPhase = 'waiting' | 'opened' | 'quiet' | 'failed' | 'done';

export type TerminalRun = {
  readonly scriptName: string;
  readonly projectName: string;
  readonly sessionId: SessionId;
  readonly startedAt: number;
  readonly phase: TerminalRunPhase;
  readonly url: string | null;
  readonly exitCode: number | null;
  readonly tail: ReadonlyArray<string>;
};

export const SETTING_TERMINAL_NAMES = 'terminal.names';

export type TerminalState = {
  readonly terminalSessions: Readonly<Record<SessionId, 'open' | 'closed'>>;
  readonly terminalTabs: Readonly<Record<string, readonly TerminalTab[]>>;
  readonly activeTerminalTab: Readonly<Record<string, TerminalTabId | null>>;
  readonly terminalWorktreeActive: Readonly<Record<string, TerminalTabId>>;
  readonly terminalSelection: TerminalSelection | null;
  readonly terminalNames: Readonly<Record<string, string>>;
  readonly terminalOrdinals: Readonly<Record<string, number>>;
  readonly terminalFolderOverrides: Readonly<Record<WorkspaceId, string | null>>;
  readonly terminalScopes: Readonly<Record<SessionId, string>>;
  readonly terminalFinishes: Readonly<Record<SessionId, TerminalFinish>>;
  readonly terminalRuns: Readonly<Record<string, TerminalRun>>;
};

export const terminalInitialState: TerminalState = {
  terminalSessions: {},
  terminalTabs: {},
  activeTerminalTab: {},
  terminalWorktreeActive: {},
  terminalSelection: null,
  terminalNames: {},
  terminalOrdinals: {},
  terminalFolderOverrides: {},
  terminalScopes: {},
  terminalFinishes: {},
  terminalRuns: {},
};
