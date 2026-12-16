import { destinationOf } from '../../../shared/navigation/destinationOf';
import { openDestination } from '../../../shared/navigation/openDestination';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromDestination } from '../wrap/commandFromDestination';
import { OPENABLE_PLACE_IDS, type OpenablePlaceId } from './openablePlaceIds';

type PlaceArgs = {
  readonly place: OpenablePlaceId;
};

export const PLACE_OPEN: AnyVoiceCommand = commandFromDestination<PlaceArgs>({
  id: 'place.open',
  area: 'navigation',
  page: 'anywhere',
  args: { place: { kind: 'place', choices: OPENABLE_PLACE_IDS } },
  phrases: {
    it: ['apri il calendario', 'portami alle task', 'vai alla home'],
    en: ['open the calendar', 'show me the tasks', 'go home'],
  },
  pre: ({ args, state }) =>
    destinationOf({ id: args.place }).scope !== 'app' && state.currentWorkspaceId === null
      ? { reason: 'Open a workspace first.' }
      : null,
  describe: ({ args }) => `Open ${destinationOf({ id: args.place }).label}`,
  open: ({ args }) => openDestination({ id: args.place }),
  touched: ({ args }) => [{ kind: 'place', id: args.place }],
});
