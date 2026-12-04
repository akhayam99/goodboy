import { LEAD_SUMMARY_HEADINGS } from './slots';

type Params = {
  readonly value: string;
};

export const lockedHeadingsOfSlot = ({ value }: Params): ReadonlyArray<string> => {
  const named = value.split(',').map((part) => part.trim());
  return Object.values(LEAD_SUMMARY_HEADINGS).filter((heading) => named.includes(heading));
};
