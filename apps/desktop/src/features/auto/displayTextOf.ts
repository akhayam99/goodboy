import { withoutReasonCodesOf } from './withoutReasonCodesOf';

export type DisplayPlace = Readonly<{
  key: string;
  label: string;
}>;

type Params = {
  readonly text: string;
  readonly places: ReadonlyArray<DisplayPlace>;
};

const WORKTREE_ID = /\bgb-[0-9a-z]{5,}\b/g;
const UUID = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/g;
const HOME_PATH = /(?:\/(?:Users|home)\/[\w.-]+|~)\/[^\s"'`,;)]*/g;
const BLANKS = /\s{2,}/g;
const FALLBACK_PLACE = 'its worktree';

type PathParams = {
  readonly path: string;
  readonly places: ReadonlyArray<DisplayPlace>;
};

const pathLabelOf = ({ path, places }: PathParams): string => {
  const placed = places.find((place) => path.includes(place.key));
  if (placed !== undefined) {
    return placed.label;
  }
  return path
    .split('/')
    .filter((part) => part !== '' && part !== '~')
    .slice(-2)
    .join('/');
};

export const displayTextOf = ({ text, places }: Params): string => {
  const withoutPaths = text.replace(HOME_PATH, (path) => pathLabelOf({ path, places }));
  const named = places.reduce(
    (shown, place) => shown.split(place.key).join(place.label),
    withoutPaths,
  );
  return withoutReasonCodesOf({
    text: named.replace(WORKTREE_ID, FALLBACK_PLACE).replace(UUID, ''),
  })
    .replace(BLANKS, ' ')
    .trim();
};
