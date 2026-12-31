import type { SliceDeps } from '../../slice-types';
import { applySlackSnapshot } from './applySlackSnapshot';
import { forgetTeamWays } from './forgetTeamWays';
import { leaveTeamChannels } from './leaveTeamChannels';
import { loadTeamCameAt } from './loadTeamCameAt';
import { loadTeamMarks } from './loadTeamMarks';
import { markTeamRow } from './markTeamRow';
import { noteTeamFailure } from './noteTeamFailure';
import { noteTeamTask } from './noteTeamTask';
import { pressTeamReaction } from './pressTeamReaction';
import { putTeamDraft } from './putTeamDraft';
import { quietTeamCalls } from './quietTeamCalls';
import { seeTeamRow } from './seeTeamRow';
import { sendTeamReply } from './sendTeamReply';
import { startTeamFeed } from './startTeamFeed';
import { tickTeam } from './tickTeam';
import type { TeamWorkspaceParams } from './types';
import { undoTeamDraft } from './undoTeamDraft';
import { undoTeamMark } from './undoTeamMark';

export const createTeamActions = ({ set, get }: SliceDeps) => ({
  startTeamFeed: startTeamFeed({ set, get }),
  applySlackSnapshot: applySlackSnapshot({ set, get }),
  loadTeamCameAt: loadTeamCameAt({ set }),
  loadTeamMarks: loadTeamMarks({ set, get }),
  tickTeam: tickTeam({ set, get }),
  noteTeamFailure: noteTeamFailure({ set, get }),
  markTeamRow: markTeamRow({ set, get }),
  seeTeamRow: seeTeamRow({ set, get }),
  undoTeamMark: undoTeamMark({ set, get }),
  pressTeamReaction: pressTeamReaction({ set, get }),
  sendTeamReply: sendTeamReply({ set, get }),
  undoTeamDraft: undoTeamDraft({ set, get }),
  noteTeamTask: noteTeamTask({ set }),
  putTeamDraft: putTeamDraft({ set, get }),
  leaveTeamChannels: leaveTeamChannels({ get }),
  forgetTeamWays: forgetTeamWays({ set, get }),
  quietTeamCalls: ({ workspaceId }: TeamWorkspaceParams) => quietTeamCalls({ get, workspaceId }),
});
