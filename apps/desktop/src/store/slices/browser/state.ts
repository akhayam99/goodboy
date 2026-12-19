import type { ProjectId, SessionId, WorkspaceId } from '@goodboy/types';
import type {
  BrowserTab,
  BrowserTabListAsk,
  BrowserVisitedTab,
  ClosedBrowserTab,
  DevicePresetId,
} from './types';

export type BrowserState = {
  readonly browserTabCounts: Readonly<Record<WorkspaceId, number>>;
  readonly browserSessionTabs: Readonly<Record<SessionId, ReadonlyArray<BrowserTab>>>;
  readonly browserProjectPins: Readonly<Record<ProjectId, ReadonlyArray<BrowserTab>>>;
  readonly browserActiveTab: Readonly<Record<SessionId, string | null>>;
  readonly browserShownPin: Readonly<Record<SessionId, string | null>>;
  readonly browserElsewhereTabs: Readonly<Record<string, true>>;
  readonly browserVisitedTab: Readonly<Record<SessionId, BrowserVisitedTab | null>>;
  readonly browserLiveTabs: Readonly<Record<SessionId, Readonly<Record<string, string>>>>;
  readonly browserDraftEnds: Readonly<Record<SessionId, number>>;
  readonly browserTabListAsks: Readonly<Record<SessionId, BrowserTabListAsk>>;
  readonly browserClosedTabs: Readonly<Record<SessionId, ReadonlyArray<ClosedBrowserTab>>>;
  readonly browserDevicePresets: Readonly<Record<string, DevicePresetId>>;
};

export const browserInitialState: BrowserState = {
  browserTabCounts: {},
  browserSessionTabs: {},
  browserProjectPins: {},
  browserActiveTab: {},
  browserShownPin: {},
  browserElsewhereTabs: {},
  browserVisitedTab: {},
  browserLiveTabs: {},
  browserDraftEnds: {},
  browserTabListAsks: {},
  browserClosedTabs: {},
  browserDevicePresets: {},
};
