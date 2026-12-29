import { PROVIDER_CONNECT_CAPABILITIES, isApiProvider } from '@goodboy/core/providers';
import {
  type ProviderConnectCapability,
  type ProviderId,
  type ProviderLifecycleAction,
} from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import { checkProviderAuth } from '../../../features/providers/providers';
import { PROVIDER_LABEL } from '../../../features/providers/providerLabel';
import {
  invokeProviderLifecycleCancel,
  invokeProviderLifecycleRun,
  listenLifecycleExit,
  listenLifecycleOutput,
  resolveLifecycleCommand,
  type LifecycleExitPayload,
} from '../../../features/providers/provider-lifecycle';
import { unavailableStepLine } from '../../../features/providers/unavailableStepLine';
import { requestOpenLink } from '../../../shared/lib/requestOpenLink';
import { clearStallTimer, disposeConnectRun, getConnectRun, openConnectRun } from './connectRuns';
import type { ConnectRun } from './connectRuns';
import { detectAuthUrl } from './detectAuthUrl';
import { recordProviderSignedIn } from './recordProviderSignedIn';
import { base64Bytes } from '../../../shared/utils/base64Bytes';
import { stripAnsi } from '../../../shared/utils/stripAnsi';
import {
  ACTIVE_CONNECT_PHASES,
  IDLE_CONNECT,
  PROBED_CONNECT_PHASES,
  UNFINISHED_CONNECT_PHASES,
  type GetFn,
  type ProviderConnectState,
  type ProviderConnectStep,
  type SetFn,
} from './types';

const STALL_MS = 15_000;
const HANDOFF_LONG_MS = 30_000;
const HANDOFF_FALLBACK_MS = 120_000;
const PROBE_DELAYS_MS = [3_000, 6_000, 12_000, 24_000] as const;
const PROBE_CEILING_MS = 600_000;
const POST_EXIT_PROBE_MS = 60_000;
const OUTPUT_TAIL_CAP = 4 * 1024;
const ERROR_TAIL_CAP = 500;
const PTY_COLS = 100;
const PTY_ROWS = 24;

type PatchParams = {
  readonly set: SetFn;
  readonly providerId: ProviderId;
  readonly patch: Partial<ProviderConnectState>;
};

const patchConnect = ({ set, providerId, patch }: PatchParams): void => {
  set((state) => ({
    providerConnect: {
      ...state.providerConnect,
      [providerId]: { ...state.providerConnect[providerId], ...patch },
    },
  }));
};

type LastLineParams = {
  readonly tail: string;
};

const lastMeaningfulLine = ({ tail }: LastLineParams): string | null => {
  const lines = stripAnsi({ text: tail })
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== '');
  const last = lines[lines.length - 1];
  return last === undefined ? null : last.slice(-ERROR_TAIL_CAP);
};

type FailedPatchParams = {
  readonly err: unknown;
};

const failedPatch = ({ err }: FailedPatchParams): Partial<ProviderConnectState> => {
  const kind =
    typeof err === 'object' && err !== null && 'kind' in err
      ? (err as { readonly kind: unknown }).kind
      : null;
  if (kind === 'busy') {
    return { phase: 'blocked', errorTail: null };
  }
  return { phase: 'failed', errorTail: formatError(err) };
};

type AttachParams = {
  readonly providerId: ProviderId;
  readonly action: ProviderLifecycleAction;
  readonly env: Readonly<Record<string, string>>;
  readonly run: ConnectRun;
  readonly onOutput: (chunk: string) => void;
  readonly onExit: (payload: LifecycleExitPayload) => void;
};

const attachRun = async ({
  providerId,
  action,
  env,
  run,
  onOutput,
  onExit,
}: AttachParams): Promise<string> => {
  const runId = crypto.randomUUID();
  const decoder = new TextDecoder('utf-8');
  const unlistenOutput = await listenLifecycleOutput((payload) => {
    if (payload.runId !== runId) {
      return;
    }
    onOutput(decoder.decode(base64Bytes({ data: payload.data }), { stream: true }));
  });
  let stopExit: () => void = () => undefined;
  const unlistenExit = await listenLifecycleExit((payload) => {
    if (payload.runId !== runId) {
      return;
    }
    stopExit();
    unlistenOutput();
    onExit(payload);
  });
  stopExit = unlistenExit;
  run.unlisten.push(unlistenOutput, unlistenExit);
  run.runId = runId;
  await invokeProviderLifecycleRun({
    providerId,
    action,
    runId,
    cols: PTY_COLS,
    rows: PTY_ROWS,
    env,
  });
  if (isOwnedRun({ providerId, run })) {
    return runId;
  }
  void invokeProviderLifecycleCancel(runId);
  return runId;
};

type StepParams = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly providerId: ProviderId;
  readonly run: ConnectRun;
};

type OwnedRunParams = {
  readonly providerId: ProviderId;
  readonly run: ConnectRun;
};

const isOwnedRun = ({ providerId, run }: OwnedRunParams): boolean =>
  getConnectRun({ providerId }) === run;

const failRun = ({ set, get, providerId, run }: StepParams): void => {
  const errorTail = lastMeaningfulLine({ tail: run.outputTail });
  disposeConnectRun({ providerId });
  patchConnect({ set, providerId, patch: { phase: 'failed', errorTail } });
  void get().refreshProviders({ isFresh: true });
};

const armStall = ({ set, get, providerId, run }: StepParams): void => {
  clearStallTimer({ run });
  run.stallTimer = window.setTimeout(() => {
    run.stallTimer = null;
    if (!isOwnedRun({ providerId, run })) {
      return;
    }
    if (get().providerConnect[providerId].phase !== 'working') {
      return;
    }
    patchConnect({ set, providerId, patch: { phase: 'stall' } });
  }, STALL_MS);
};

const runInstall = async ({ set, get, providerId, run }: StepParams): Promise<boolean> => {
  const picked = resolveLifecycleCommand(providerId, 'install');
  if (picked.kind === 'unavailable') {
    disposeConnectRun({ providerId });
    patchConnect({
      set,
      providerId,
      patch: { phase: 'failed', errorTail: unavailableStepLine({ providerId }) },
    });
    return false;
  }
  const command = picked.command;
  const kindBefore = get().providers.find((provider) => provider.id === providerId)?.errorKind;
  const wasBroken = kindBefore === 'timeout' || kindBefore === 'exit';
  patchConnect({ set, providerId, patch: { phase: 'working', step: 'install', command } });
  let settle: (ok: boolean) => void = () => undefined;
  const finished = new Promise<boolean>((resolve) => {
    settle = resolve;
  });
  try {
    const runId = await attachRun({
      providerId,
      action: 'install',
      env: {},
      run,
      onOutput: (chunk) => {
        run.outputTail = (run.outputTail + chunk).slice(-OUTPUT_TAIL_CAP);
        if (isOwnedRun({ providerId, run })) {
          armStall({ set, get, providerId, run });
        }
      },
      onExit: (payload) => {
        if (!isOwnedRun({ providerId, run })) {
          settle(false);
          return;
        }
        if (payload.exitCode !== 0) {
          failRun({ set, get, providerId, run });
          settle(false);
          return;
        }
        const { path = null, errorKind } = payload.status;
        const isSlowNewcomer = errorKind === 'timeout' && !wasBroken;
        if (!payload.status.available && path !== null && !isSlowNewcomer) {
          failRun({ set, get, providerId, run });
          patchConnect({ set, providerId, patch: { brokenPath: path } });
          settle(false);
          return;
        }
        clearStallTimer({ run });
        run.outputTail = '';
        settle(true);
      },
    });
    if (!isOwnedRun({ providerId, run })) {
      return false;
    }
    patchConnect({ set, providerId, patch: { runId } });
    armStall({ set, get, providerId, run });
  } catch (err) {
    disposeConnectRun({ providerId });
    patchConnect({ set, providerId, patch: failedPatch({ err }) });
    return false;
  }
  return finished;
};

type LoginParams = StepParams & {
  readonly capability: ProviderConnectCapability;
};

type FinishSuccessParams = StepParams & {
  readonly identity: string | null;
};

const finishSuccess = ({ set, get, providerId, run, identity }: FinishSuccessParams): void => {
  const { runId } = run;
  disposeConnectRun({ providerId });
  patchConnect({ set, providerId, patch: { phase: 'success', identity, errorTail: null } });
  recordProviderSignedIn({ set, get, providerId });
  if (runId !== null) {
    void invokeProviderLifecycleCancel(runId);
  }
  void get().emitNotification({
    kind: 'provider-connected',
    severity: 'success',
    title: `${PROVIDER_LABEL[providerId]} is connected`,
    body: identity ?? undefined,
  });
  void get().refreshProviders({ isFresh: true });
};

type ProbeParams = StepParams & {
  readonly attempt: number;
  readonly startedAt: number;
  readonly ceiling: number;
};

const scheduleProbe = ({
  set,
  get,
  providerId,
  run,
  attempt,
  startedAt,
  ceiling,
}: ProbeParams): void => {
  const delay = PROBE_DELAYS_MS[Math.min(attempt, PROBE_DELAYS_MS.length - 1)] ?? PROBE_CEILING_MS;
  if (Date.now() - startedAt + delay > ceiling) {
    return;
  }
  run.probeTimer = window.setTimeout(() => {
    void probeOnce({ set, get, providerId, run, attempt, startedAt, ceiling });
  }, delay);
};

const probeOnce = async ({
  set,
  get,
  providerId,
  run,
  attempt,
  startedAt,
  ceiling,
}: ProbeParams): Promise<void> => {
  run.probeTimer = null;
  if (!isOwnedRun({ providerId, run })) {
    return;
  }
  const auth = await checkProviderAuth(providerId).catch(() => null);
  if (!isOwnedRun({ providerId, run })) {
    return;
  }
  if (auth?.state === 'connected' && auth.reason?.kind !== 'no_status') {
    finishSuccess({ set, get, providerId, run, identity: auth.identity });
    return;
  }
  if (!PROBED_CONNECT_PHASES.has(get().providerConnect[providerId].phase)) {
    return;
  }
  scheduleProbe({ set, get, providerId, run, attempt: attempt + 1, startedAt, ceiling });
};

type EnterHandoffParams = StepParams & {
  readonly url: string;
};

const enterHandoff = ({ set, get, providerId, run, url }: EnterHandoffParams): void => {
  clearStallTimer({ run });
  patchConnect({ set, providerId, patch: { phase: 'handoff', authUrl: url } });
  run.timers.push(
    window.setTimeout(() => {
      if (!isOwnedRun({ providerId, run })) {
        return;
      }
      if (get().providerConnect[providerId].phase !== 'handoff') {
        return;
      }
      patchConnect({ set, providerId, patch: { phase: 'waiting-long' } });
    }, HANDOFF_LONG_MS),
  );
  run.timers.push(
    window.setTimeout(() => {
      if (!isOwnedRun({ providerId, run })) {
        return;
      }
      const { phase } = get().providerConnect[providerId];
      if (phase !== 'handoff' && phase !== 'waiting-long') {
        return;
      }
      patchConnect({ set, providerId, patch: { phase: 'fallback-offered' } });
    }, HANDOFF_FALLBACK_MS),
  );
  scheduleProbe({
    set,
    get,
    providerId,
    run,
    attempt: 0,
    startedAt: Date.now(),
    ceiling: PROBE_CEILING_MS,
  });
};

const runLogin = async ({ set, get, providerId, run, capability }: LoginParams): Promise<void> => {
  const picked = resolveLifecycleCommand(providerId, 'login');
  if (picked.kind === 'unavailable') {
    disposeConnectRun({ providerId });
    patchConnect({
      set,
      providerId,
      patch: { phase: 'failed', errorTail: unavailableStepLine({ providerId }) },
    });
    return;
  }
  const command = picked.command;
  patchConnect({
    set,
    providerId,
    patch: { phase: 'working', step: 'login', command, authUrl: null, errorTail: null },
  });

  const onOutput = (chunk: string) => {
    if (!isOwnedRun({ providerId, run })) {
      return;
    }
    run.outputTail = (run.outputTail + chunk).slice(-OUTPUT_TAIL_CAP);
    const { phase } = get().providerConnect[providerId];
    if (phase === 'stall') {
      patchConnect({ set, providerId, patch: { phase: 'working' } });
    }
    if (phase === 'working' || phase === 'stall') {
      armStall({ set, get, providerId, run });
    }
    const match = detectAuthUrl({ text: stripAnsi({ text: run.outputTail }) });
    if (match === null) {
      return;
    }
    if (match.score <= run.authScore) {
      return;
    }
    const isUpgrade = run.authScore > 0;
    run.authScore = match.score;
    if (capability.browserOwner === 'goodboy' && !isUpgrade) {
      requestOpenLink({ url: match.url, sessionId: null, place: 'outside' });
    }
    if (isUpgrade) {
      patchConnect({ set, providerId, patch: { authUrl: match.url } });
      return;
    }
    enterHandoff({ set, get, providerId, run, url: match.url });
  };

  const onExit = (payload: LifecycleExitPayload) => {
    if (!isOwnedRun({ providerId, run })) {
      return;
    }
    const canVouch = payload.auth.reason?.kind !== 'no_status';
    if (payload.auth.state === 'connected' && (canVouch || payload.exitCode === 0)) {
      finishSuccess({ set, get, providerId, run, identity: payload.auth.identity });
      return;
    }
    if (payload.exitCode !== 0 || payload.auth.state === 'disconnected') {
      failRun({ set, get, providerId, run });
      return;
    }
    clearStallTimer({ run });
    patchConnect({ set, providerId, patch: { phase: 'finished-unverified' } });
    scheduleProbe({
      set,
      get,
      providerId,
      run,
      attempt: 0,
      startedAt: Date.now(),
      ceiling: POST_EXIT_PROBE_MS,
    });
    run.timers.push(
      window.setTimeout(() => {
        if (!isOwnedRun({ providerId, run })) {
          return;
        }
        if (get().providerConnect[providerId].phase !== 'finished-unverified') {
          return;
        }
        disposeConnectRun({ providerId });
      }, POST_EXIT_PROBE_MS),
    );
    void get().refreshProviders({ isFresh: true });
  };

  try {
    const runId = await attachRun({
      providerId,
      action: 'login',
      env: capability.loginEnv,
      run,
      onOutput,
      onExit,
    });
    if (!isOwnedRun({ providerId, run })) {
      return;
    }
    patchConnect({ set, providerId, patch: { runId } });
  } catch (err) {
    disposeConnectRun({ providerId });
    patchConnect({ set, providerId, patch: failedPatch({ err }) });
    return;
  }
  armStall({ set, get, providerId, run });
};

type ConnectParams = {
  readonly providerId: ProviderId;
  readonly step: ProviderConnectStep;
};

type ReadyBeforeParams = ConnectParams & {
  readonly get: GetFn;
};

const wasReadyBefore = ({ get, providerId, step }: ReadyBeforeParams): boolean => {
  const { phase, wasReady } = get().providerConnect[providerId];
  if (UNFINISHED_CONNECT_PHASES.has(phase)) {
    return wasReady;
  }
  const info = get().providers.find((provider) => provider.id === providerId);
  return step === 'login' && info?.connection === 'connected';
};

export const connectProvider = (set: SetFn, get: GetFn) => {
  return async ({ providerId, step }: ConnectParams): Promise<void> => {
    const capability = PROVIDER_CONNECT_CAPABILITIES[providerId];
    if (capability.tier === 'manual') {
      return;
    }
    if (ACTIVE_CONNECT_PHASES.has(get().providerConnect[providerId].phase)) {
      return;
    }
    const wasReady = wasReadyBefore({ get, providerId, step });
    const run = openConnectRun({ providerId });
    patchConnect({
      set,
      providerId,
      patch: { ...IDLE_CONNECT, phase: 'working', startedAt: Date.now(), wasReady },
    });
    if (step === 'install') {
      const installed = await runInstall({ set, get, providerId, run });
      if (!installed) {
        return;
      }
      if (!isOwnedRun({ providerId, run })) {
        return;
      }
      if (isApiProvider({ id: providerId })) {
        disposeConnectRun({ providerId });
        patchConnect({ set, providerId, patch: IDLE_CONNECT });
        await get().refreshProviders({ isFresh: true });
        return;
      }
    }
    await runLogin({ set, get, providerId, run, capability });
  };
};
