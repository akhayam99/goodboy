import type { SliceDeps } from '../../slice-types';
import { connectMailAccount } from './connectMailAccount';
import { disconnectMailAccount } from './disconnectMailAccount';
import { eraseMailData } from './eraseMailData';
import { hideMail } from './hideMail';
import { loadMail } from './loadMail';
import { loadMailAccounts } from './loadMailAccounts';
import { markMailRow } from './markMailRow';
import { setMailWaiting } from './setMailWaiting';
import { setWorkspaceMailAccounts } from './setWorkspaceMailAccounts';
import { startMailCheck } from './startMailCheck';
import { undoMailMark } from './undoMailMark';
import { unhideMail } from './unhideMail';

export const createMailSlice = ({ set, get }: SliceDeps) => ({
  loadMailAccounts: loadMailAccounts({ set, get }),
  connectMailAccount: connectMailAccount({ set, get }),
  disconnectMailAccount: disconnectMailAccount({ set, get }),
  setWorkspaceMailAccounts: setWorkspaceMailAccounts({ set, get }),
  loadMail: loadMail({ set, get }),
  markMailRow: markMailRow({ set, get }),
  setMailWaiting: setMailWaiting({ set }),
  undoMailMark: undoMailMark({ set, get }),
  hideMail: hideMail({ set, get }),
  unhideMail: unhideMail({ set, get }),
  eraseMailData: eraseMailData({ set, get }),
  startMailCheck: startMailCheck({ set, get }),
});

export { mailInitialState } from './state';
