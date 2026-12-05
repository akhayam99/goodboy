import { parseAutoLevel, type AutoLevel } from '@goodboy/core/auto';
import { isRecord } from '@goodboy/types/helpers';

export type AutoLevelSettings = Readonly<{
  defaultLevel: AutoLevel | null;
  sessions: Readonly<Record<string, AutoLevel>>;
}>;

type Params = { readonly raw: string | null };

export const parseAutoLevelSetting = ({ raw }: Params): AutoLevelSettings => {
  let parsed: unknown = null;
  try {
    parsed = JSON.parse(raw ?? 'null');
  } catch {
    parsed = null;
  }
  if (!isRecord(parsed)) {
    return { defaultLevel: null, sessions: {} };
  }
  const entries = isRecord(parsed['sessions']) ? Object.entries(parsed['sessions']) : [];
  const sessions: Array<readonly [string, AutoLevel]> = [];
  for (const [sessionId, value] of entries) {
    const level = parseAutoLevel({ value });
    if (level !== null) {
      sessions.push([sessionId, level]);
    }
  }
  return {
    defaultLevel: parseAutoLevel({ value: parsed['defaultLevel'] }),
    sessions: Object.fromEntries(sessions),
  };
};
