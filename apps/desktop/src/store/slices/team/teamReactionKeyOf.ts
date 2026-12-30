import { teamThreadKeyOf } from './teamThreadKeyOf';
import type { TeamReactionParams } from './types';

export const teamReactionKeyOf = ({ messageTs, name, ...thread }: TeamReactionParams): string =>
  [teamThreadKeyOf(thread), messageTs, name].join(':');
