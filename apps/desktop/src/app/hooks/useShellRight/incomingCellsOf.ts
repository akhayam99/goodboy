import type { DockGridCell } from '@goodboy/ui';
import { DRAWER_KINDS } from '../../../store/slices/drawer/drawerKinds';
import type { DrawerGridWidths, WorkspaceToolKind } from '../../../store/slices/drawer/state';
import { CONCEPT_ICONS } from '../../../shared/components/conceptIcons';
import { dockToolIconOf } from './dockToolIconOf';
import { dockToolLabelOf } from '../../../features/session/toolPlaces/dockToolLabelOf';

type Params = {
  readonly open: ReadonlyArray<string>;
  readonly widths: DrawerGridWidths;
};

const INCOMING_KINDS: ReadonlyArray<WorkspaceToolKind> = ['pull-request', 'terminal'];

export const incomingCellsOf = ({ open, widths }: Params): ReadonlyArray<DockGridCell> =>
  INCOMING_KINDS.filter((kind) => !open.includes(kind)).map((kind) => {
    const icon = kind === 'pull-request' ? CONCEPT_ICONS.pr : dockToolIconOf({ key: kind });
    return {
      key: kind,
      sizing: DRAWER_KINDS[kind].sizing,
      savedWidth: widths[kind],
      rowMin: DRAWER_KINDS[kind].rowMin,
      label: kind === 'pull-request' ? 'Pull request' : dockToolLabelOf({ key: kind }),
      ...(icon === undefined ? {} : { icon }),
    };
  });
