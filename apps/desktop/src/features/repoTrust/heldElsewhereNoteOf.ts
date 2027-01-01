import { folderNameOf } from '../../shared/utils/nativePath/folderNameOf';
import type { RepoInspection } from './types';

export type InspectedFolder = {
  readonly path: string;
  readonly inspection: RepoInspection;
};

type Params = {
  readonly folders: ReadonlyArray<InspectedFolder>;
};

export const heldElsewhereNoteOf = ({ folders }: Params): string | null => {
  const held = folders.filter(
    ({ inspection }) => inspection.hasHeldSkills || inspection.hasHeldAgents,
  );
  if (held.length === 0) {
    return null;
  }
  const hasAgents = held.some(({ inspection }) => inspection.hasHeldAgents);
  const what = hasAgents ? 'skills and subagents' : 'skills';
  const names = [...new Set(held.map(({ path }) => folderNameOf({ path })))].join(', ');
  const canTrust = held.some(({ inspection }) => !inspection.isOutside);
  const way = canTrust ? ' Trust it in Workspace, Rules, to use them.' : '';
  return `This turn also works in ${names}, whose ${what} aren't trusted, so ${what} are off for the whole turn.${way}`;
};
