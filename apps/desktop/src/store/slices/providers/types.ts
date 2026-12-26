import type { ProviderId, ProviderLifecycleAction } from '@goodboy/types';
import type { CliUpdateResult } from '../../../features/providers/cliUpdateResult';

export type { SetFn, GetFn } from '../../slice-types';

export type ProviderLifecyclePhase =
  | 'idle'
  | 'installing'
  | 'installed'
  | 'connecting'
  | 'connected'
  | 'disconnecting'
  | 'updating'
  | 'error'
  | 'cancelled';

export const ACTIVE_LIFECYCLE_PHASES: ReadonlySet<ProviderLifecyclePhase> =
  new Set<ProviderLifecyclePhase>(['installing', 'connecting', 'disconnecting', 'updating']);

export type ProviderLifecycleState = {
  readonly phase: ProviderLifecyclePhase;
  readonly runId: string | null;
  readonly action: ProviderLifecycleAction | null;
  readonly command: string | null;
  readonly exitCode: number | null;
  readonly startedAt: number | null;
  readonly errorTail: string | null;
  readonly detectedAuthUrl: string | null;
  readonly update: CliUpdateResult | null;
};

export const IDLE_LIFECYCLE: ProviderLifecycleState = {
  phase: 'idle',
  runId: null,
  action: null,
  command: null,
  exitCode: null,
  startedAt: null,
  errorTail: null,
  detectedAuthUrl: null,
  update: null,
};

export type ProviderConnectPhase =
  | 'idle'
  | 'working'
  | 'handoff'
  | 'waiting-long'
  | 'fallback-offered'
  | 'stall'
  | 'success'
  | 'finished-unverified'
  | 'failed'
  | 'blocked'
  | 'cancelled';

export type ProviderConnectStep = 'install' | 'login';

export type ProviderConnectState = {
  readonly phase: ProviderConnectPhase;
  readonly step: ProviderConnectStep | null;
  readonly runId: string | null;
  readonly command: string | null;
  readonly authUrl: string | null;
  readonly identity: string | null;
  readonly errorTail: string | null;
  readonly startedAt: number | null;
  readonly brokenPath: string | null;
  readonly wasReady: boolean;
};

export const IDLE_CONNECT: ProviderConnectState = {
  phase: 'idle',
  step: null,
  runId: null,
  command: null,
  authUrl: null,
  identity: null,
  errorTail: null,
  startedAt: null,
  brokenPath: null,
  wasReady: false,
};

export type ProviderConnectMap = Readonly<Record<ProviderId, ProviderConnectState>>;

export const INITIAL_CONNECT_MAP: ProviderConnectMap = {
  anthropic: IDLE_CONNECT,
  cursor: IDLE_CONNECT,
  codex: IDLE_CONNECT,
  gemini: IDLE_CONNECT,
  copilot: IDLE_CONNECT,
  opencode: IDLE_CONNECT,
  openrouter: IDLE_CONNECT,
  moonshot: IDLE_CONNECT,
  custom: IDLE_CONNECT,
  acp: IDLE_CONNECT,
};

export const UNFINISHED_CONNECT_PHASES: ReadonlySet<ProviderConnectPhase> =
  new Set<ProviderConnectPhase>(['failed', 'blocked', 'cancelled', 'finished-unverified']);

export const ACTIVE_CONNECT_PHASES: ReadonlySet<ProviderConnectPhase> =
  new Set<ProviderConnectPhase>([
    'working',
    'handoff',
    'waiting-long',
    'fallback-offered',
    'stall',
  ]);

export const PROBED_CONNECT_PHASES: ReadonlySet<ProviderConnectPhase> =
  new Set<ProviderConnectPhase>([...ACTIVE_CONNECT_PHASES, 'finished-unverified']);

export type ProviderLifecycleMap = Readonly<Record<ProviderId, ProviderLifecycleState>>;

export const INITIAL_LIFECYCLE_MAP: ProviderLifecycleMap = {
  anthropic: IDLE_LIFECYCLE,
  cursor: IDLE_LIFECYCLE,
  codex: IDLE_LIFECYCLE,
  gemini: IDLE_LIFECYCLE,
  copilot: IDLE_LIFECYCLE,
  opencode: IDLE_LIFECYCLE,
  openrouter: IDLE_LIFECYCLE,
  moonshot: IDLE_LIFECYCLE,
  custom: IDLE_LIFECYCLE,
  acp: IDLE_LIFECYCLE,
};

type ConnectionOutcome = 'answered' | 'timed_out' | 'empty' | 'unsupported' | 'refused';

export type ConnectionTestResult = {
  readonly isOk: boolean;
  readonly millis: number;
  readonly outcome: ConnectionOutcome;
  readonly secs: number | null;
  readonly detail: string;
};

export type ConnectionTestState = {
  readonly isTesting: boolean;
  readonly result: ConnectionTestResult | null;
};
