import { FolderOpen, SquareArrowOutUpRight, type IconGlyph } from '@goodboy/ui/icons';
import { CONCEPT_ICONS } from '../../shared/components/conceptIcons';
import type { ExploreOpenAction } from './openAction';

type Params = {
  readonly action: ExploreOpenAction;
};

export const openIconOf = ({ action }: Params): IconGlyph => {
  if (action.isShownInFolder) {
    return FolderOpen;
  }
  return action.editor === null ? SquareArrowOutUpRight : CONCEPT_ICONS.editor;
};
