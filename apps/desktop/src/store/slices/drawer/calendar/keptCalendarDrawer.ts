import type { StudioPlace } from '../../navigation/studio';
import type { OpenDrawer } from '../state';
import { isCalendarDrawer } from './isCalendarDrawer';

type Params = {
  readonly drawer: OpenDrawer | null;
  readonly studio: StudioPlace | null;
};

export const keptCalendarDrawer = ({ drawer, studio }: Params): OpenDrawer | null =>
  drawer !== null && studio?.kind === 'calendar' && isCalendarDrawer({ entry: drawer })
    ? drawer
    : null;
