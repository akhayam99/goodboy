import { ClipboardList, Link2, Rocket, type IconGlyph } from '@goodboy/ui/icons';
import type { TeamSheet } from './teamSheetTypes';

type TeamVerb = {
  readonly sheet: TeamSheet;
  readonly label: string;
  readonly icon: IconGlyph;
};

export const TEAM_VERBS: ReadonlyArray<TeamVerb> = [
  { sheet: 'task', label: 'Create a task', icon: ClipboardList },
  { sheet: 'session', label: 'Start a session', icon: Rocket },
  { sheet: 'link', label: 'Link to a session', icon: Link2 },
];
