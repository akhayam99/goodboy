import { lockedHeadingsOfSlot } from './lockedHeadingsOfSlot';

type Params = {
  readonly value: string;
  readonly heading: string;
};

export const withLockedHeading = ({ value, heading }: Params): string =>
  [...new Set([...lockedHeadingsOfSlot({ value }), heading])].join(',');
