import type { SliceDeps } from '../../slice-types';
import { answerAsk } from './answerAsk';
import { applyEvent } from './applyEvent';
import { cancelStart } from './cancelStart';
import { dismissLend } from './dismissLend';
import { followWork } from './followWork';
import { lendTab } from './lendTab';
import { letAct } from './letAct';
import { loadLends } from './loadLends';
import { startWork } from './startWork';
import { takeBackTab } from './takeBackTab';

export const createBrowserLendSlice = ({ set, get }: SliceDeps) => {
  return {
    loadBrowserLends: loadLends({ set, get }),
    applyBrowserLendEvent: applyEvent({ set, get }),
    lendBrowserTab: lendTab({ set, get }),
    letBrowserTabAct: letAct({ set, get }),
    answerBrowserAsk: answerAsk({ set, get }),
    takeBackBrowserTab: takeBackTab({ set, get }),
    dismissBrowserLend: dismissLend({ set, get }),
    startBrowserWork: startWork({ set, get }),
    cancelBrowserStart: cancelStart({ set, get }),
    followBrowserWork: followWork({ set, get }),
  };
};
