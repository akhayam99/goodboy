import { AUTO_CROSSING_BRIEF_CHARS } from './crossingLimits';
import { autoJobOfName, type AutoJobName } from './jobs';
import { oneLine } from './oneLine';

export type CrossingRequest = Readonly<{
  job: AutoJobName;
  area: string | null;
  brief: string;
}>;

type MarkerParams = {
  readonly text: string;
};

const MARKER_RE = /<<agent\s([^<>]*)>>([^<]*)<<\/agent>>/g;
const ATTR_RE = /(\w+)="([^"]*)"/g;

export const parseCrossingMarkers = ({ text }: MarkerParams): ReadonlyArray<CrossingRequest> => {
  const found: CrossingRequest[] = [];
  for (const match of text.matchAll(MARKER_RE)) {
    const attrs: Record<string, string> = {};
    for (const attr of (match[1] ?? '').matchAll(ATTR_RE)) {
      attrs[attr[1] ?? ''] = attr[2] ?? '';
    }
    const job = autoJobOfName({ name: attrs['job'] });
    const brief = oneLine({ text: match[2] ?? '', max: AUTO_CROSSING_BRIEF_CHARS });
    if (job === null || brief === '') {
      continue;
    }
    const area = (attrs['area'] ?? '').trim();
    found.push({ job, area: area === '' ? null : area, brief });
  }
  return found;
};
