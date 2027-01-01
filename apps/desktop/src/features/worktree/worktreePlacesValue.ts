import { isSamePlace } from '../../shared/utils/nativePath/isSamePlace';

export const SETTING_WORKTREE_PLACES = 'worktree.places';

type Params = {
  readonly raw: string | null;
  readonly chosen: string | null;
};

type RawParams = Pick<Params, 'raw'>;

const usedPlacesOf = ({ raw }: RawParams): ReadonlyArray<string> => {
  if (raw === null) {
    return [];
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) {
      return [];
    }
    const used: unknown = Reflect.get(parsed, 'used');
    return Array.isArray(used)
      ? used.filter((place): place is string => typeof place === 'string')
      : [];
  } catch {
    return [];
  }
};

export const worktreePlacesValueOf = ({ raw, chosen }: Params): string => {
  const used = usedPlacesOf({ raw });
  const isNew =
    chosen !== null && !used.some((place) => isSamePlace({ path: place, other: chosen }));
  return JSON.stringify({ chosen, used: isNew ? [...used, chosen] : used });
};
