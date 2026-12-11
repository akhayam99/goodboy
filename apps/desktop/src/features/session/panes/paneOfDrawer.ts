import { DRAWER_KINDS } from '../../../store/slices/drawer/drawerKinds';
import type { OpenDrawer } from '../../../store/slices/drawer/state';
import type { ClusterPane } from './clusterPane';

type Params = {
  readonly drawer: OpenDrawer;
};

export const paneOfDrawer = ({ drawer }: Params): ClusterPane | null =>
  DRAWER_KINDS[drawer.kind].pane;
