import { ClipboardList, Link2, Rocket, ScanSearch, type IconGlyph } from '@goodboy/ui/icons';
import { LOOK_VERB } from '../../../bug/LOOK_VERB';
import type { TeamVerbKey } from './teamSheetTypes';

type TeamVerb = {
  readonly verb: TeamVerbKey;
  readonly label: string;
  readonly icon: IconGlyph;
};

export const TEAM_VERBS: ReadonlyArray<TeamVerb> = [
  { verb: 'look', label: LOOK_VERB, icon: ScanSearch },
  { verb: 'task', label: 'Create a task', icon: ClipboardList },
  { verb: 'session', label: 'Start a session', icon: Rocket },
  { verb: 'link', label: 'Link to a session', icon: Link2 },
];
