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
export const SAID_BEFORE = 'You said yes before';

const NARROW_NOTE = 'Clicks and types, asks before what may send, pay or delete.';

type NoteParams = {
  readonly site: string;
  readonly isCovered: boolean;
};

export const startNoteOf = ({ site, isCovered }: NoteParams): string =>
  isCovered
    ? `It can click, type, attach files, save and post on ${fullHostOf({ url: site })} for this session. It asks before it pays, deletes, merges, shares, signs in or messages people.`
    : NARROW_NOTE;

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
