// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { OFFERS, type SystemThing } from '../../shared/platform/offers';
import { productTexts } from './testing/productTexts';

const MAC_WORD =
  /\bMac\b|\bFinder\b|\b(?:your|the) keychain\b|\bKeychain\b|\bSystem Settings\b|\bthe Trash\b|\bThe Trash\b|\bTerminal\.app\b|\bmacOS\b(?! (?:and|or) Linux)/;
const ASKS_THE_SYSTEM = /isOffered\(|isWindows\(|currentPlatform\(|isMac \?/;

const NAMES_EVERY_SYSTEM: ReadonlySet<string> = new Set([
  'features/bug-report/reportContext/appPlatform.ts',
  'shared/utils/names.ts',
]);

const BEHIND: ReadonlyArray<Readonly<{ place: string; thing: SystemThing }>> = [
  { place: 'features/browser/', thing: 'browserPane' },
  { place: 'features/calendar/chip/transcribeChipCopy.ts', thing: 'transcripts' },
  { place: 'features/calendar/connect/', thing: 'systemCalendar' },
  { place: 'features/commands/map/browserClearSite.ts', thing: 'browserPageTools' },
  { place: 'features/companion/', thing: 'phone' },
  { place: 'features/mail/', thing: 'systemMail' },
  { place: 'features/meetings/meetingBarOf.ts', thing: 'transcripts' },
  { place: 'features/monitoring/', thing: 'monitoring' },
  { place: 'features/settings/callChipHelp.ts', thing: 'transcripts' },
  { place: 'features/settings/components/SettingsStudio/holdToTalkRow.ts', thing: 'fnKey' },
  { place: 'features/settings/guide/reloadPointOf.ts', thing: 'menuBar' },
  { place: 'features/settings/replyInCallsRow.ts', thing: 'replyVoice' },
  { place: 'features/voice/components/', thing: 'talking' },
  { place: 'features/voice/noticeCardOf.ts', thing: 'talking' },
  { place: 'features/voice/openMicrophoneSettings.ts', thing: 'talking' },
  { place: 'store/slices/mail/', thing: 'systemMail' },
];

type LineParams = {
  readonly line: string;
  readonly before: string;
};

const namesMac = ({ line, before }: LineParams): boolean =>
  MAC_WORD.test(line) && !ASKS_THE_SYSTEM.test(line) && !ASKS_THE_SYSTEM.test(before);

const macLines = (): ReadonlyArray<Readonly<{ path: string; line: string }>> =>
  productTexts()
    .filter(({ path }) => !path.startsWith('shared/platform/') && !NAMES_EVERY_SYSTEM.has(path))
    .flatMap(({ path, text }) => {
      const lines = text.split('\n');
      return lines
        .filter((line, index) =>
          namesMac({ line, before: lines.slice(Math.max(0, index - 2), index).join(' ') }),
        )
        .map((line) => ({ path, line: line.trim() }));
    });

describe('the words a person reads on Windows', () => {
  it('names a Mac only behind a thing Windows does not have', () => {
    const loose = macLines().filter(
      ({ path }) => !BEHIND.some(({ place }) => path.startsWith(place)),
    );

    expect(
      loose.map(({ path, line }) => `${path}: ${line}`),
      'Say computerWord(), filesPlace(), keyStoreWord() or cleanedPlace() from shared/platform.',
    ).toEqual([]);
  });

  it('keeps a Mac word only for a thing that is still missing on Windows', () => {
    expect(BEHIND.filter(({ thing }) => OFFERS[thing].win32)).toEqual([]);
  });

  it('drops a place that no longer names a Mac', () => {
    const lines = macLines();

    expect(BEHIND.filter(({ place }) => !lines.some(({ path }) => path.startsWith(place)))).toEqual(
      [],
    );
  });
});
