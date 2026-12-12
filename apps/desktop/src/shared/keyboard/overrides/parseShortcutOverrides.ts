import { isRebindable } from './isRebindable';
import { isValidCombo } from './isValidCombo';
import { normalizeCombo } from './normalizeCombo';

type Params = {
  readonly raw: string | undefined;
};

const RENAMED_IDS: Readonly<Record<string, string>> = {
  'lens.scripts': 'terminal.run',
};

export const parseShortcutOverrides = ({ raw }: Params): Readonly<Record<string, string>> => {
  if (raw === undefined) {
    return {};
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return {};
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return {};
  }
  const current = Object.entries(parsed).filter(([id]) => !Object.hasOwn(RENAMED_IDS, id));
  const carried = Object.entries(parsed).flatMap(
    ([id, combo]): ReadonlyArray<[string, unknown]> => {
      const renamed = RENAMED_IDS[id];
      return renamed === undefined ? [] : [[renamed, combo]];
    },
  );
  return Object.fromEntries(
    [...carried, ...current].flatMap(([id, combo]): ReadonlyArray<readonly [string, string]> => {
      if (typeof combo !== 'string' || !isValidCombo({ combo }) || !isRebindable({ id })) {
        return [];
      }
      return [[id, normalizeCombo({ combo })]];
    }),
  );
};
