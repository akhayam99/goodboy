import type { AnswerAfterConsentParams, GetFn } from '../types';

type Deps = {
  readonly get: GetFn;
};

export const answerAfterConsent =
  ({ get }: Deps) =>
  async ({ turnId, ports }: AnswerAfterConsentParams): Promise<boolean> => {
    const entry = get().voiceTurns[turnId];
    const waiting = entry?.items.find((item) => item.kind === 'consent');
    if (entry === undefined || waiting === undefined || entry.steps.length > 0) {
      return false;
    }
    if (entry.workspaceId !== ports.readWorkspace()) {
      return false;
    }
    const verdict = await get().submitUtterance({
      text: entry.said,
      language: entry.languages[0] ?? null,
      source: entry.source,
      isOpenMic: waiting.isOpenMic === true,
      joinsHeardId: turnId,
      ports,
    });
    return verdict === 'planned';
  };
