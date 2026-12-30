import { onDemandActions } from '../../onDemandActions';
import type { SliceDeps } from '../../slice-types';
import { askMailDraft } from './askMailDraft';
import { changeMailDesk } from './changeMailDesk';
import { clearMailChat } from './clearMailChat';
import { connectMacMail } from './connectMacMail';
import { connectMailAccount } from './connectMailAccount';
import { disconnectMailAccount } from './disconnectMailAccount';
import { dismissMailConnected } from './dismissMailConnected';
import { dismissMailWelcome } from './dismissMailWelcome';
import { dropMailTurn } from './dropMailTurn';
import { eraseMailData } from './eraseMailData';
import { hideMail } from './hideMail';
import { keepMailConnect } from './keepMailConnect';
import { keepMailMarks } from './keepMailMarks';
import { leaveMail } from './leaveMail';
import { loadMail } from './loadMail';
import { loadMailAccounts } from './loadMailAccounts';
import { markMailRow } from './markMailRow';
import { noteMailOnScreen } from './noteMailOnScreen';
import { beginMailTurn } from './beginMailTurn';
import { sealMail } from './sealMail';
import { settleMailTurn } from './settleMailTurn';
import { showMailAccount } from './showMailAccount';
import { takeMailAsk } from './takeMailAsk';
import { undoMailMark } from './undoMailMark';
import { unhideMail } from './unhideMail';

export const createMailSlice = ({ set, get }: SliceDeps) => {
  const later = onDemandActions({
    get,
    title: "Couldn't read your mail",
    load: async () => (await import('./mailLookActions')).createMailLookActions({ set, get }),
  });
  return {
    loadMailAccounts: loadMailAccounts({ set, get }),
    connectMailAccount: connectMailAccount({ set, get }),
    connectMacMail: connectMacMail({ set, get }),
    disconnectMailAccount: disconnectMailAccount({ set, get }),
    keepMailConnect: keepMailConnect({ set }),
    keepMailMarks: keepMailMarks({ set, get }),
    dismissMailConnected: dismissMailConnected({ set }),
    dismissMailWelcome: dismissMailWelcome({ set }),
    showMailAccount: showMailAccount({ set, get }),
    leaveMail: leaveMail(),
    loadMail: loadMail({ set, get }),
    markMailRow: markMailRow({ set, get }),
    undoMailMark: undoMailMark({ set, get }),
    hideMail: hideMail({ set, get }),
    unhideMail: unhideMail({ set, get }),
    sealMail: sealMail({ set }),
    eraseMailData: eraseMailData({ set, get }),
    beginMailTurn: beginMailTurn({ set, get }),
    settleMailTurn: settleMailTurn({ set, get }),
    dropMailTurn: dropMailTurn({ set }),
    changeMailDesk: changeMailDesk({ set }),
    clearMailChat: clearMailChat({ set }),
    loadMailLook: later((actions) => actions.loadMailLook),
    askMailDraft: askMailDraft({ set }),
    takeMailAsk: takeMailAsk({ set, get }),
    noteMailOnScreen: noteMailOnScreen({ set }),
  };
};

export { mailInitialState } from './state';
