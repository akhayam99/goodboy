import type { ChipView } from './callChipTypes';

const SNOOZED_SHOWN_MS = 4_000;
const STARTED_SHOWN_MS = 10 * 60_000;
const OFFER_SHOWN_MS = 5 * 60_000;
const NEVER_EXPIRES: ReadonlySet<ChipView['kind']> = new Set([
  'model',
  'notice',
  'transcribing',
  'saved',
]);

type Params = {
  readonly view: ChipView;
  readonly shownAt: number;
};

export const chipExpiryOf = ({ view, shownAt }: Params): number | null => {
  if (NEVER_EXPIRES.has(view.kind)) {
    return null;
  }
  if (view.kind === 'offered') {
    return view.offeredAt + OFFER_SHOWN_MS;
  }
  if (view.kind === 'snoozed') {
    return shownAt + SNOOZED_SHOWN_MS;
  }
  if (view.kind === 'countdown') {
    return Math.min(view.start + STARTED_SHOWN_MS, view.end);
  }
  return null;
};
