import { onDemandActions } from '../../onDemandActions';
import type { SliceDeps } from '../../slice-types';
import { askTeamDraft } from './askTeamDraft';
import { beginTeamTurn } from './beginTeamTurn';
import { clearTeamChat } from './clearTeamChat';
import { dropTeamTurn } from './dropTeamTurn';
import { lookAtTeamAgain } from './lookAtTeamAgain';
import { noteTeamOnScreen } from './noteTeamOnScreen';
import { putTeamAside } from './putTeamAside';
import { settleTeamTurn } from './settleTeamTurn';
import { takeTeamAsk } from './takeTeamAsk';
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
    undoTeamDraft: later((actions) => actions.undoTeamDraft),
    noteTeamTask: later((actions) => actions.noteTeamTask),
    putTeamDraft: later((actions) => actions.putTeamDraft),
    leaveTeamChannels: later((actions) => actions.leaveTeamChannels),
    forgetTeamWays: later((actions) => actions.forgetTeamWays),
    quietTeamCalls: later((actions) => actions.quietTeamCalls),
    writeTeamReply: writeTeamReply({ set, get }),
    beginTeamTurn: beginTeamTurn({ set, get }),
    settleTeamTurn: settleTeamTurn({ set }),
    dropTeamTurn: dropTeamTurn({ set }),
    clearTeamChat: clearTeamChat({ set }),
    putTeamAside: putTeamAside({ set }),
    lookAtTeamAgain: lookAtTeamAgain({ set }),
    askTeamDraft: askTeamDraft({ set }),
    takeTeamAsk: takeTeamAsk({ set, get }),
    noteTeamOnScreen: noteTeamOnScreen({ set }),
  };
};

export { teamInitialState } from './state';
