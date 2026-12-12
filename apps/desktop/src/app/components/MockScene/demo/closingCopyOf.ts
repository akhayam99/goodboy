import type { ProviderPlatform } from '@goodboy/types';

export type ClosingCopy = {
  readonly download: string | undefined;
  readonly setup: string;
};

const SETUP =
  'Setting up takes one pass: sign in your agents, create a workspace and connect Linear.';

const COPY = {
  darwin: {
    download: 'Download for macOS',
    setup: SETUP,
  },
  linux: {
    download: 'Download for Linux',
    setup: SETUP,
  },
  win32: {
    download: undefined,
    setup: SETUP,
  },
} as const satisfies Record<ProviderPlatform, ClosingCopy>;

type Params = {
  readonly platform: ProviderPlatform;
};

export const closingCopyOf = ({ platform }: Params): ClosingCopy => COPY[platform];
