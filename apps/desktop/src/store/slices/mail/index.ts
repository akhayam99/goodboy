import type { SliceDeps } from '../../slice-types';
import { clearMailChat } from './clearMailChat';
import { connectMacMail } from './connectMacMail';
import { connectMailAccount } from './connectMailAccount';
import { disconnectMailAccount } from './disconnectMailAccount';
import { dismissMailConnected } from './dismissMailConnected';
import { dismissMailWelcome } from './dismissMailWelcome';
import { eraseMailData } from './eraseMailData';
import { hideMail } from './hideMail';
import { keepMailConnect } from './keepMailConnect';
import { keepMailMarks } from './keepMailMarks';
import { leaveMail } from './leaveMail';
import { loadMail } from './loadMail';
import { loadMailAccounts } from './loadMailAccounts';
import { markMailRow } from './markMailRow';
import { openMailTurn } from './openMailTurn';
import { sealMail } from './sealMail';
import { settleMailTurn } from './settleMailTurn';
import { showMailAccount } from './showMailAccount';
import { undoMailMark } from './undoMailMark';
import { unhideMail } from './unhideMail';

export const createMailSlice = ({ set, get }: SliceDeps) => ({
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
  openMailTurn: openMailTurn({ set, get }),
  settleMailTurn: settleMailTurn({ set, get }),
  clearMailChat: clearMailChat({ set }),
});

export { mailInitialState } from './state';
