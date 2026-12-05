import { pullRequestSettingsOfKickoff } from './pullRequestSettingsOfKickoff';
import { patchScribeWork } from './requestScribe';
import { scribeKeyOf } from './scribeKeyOf';
import type { GetFn, ResumeScribePullRequestInput, SetFn } from './types';

export const resumeScribePullRequest = (set: SetFn, get: GetFn) => {
  return async ({
    sessionId,
    mountId,
    agentId,
    output,
    kickoff = null,
    pushSha,
    isDraft,
  }: ResumeScribePullRequestInput): Promise<void> => {
    const key = scribeKeyOf({ mountId, kind: 'pr' });
    const open = { key, ...(pushSha === undefined ? {} : { pushSha }) };
    const existing = get().scribeWork[key];
    if (existing !== undefined && existing.agentId === agentId) {
      const task =
        isDraft === undefined || existing.task.kind !== 'pr'
          ? existing.task
          : { ...existing.task, isDraft };
      patchScribeWork({ set, key, patch: { output, task } });
      await get().openScribePullRequest(open);
      return;
    }
    const settings = pullRequestSettingsOfKickoff({ kickoff });
    set((state) => ({
      scribeAgents: {
        ...Object.fromEntries(
          Object.entries(state.scribeAgents).filter(([, agentKey]) => agentKey !== key),
        ),
        [agentId]: key,
      },
      scribeWork: {
        ...state.scribeWork,
        [key]: {
          key,
          sessionId,
          mountId,
          agentId,
          task: {
            kind: 'pr',
            closedPrNumber: null,
            references: [],
            isDraft: isDraft ?? settings.isDraft,
            base: settings.base,
          },
          status: 'failed',
          output,
          error: null,
          pullRequest: null,
          updatedAt: Date.now(),
        },
      },
    }));
    await get().openScribePullRequest(open);
  };
};
