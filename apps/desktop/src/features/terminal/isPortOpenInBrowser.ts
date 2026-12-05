import type { BrowserTab } from '../../store/slices/browser/types';
import { isLoopbackHost } from '../browser/isLoopbackHost';

type Params = {
  readonly tabs: ReadonlyArray<BrowserTab>;
  readonly port: number;
};

type OnPortParams = {
  readonly tab: BrowserTab;
  readonly port: number;
};

const isOnPort = ({ tab, port }: OnPortParams): boolean => {
  try {
    const parsed = new URL(tab.url);
    return isLoopbackHost({ host: parsed.hostname }) && Number(parsed.port) === port;
  } catch {
    return false;
  }
};

export const isPortOpenInBrowser = ({ tabs, port }: Params): boolean =>
  tabs.some((tab) => isOnPort({ tab, port }));
