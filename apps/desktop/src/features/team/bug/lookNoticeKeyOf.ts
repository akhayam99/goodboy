import { teamThreadKeyOf } from '../../../store/slices/team/teamThreadKeyOf';
import type { TeamThreadParams } from '../../../store/slices/team/types';

type Params = TeamThreadParams;

export const lookNoticeKeyOf = ({ ...thread }: Params): string =>
  `team-look:${teamThreadKeyOf(thread)}`;
