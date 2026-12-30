import type { AgentId } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import { isPrivateSlackTask } from '../../../features/integrations/slack/isPrivateSlackTask';
import { loadOutsideGoal } from '../../runtime/outsideText/loadOutsideGoal';
import type { OutsideGoal } from '../../runtime/outsideText/types';
import { stopAgentForDelete } from '../agents/stopAgentForDelete';
import { scribeModelConfig } from './scribeModelConfig';
import { selectMountById } from '../project-mounts/selectors';
import { scribeKeyOf } from './scribeKeyOf';
import { scribeKickoff } from './scribeKickoff';
import type { GetFn, RequestScribeInput, ScribeWork, SetFn } from './types';
import { sessionById } from '../sessions/sessionIndex';
import { selectProjectById } from '../projects/selectProjectById';

const SCRIBE_NAME = 'Scribe';

type PatchParams = {
  readonly set: SetFn;
  readonly key: string;
  readonly patch: Partial<Omit<ScribeWork, 'key'>>;
};

export const patchScribeWork = ({ set, key, patch }: PatchParams): void => {
  set((state) => {
    const current = state.scribeWork[key];
    if (current === undefined) {
      return state;
    }
    return {
      scribeWork: {
        ...state.scribeWork,
        [key]: { ...current, ...patch, updatedAt: Date.now() },
      },
    };
  });
};

const slotValue = ({
  slots,
  key,
}: {
  readonly slots: ReadonlyArray<{ readonly key: string; readonly value: string }>;
  readonly key: string;
}): string => slots.find((slot) => slot.key === key)?.value ?? '';

export const requestScribe = (set: SetFn, get: GetFn) => {
  return async ({
    sessionId,
    mountId,
    task,
    hint,
    routing,
  }: RequestScribeInput): Promise<string> => {
    const key = scribeKeyOf({ mountId, kind: task.kind });
    const running = get().scribeWork[key]?.status;
    if (running === 'writing' || running === 'creating') {
      return key;
    }
    const state = get();
    const mount = selectMountById({ state, sessionId, mountId });
    if (mount === null) {
      throw new Error('This branch is no longer in the session.');
    }
    const session = sessionById(state.sessions, sessionId) ?? null;
    const project = selectProjectById(state, mount.projectId);
    const resolved = scribeModelConfig({ state, sessionId });
    const config =
      routing !== undefined && routing.provider !== ''
        ? { provider: routing.provider, model: routing.model, effort: routing.effort }
        : resolved;
    if (config.provider === '') {
      throw new Error('No provider is connected to write this text.');
    }
    const slots = state.sessionSlots[sessionId] ?? [];
    const requestId = crypto.randomUUID();
    set((current) => ({
      scribeAgents: Object.fromEntries(
        Object.entries(current.scribeAgents).filter(([, agentKey]) => agentKey !== key),
      ),
      scribeWork: {
        ...current.scribeWork,
        [key]: {
          key,
          requestId,
          sessionId,
          mountId,
          agentId: null,
          task,
          status: 'writing',
          output: null,
          error: null,
          pullRequest: null,
          updatedAt: Date.now(),
        },
      },
    }));
    const isCurrent = (): boolean => get().scribeWork[key]?.requestId === requestId;
    let agentId: AgentId;
    let outside: OutsideGoal | null;
    try {
      agentId = await get().spawnAgent(sessionId, {
        mountId,
        name: SCRIBE_NAME,
        kindOverride: 'scribe',
        model: config.model,
        provider: config.provider,
        effort: config.effort,
        focus: 'none',
      });
      outside = await loadOutsideGoal({ get, sessionId });
    } catch (error) {
      if (!isCurrent()) {
        return key;
      }
      patchScribeWork({ set, key, patch: { status: 'failed', error: formatError(error) } });
      throw error;
    }
    if (!isCurrent()) {
      await stopAgentForDelete({ get, agentId }).catch(() => false);
      return key;
    }
    set((current) => ({ scribeAgents: { ...current.scribeAgents, [agentId]: key } }));
    patchScribeWork({ set, key, patch: { agentId } });
    const kickoff = scribeKickoff({
      task,
      branch: mount.branch,
      baseBranch:
        (task.kind === 'pr' ? task.base : null) ??
        mount.baseBranch ??
        project?.baseBranch ??
        'main',
      goal: session?.goal ?? '',
      isGoalOutside: outside !== null || (state.sessionExternalTasks[sessionId] ?? []).length > 0,
      decisions: slotValue({ slots, key: 'decisions' }),
      summary: slotValue({ slots, key: 'last_output_summary' }),
      issues: (state.sessionExternalTasks[sessionId] ?? [])
        .filter((issue) => !isPrivateSlackTask({ task: issue }))
        .map((issue) => `${issue.identifier} ${issue.title}`.trim()),
      ...(hint !== undefined && { hint }),
    });
    void get()
      .sendTurn({
        sessionId,
        agentId,
        mountId,
        content: kickoff,
        handoff: { sender: { kind: 'scribe' }, instruction: kickoff, plan: null },
      })
      .catch((error: unknown) => {
        if (!isCurrent()) {
          return;
        }
        patchScribeWork({ set, key, patch: { status: 'failed', error: formatError(error) } });
      });
    return key;
  };
};
