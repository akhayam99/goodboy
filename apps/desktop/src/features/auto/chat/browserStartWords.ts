import type { BrowserCover } from '@goodboy/core/auto';
import type { StartBy } from '../../../store/slices/browser-lend/types';
import { fullHostOf } from '../../browser/fullHostOf';

type PlaceParams = {
  readonly place: string;
};

type OpenedParams = PlaceParams & {
  readonly site: string;
};

type LabelParams = {
  readonly site: string;
  readonly hasTab: boolean;
  readonly isRestarted: boolean;
};

export const RESTARTED = 'Goodboy restarted';
export const WAITING_SIGN_IN = 'Sign in, or open another page of this site';
export const STILL_LOADING = 'The page is still loading';
export const NOT_SECURE = "This page isn't secure, so the agent can't work here.";
export const ACT_NOTE = 'Clicks and types, asks before what may send, pay or delete.';

export const openedTextOf = ({ site, place }: OpenedParams): string =>
  `${fullHostOf({ url: site })} opened ${fullHostOf({ url: place })}`;

export const placeUseLabelOf = ({ place }: PlaceParams): string =>
  `Use ${fullHostOf({ url: place })}`;

export const browserStartLabelOf = ({ site, hasTab, isRestarted }: LabelParams): string => {
  const host = fullHostOf({ url: site });
  if (hasTab) {
    return `Use the ${host} tab`;
  }
  return isRestarted ? `Open ${host} again` : `Open ${host}`;
};

export const ALONE_ASKERS = {
  earlier: 'You said yes before',
  level: 'Named in this session',
} as const satisfies Readonly<Record<Exclude<StartBy, 'hand'>, string>>;

type CountParams = {
  readonly count: number;
};

type NoteParams = {
  readonly cover: BrowserCover | undefined;
};

const filesTextOf = ({ count }: CountParams): string => {
  if (count === 0) {
    return '';
  }
  return count === 1 ? ' with your file' : ` with your ${count} files`;
};

export const actNoteOf = ({ cover }: NoteParams): string => {
  if (cover === undefined) {
    return ACT_NOTE;
  }
  const files = filesTextOf({ count: cover.files.length });
  return `${ACT_NOTE} It can ${cover.kind} once${files}, as you wrote: "${cover.sentence}"`;
};
