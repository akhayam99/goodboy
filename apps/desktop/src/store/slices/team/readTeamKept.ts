import { listTeamAgentWrites, listTeamChannelReads, listTeamMarks } from '@goodboy/db';
import type { TeamPerson } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';
import type { TeamKept } from './state';

type Params = {
  readonly person: TeamPerson;
};

export const readTeamKept = async ({ person }: Params): Promise<TeamKept> => {
  const [marks, channelReads, agentWrites] = await Promise.all([
    listTeamMarks({ db: tauriDatabase, person }),
    listTeamChannelReads({ db: tauriDatabase, person }),
    listTeamAgentWrites({ db: tauriDatabase, person }),
  ]);
  return { marks, channelReads, agentWrites };
};
