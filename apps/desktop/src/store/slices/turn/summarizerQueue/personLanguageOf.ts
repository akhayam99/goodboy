import { standingOf } from '@goodboy/core/context';
import { resolveSessionLanguage } from '@goodboy/core/language';
import type { SessionId } from '@goodboy/types';
import { sessionById } from '../../sessions/sessionIndex';
import { loadPreferredLanguage } from '../../settings/loadPreferredLanguage';
import { firstOwnMessageOf, sessionOwnWordsOf, sessionTranscriptOf } from '../sessionLanguage';
import type { GetFn } from '../types';

type Params = {
  readonly get: GetFn;
  readonly sessionId: SessionId;
};

export const personLanguageOf = async ({ get, sessionId }: Params): Promise<string | null> => {
  const session = sessionById(get().sessions, sessionId);
  if (session === undefined) {
    return null;
  }
  const preferred = await loadPreferredLanguage({ get, workspaceId: session.workspaceId });
  const state = get();
  const transcript = sessionTranscriptOf({ state, sessionId });
  const anchors = [
    state.sessionLanguageAnchor[sessionId] ?? '',
    firstOwnMessageOf({ transcript }),
    standingOf({ slots: state.sessionSlots[sessionId] ?? [] })?.text ?? '',
    sessionOwnWordsOf({ session, transcript }),
  ];
  for (const anchorText of anchors) {
    const choice = resolveSessionLanguage({ preferred, anchorText });
    if (choice.kind !== 'open') {
      return choice.name;
    }
  }
  return null;
};
