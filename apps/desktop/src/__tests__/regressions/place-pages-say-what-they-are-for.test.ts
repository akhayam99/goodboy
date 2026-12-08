// @vitest-environment node
import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { RAIL_ORDER, type RailPlaceId } from '../../shared/navigation/destinations';

const SRC = join(__dirname, '..', '..');

const PLACE_PAGES = {
  home: 'features/home/HomePage/index.tsx',
  board: 'features/workspace/components/StageBoard/SessionsHeader.tsx',
  inbox: 'features/inbox/components/InboxStudio/index.tsx',
  chat: 'features/workspace-chat/components/ChatRoom/ChatHeader.tsx',
  calendar: 'features/calendar/components/CalendarPage/index.tsx',
  workflows: 'features/workflows/components/WorkflowsPanel/index.tsx',
  impact: 'features/impact/components/ImpactStudio/index.tsx',
  connections: 'features/connections/components/ConnectionsIndex/index.tsx',
  settings: 'features/settings/components/SettingsStudio/SettingsRail.tsx',
  help: 'app/components/HelpStudio/HelpRailHeader.tsx',
} as const satisfies Record<(typeof RAIL_ORDER)[number], string>;

type PageParams = {
  readonly place: RailPlaceId & keyof typeof PLACE_PAGES;
};

const sourceOf = ({ place }: PageParams): string =>
  readFileSync(join(SRC, PLACE_PAGES[place]), 'utf8');

const WITHOUT_MEANING: Readonly<Partial<Record<RailPlaceId, string>>> = {
  calendar:
    'the head is one row and the grid is the page; the Guide chapter is reached through Help',
};

describe('every place page says what it is for', () => {
  it.each(RAIL_ORDER.filter((place) => WITHOUT_MEANING[place] === undefined))(
    '%s draws its meaning and opens its Guide chapter',
    (place) => {
      const source = sourceOf({ place });

      expect(source).toContain(`<PlaceMeaning place="${place}" onOpenGuide={openPlaceChapter} />`);
    },
  );

  it('keeps the calendar head to one row', () => {
    expect(sourceOf({ place: 'calendar' })).not.toContain('<PlaceMeaning');
  });
});
