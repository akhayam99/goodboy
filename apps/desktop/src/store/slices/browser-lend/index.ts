import { onDemandActions } from '../../onDemandActions';
import type { SliceDeps } from '../../slice-types';
import { answerAsk } from './answerAsk';
import { applyEvent } from './applyEvent';
import { cancelStart } from './cancelStart';
import { followWork } from './followWork';
import { lendTab } from './lendTab';
import { loadLends } from './loadLends';
import { offerStart } from './offerStart';
import { takeBackTab } from './takeBackTab';

export const createBrowserLendSlice = ({ set, get }: SliceDeps) => {
  const later = onDemandActions({
    get,
    title: "Couldn't start the work in the browser",
    load: async () =>
      (await import('./browserStartActions')).createBrowserStartActions({ set, get }),
  });
  return {
    loadBrowserLends: loadLends({ set, get }),
    applyBrowserLendEvent: applyEvent({ set, get }),
    lendBrowserTab: lendTab({ set, get }),
    answerBrowserAsk: answerAsk({ set, get }),
    takeBackBrowserTab: takeBackTab({ set, get }),
    offerBrowserStart: offerStart({ set, get }),
    startBrowserWork: later((actions) => actions.startBrowserWork),
    moveBrowserStart: later((actions) => actions.moveBrowserStart),
    returnBrowserStart: later((actions) => actions.returnBrowserStart),
    cancelBrowserStart: cancelStart({ set, get }),
    followBrowserWork: followWork({ set, get }),
  };
};
