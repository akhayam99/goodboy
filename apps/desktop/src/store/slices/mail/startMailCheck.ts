import type { SessionId } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import { mailCheckBriefOf } from '../../../features/mail/work/mailCheckBriefOf';
import { mailCheckModelOf } from '../../../features/mail/work/mailCheckModelOf';
import { mailFindingOf } from '../../../features/mail/work/mailFindingOf';
import type { MailWorkResult } from '../../../features/mail/work/mailWorkTypes';
import { maskMailSecrets } from '../../../features/mail/work/maskMailSecrets';
import type { SliceDeps } from '../../slice-types';
import { CHECK_STATE } from '../notifications/errorRecovery';
import { discardUncreatedSession } from '../sessions/discardUncreatedSession';
import { settleMailCheck } from './settleMailCheck';
import { throwIfRefused } from '../turn/refusal/throwIfRefused';
import type { StartMailCheckParams } from './types';

type Started = MailWorkResult<{ readonly sessionId: SessionId }>;

const EMPTY_QUESTION = 'Write the question to check.';
const AGENT_NAME = 'Check a question';
const NO_READ_ONLY = 'No connected provider can check a question without changing files.';

export const startMailCheck = ({ set, get }: SliceDeps) => {
  const inflight = new Map<string, Promise<Started>>();

  const run = async ({
    workspaceId,
    rowHash,
    projectId,
    question,
  }: StartMailCheckParams): Promise<Started> => {
    const asked = maskMailSecrets({ text: question.trim() });
    if (asked === '') {
      return { isOk: false, message: EMPTY_QUESTION };
    }
    let sessionId: SessionId | null = null;
    try {
      const routed = mailCheckModelOf({ state: get(), workspaceId });
      if (routed === null) {
        return { isOk: false, message: NO_READ_ONLY };
      }
      const { session } = await get().createSession({
        workspaceId,
        goal: asked,
        autoRun: false,
        ...(projectId !== null && { projectId }),
      });
      sessionId = session.id;
      const brief = mailCheckBriefOf({ question: asked });
      const agentId = await get().spawnAgent(session.id, {
        kindOverride: 'debugger',
        provider: routed.provider,
        model: routed.model,
        name: AGENT_NAME,
        initialPrompt: brief,
        shouldDeferKickoff: true,
        focus: 'none',
      });
      set((state) => ({
        mailChecks: {
          ...state.mailChecks,
          [rowHash]: { status: 'running', finding: null, sessionId: session.id, agentId },
        },
      }));
      const end = { set, rowHash, sessionId: session.id };
      void get()
        .sendTurn({
          sessionId: session.id,
          agentId,
          content: brief,
          origin: 'delegation',
          confinedRole: 'investigator',
          onSettled: ({ assistantText, hasFailed, wasCancelled }) =>
            settleMailCheck({
              ...end,
              finding: hasFailed || wasCancelled ? null : mailFindingOf({ answer: assistantText }),
            }),
        })
        .then((result) => {
          throwIfRefused({ result });
          settleMailCheck({ ...end, finding: null });
        })
        .catch((error: unknown) => {
          settleMailCheck({ ...end, finding: null });
          void get().reportError({
            recovery: CHECK_STATE,
            title: "The check didn't finish",
            error,
            sessionId: session.id,
          });
        });
      return { isOk: true, sessionId: session.id };
    } catch (error) {
      if (sessionId !== null) {
        await discardUncreatedSession({ set, sessionId });
      }
      return { isOk: false, message: formatError(error) };
    }
  };

  return ({
    workspaceId,
    rowHash,
    projectId,
    question,
  }: StartMailCheckParams): Promise<Started> => {
    const current = get().mailChecks[rowHash];
    if (current?.status === 'running') {
      return Promise.resolve({ isOk: true, sessionId: current.sessionId });
    }
    const pending = inflight.get(rowHash);
    if (pending !== undefined) {
      return pending;
    }
    const started = run({ workspaceId, rowHash, projectId, question }).finally(() => {
      inflight.delete(rowHash);
    });
    inflight.set(rowHash, started);
    return started;
  };
};
