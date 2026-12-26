import type { ProviderPlatform } from '@goodboy/types';

export type ClosingCopy = {
  readonly download: string | undefined;
  readonly line: string;
};

const LINE = 'The fix is online and the review is answered. You asked for one more test first.';

const COPY = {
  darwin: {
    download: 'Download for macOS',
    line: LINE,
  },
  linux: {
    download: 'Download for Linux',
    line: LINE,
  },
  win32: {
    download: undefined,
    line: LINE,
  },
} as const satisfies Record<ProviderPlatform, ClosingCopy>;

type Params = {
  readonly platform: ProviderPlatform;
};

export const closingCopyOf = ({ platform }: Params): ClosingCopy => COPY[platform];
