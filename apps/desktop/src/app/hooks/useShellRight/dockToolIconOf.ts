import type { IconGlyph } from '@goodboy/ui/icons';
import { RAIL_TOOLS } from '../../../features/session/components/SessionTools/sessionTools';

type Params = {
  readonly key: string;
};

export const dockToolIconOf = ({ key }: Params): IconGlyph | undefined =>
  RAIL_TOOLS.find((tool) => tool.pane === key)?.icon;
