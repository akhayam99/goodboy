import type { ProviderPlatform } from '@goodboy/types';

export type SystemThing =
  | 'agentsInBrowser'
  | 'browserPageTools'
  | 'browserPane'
  | 'desktopGlass'
  | 'fnKey'
  | 'folderPrivacy'
  | 'iconNumber'
  | 'menuBar'
  | 'monitoring'
  | 'phone'
  | 'replyVoice'
  | 'runningWithNoWindow'
  | 'systemCalendar'
  | 'systemContacts'
  | 'systemMail'
  | 'talking'
  | 'transcripts'
  | 'trash';

type Offer = Readonly<Record<ProviderPlatform, boolean>>;

const NOT_ON_WINDOWS = { darwin: true, linux: true, win32: false } as const satisfies Offer;
const MAC_ONLY = { darwin: true, linux: false, win32: false } as const satisfies Offer;

export const OFFERS = {
  agentsInBrowser: MAC_ONLY,
  browserPageTools: MAC_ONLY,
  browserPane: NOT_ON_WINDOWS,
  desktopGlass: MAC_ONLY,
  fnKey: MAC_ONLY,
  folderPrivacy: MAC_ONLY,
  iconNumber: NOT_ON_WINDOWS,
  menuBar: NOT_ON_WINDOWS,
  monitoring: NOT_ON_WINDOWS,
  phone: NOT_ON_WINDOWS,
  replyVoice: NOT_ON_WINDOWS,
  runningWithNoWindow: MAC_ONLY,
  systemCalendar: MAC_ONLY,
  systemContacts: MAC_ONLY,
  systemMail: MAC_ONLY,
  talking: NOT_ON_WINDOWS,
  transcripts: NOT_ON_WINDOWS,
  trash: NOT_ON_WINDOWS,
} as const satisfies Readonly<Record<SystemThing, Offer>>;
