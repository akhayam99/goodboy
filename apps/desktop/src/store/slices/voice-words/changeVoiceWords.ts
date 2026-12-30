import { getSetting, insertSettingIfAbsent, replaceSettingIfUnchanged } from '@goodboy/db';
import { SETTING_VOICE_WORDS } from '../../../features/settings/settings';
import { tauriDatabase } from '../../../shared/lib/db';
import type { VoiceWordsBook } from './state';
import { voiceWordsBook } from './voiceWordsBook';
import type { VoiceWordsChange } from './voiceWordsChanges';

type Params = {
  readonly change: VoiceWordsChange;
};

export type VoiceWordsChanged = {
  readonly before: VoiceWordsBook;
  readonly after: VoiceWordsBook;
};

const MAX_ATTEMPTS = 3;

const tryChange = async ({ change }: Params): Promise<VoiceWordsChanged | null> => {
  const db = tauriDatabase;
  const key = SETTING_VOICE_WORDS;
  const raw = await getSetting(db, key);
  const before = voiceWordsBook({ raw });
  const after = change(before);
  if (after === before) {
    return { before, after };
  }
  const value = JSON.stringify(after);
  const isWritten =
    raw === null
      ? await insertSettingIfAbsent({ db, key, value })
      : await replaceSettingIfUnchanged(db, { key, expected: raw, value });
  return isWritten ? { before, after } : null;
};

export const changeVoiceWords = async ({ change }: Params): Promise<VoiceWordsChanged> => {
  for (let tries = 0; tries < MAX_ATTEMPTS; tries += 1) {
    const changed = await tryChange({ change });
    if (changed !== null) {
      return changed;
    }
  }
  throw new Error('Another window changed your words at the same time. Try again.');
};
