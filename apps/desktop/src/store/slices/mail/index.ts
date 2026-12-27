import type { SliceDeps } from '../../slice-types';
import { connectMacMail } from './connectMacMail';
import { connectMailAccount } from './connectMailAccount';
import { disconnectMailAccount } from './disconnectMailAccount';
import { dismissMailWelcome } from './dismissMailWelcome';
import { eraseMailData } from './eraseMailData';
import { hideMail } from './hideMail';
import { loadMail } from './loadMail';
import { loadMailAccounts } from './loadMailAccounts';
import { markMailRow } from './markMailRow';
import { setWorkspaceMailAccounts } from './setWorkspaceMailAccounts';
import { startMailCheck } from './startMailCheck';
import { undoMailMark } from './undoMailMark';
import { unhideMail } from './unhideMail';

export const createMailSlice = ({ set, get }: SliceDeps) => ({
  loadMailAccounts: loadMailAccounts({ set, get }),
  connectMailAccount: connectMailAccount({ set, get }),
  connectMacMail: connectMacMail({ set, get }),
  disconnectMailAccount: disconnectMailAccount({ set, get }),
  dismissMailWelcome: dismissMailWelcome({ set }),
  setWorkspaceMailAccounts: setWorkspaceMailAccounts({ set, get }),
  loadMail: loadMail({ set, get }),
  markMailRow: markMailRow({ set, get }),
  undoMailMark: undoMailMark({ set, get }),
  hideMail: hideMail({ set, get }),
  unhideMail: unhideMail({ set, get }),
  eraseMailData: eraseMailData({ set, get }),
  startMailCheck: startMailCheck({ set, get }),
});

export { mailInitialState } from './state';
