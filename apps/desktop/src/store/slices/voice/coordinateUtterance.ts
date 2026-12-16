import { askVoiceCoordinator } from '@goodboy/core/voice';
import { formatError } from '@goodboy/ui';
import { invokeCommand } from '../../../shared/lib/invokeCommand';
import type { LatestOnly } from '../../runtime/state-writes/latestOnly';
import { sessionById } from '../sessions/sessionIndex';
import type { CoordinateParams, GetFn, SetFn } from './types';
import type { UtteranceRoute } from './utteranceRoute';
import { voiceModelComplete } from './voiceModelComplete';

const COORDINATOR_KEY = 'voice-coordinator';

type Deps = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly latest: LatestOnly;
};

type CancelParams = {
  readonly runId: string | null;
};

type InputModule = typeof import('../../../features/voice/coordinatorInputOf');

const loadInput = (): Promise<InputModule | null> =>
  import('../../../features/voice/coordinatorInputOf').catch((error: unknown) => {
    console.warn(`voice engine load failed: ${formatError(error)}`);
    return null;
  });

const cancelRun = ({ runId }: CancelParams): void => {
  if (runId === null) {
    return;
  }
  void Promise.resolve(invokeCommand('summarize_cancel', { runId })).catch((error: unknown) =>
    console.warn(`voice coordinator cancel failed: ${formatError(error)}`),
  );
};

export const coordinateUtterance = ({ set, get, latest }: Deps) => {
  let activeRunId: string | null = null;
  return async ({ text, language, ports, context }: CoordinateParams): Promise<UtteranceRoute> => {
    const claim = latest.claim({ key: COORDINATOR_KEY });
    const inputModule = await loadInput();
    if (!claim.isCurrent()) {
      return { kind: 'stale' };
    }
    if (inputModule === null) {
      return { kind: 'unloaded' };
    }
    cancelRun({ runId: activeRunId });
    activeRunId = null;
    const state = get();
    const sessionId = ports.readScreen().sessionId;
    const workspaceId =
      sessionId === null ? null : (sessionById(state.sessions, sessionId)?.workspaceId ?? null);
    const input = inputModule.coordinatorInputOf({
      commands: ports.commands,
      state,
      sessionId,
      text,
      language,
      ...(context === undefined ? {} : { context }),
    });
    const complete = voiceModelComplete({
      set,
      get,
      sessionId,
      workspaceId,
      shouldStop: () => !claim.isCurrent(),
      onRun: ({ runId }) => {
        activeRunId = runId;
      },
    });
    try {
      const answer = await askVoiceCoordinator({ input, complete });
      if (!claim.isCurrent()) {
        return { kind: 'stale' };
      }
      if (answer.kind !== 'plan') {
        return answer;
      }
      return {
        kind: 'steps',
        steps: answer.steps.map((step) => ({ commandId: step.command, args: step.args })),
      };
    } catch (error) {
      return claim.isCurrent() ? { kind: 'failed', reason: formatError(error) } : { kind: 'stale' };
    } finally {
      if (claim.isCurrent()) {
        activeRunId = null;
      }
    }
  };
};
