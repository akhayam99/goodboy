import { isRecord } from '@goodboy/types/helpers';
import { cutText } from '../../../shared/utils/maskSecrets/cutText';
import { maskWorkSecrets } from '../../../shared/utils/maskSecrets/maskWorkSecrets';
import { cleanAnswerText } from '../../mail/work/cleanAnswerText';
import { BUG_LOOK_LIMITS } from './BUG_LOOK_LIMITS';
import type { BugSureness, NamedPlace, ToldFinding } from './bugLookTypes';
import { lastRecordWith } from './lastRecordWith';
import { withoutLinks } from './withoutLinks';

type Params = { readonly answer: string };

type ToldParams = { readonly told: unknown };

const { findingChars, places: MAX_PLACES } = BUG_LOOK_LIMITS;
const MAX_PATH = 400;
const MAX_LINE = 10_000_000;
const SURENESS: ReadonlyMap<unknown, BugSureness> = new Map<unknown, BugSureness>([
  ['sure', 'sure'],
  ['likely', 'likely'],
  ['guess', 'guess'],
]);

const toldTextOf = ({ told }: ToldParams): string | null => {
  if (typeof told !== 'string') {
    return null;
  }
  const text = withoutLinks({
    text: cleanAnswerText({ text: maskWorkSecrets({ text: told.replaceAll('**', '') }) }),
  });
  return text === '' ? null : cutText({ text, max: findingChars });
};

const toldPlacesOf = ({ told }: ToldParams): ReadonlyArray<NamedPlace> => {
  if (!isRecord(told)) {
    return [];
  }
  const { path, line } = told;
  if (typeof path !== 'string' || path.trim() === '' || path.length > MAX_PATH) {
    return [];
  }
  const isLine = typeof line === 'number' && Number.isInteger(line) && line > 0 && line <= MAX_LINE;
  return [{ path: path.trim(), line: isLine ? line : null }];
};

export const bugFindingOf = ({ answer }: Params): ToldFinding | null => {
  const record = lastRecordWith({ text: answer, key: 'cause' });
  if (record === null) {
    return null;
  }
  const cause = toldTextOf({ told: record['cause'] });
  const unknown = toldTextOf({ told: record['unknown'] });
  const lookedAt = toldTextOf({ told: record['lookedAt'] });
  if (cause === null && unknown === null && lookedAt === null) {
    return null;
  }
  const { places } = record;
  return {
    cause,
    sure: cause === null ? null : (SURENESS.get(record['sure']) ?? 'guess'),
    places: Array.isArray(places)
      ? places.slice(0, MAX_PLACES).flatMap((told: unknown) => toldPlacesOf({ told }))
      : [],
    proof: toldTextOf({ told: record['proof'] }),
    unknown,
    lookedAt,
  };
};
