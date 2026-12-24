import type { SliceDeps } from '../../slice-types';
import { answerAsk } from './answerAsk';
import { applyEvent } from './applyEvent';
import { cancelStart } from './cancelStart';
import { followWork } from './followWork';
import { lendTab } from './lendTab';
import { loadLends } from './loadLends';
import { moveStart } from './moveStart';
import { returnStart } from './returnStart';
import { startWork } from './startWork';
import { takeBackTab } from './takeBackTab';

export const createBrowserLendSlice = ({ set, get }: SliceDeps) => {
  return {
    loadBrowserLends: loadLends({ set, get }),
    applyBrowserLendEvent: applyEvent({ set, get }),
    lendBrowserTab: lendTab({ set, get }),
    answerBrowserAsk: answerAsk({ set, get }),
    takeBackBrowserTab: takeBackTab({ set, get }),
    startBrowserWork: startWork({ set, get }),
    moveBrowserStart: moveStart({ set, get }),
    returnBrowserStart: returnStart({ set, get }),
    cancelBrowserStart: cancelStart({ set, get }),
    followBrowserWork: followWork({ set, get }),
  };
};
