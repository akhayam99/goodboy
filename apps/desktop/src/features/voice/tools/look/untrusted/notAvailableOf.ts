import type { UntrustedRead } from './untrustedRead';

type Params = {
  readonly source: string;
  readonly reason: string;
};

export const notAvailableOf = ({ source, reason }: Params): UntrustedRead => ({
  text: reason,
  source,
  isTruncated: false,
  concluded: `Not available: ${reason}`,
});
