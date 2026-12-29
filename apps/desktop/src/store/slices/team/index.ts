import { onDemandActions } from '../../onDemandActions';
import type { SliceDeps } from '../../slice-types';
import { lookAtTeamAgain } from './lookAtTeamAgain';
import { writeTeamReply } from './writeTeamReply';

export const createTeamSlice = ({ set, get }: SliceDeps) => {
  const later = onDemandActions({
    get,
    title: "Couldn't open Team",
    load: async () => (await import('./teamActions')).createTeamActions({ set, get }),
  });
  return {
    startTeamFeed: later((actions) => actions.startTeamFeed),
    applySlackSnapshot: later((actions) => actions.applySlackSnapshot),
    loadTeamCameAt: later((actions) => actions.loadTeamCameAt),
    loadTeamMarks: later((actions) => actions.loadTeamMarks),
    tickTeam: later((actions) => actions.tickTeam),
    noteTeamFailure: later((actions) => actions.noteTeamFailure),
    markTeamRow: later((actions) => actions.markTeamRow),
    seeTeamRow: later((actions) => actions.seeTeamRow),
    undoTeamMark: later((actions) => actions.undoTeamMark),
    pressTeamReaction: later((actions) => actions.pressTeamReaction),
    sendTeamReply: later((actions) => actions.sendTeamReply),
    leaveTeamChannels: later((actions) => actions.leaveTeamChannels),
    quietTeamCalls: later((actions) => actions.quietTeamCalls),
    writeTeamReply: writeTeamReply({ set, get }),
    lookAtTeamAgain: lookAtTeamAgain({ set }),
  };
};

export { teamInitialState } from './state';
