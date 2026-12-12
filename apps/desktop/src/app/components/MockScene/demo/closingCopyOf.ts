import type { ProviderPlatform } from '@goodboy/types';

export type ClosingCopy = {
  readonly download: string | undefined;
};

const COPY = {
  darwin: {
    download: 'Download for macOS',
  },
  linux: {
    download: 'Download for Linux',
  },
  win32: {
    download: undefined,
  },
} as const satisfies Record<ProviderPlatform, ClosingCopy>;

type Params = {
  readonly platform: ProviderPlatform;
};

export const closingCopyOf = ({ platform }: Params): ClosingCopy => COPY[platform];
