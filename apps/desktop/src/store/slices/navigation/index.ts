import { amendFocus } from './amendFocus';
import { back } from './back';
import { backInSession } from './backInSession';
import { closeSession } from './closeSession';
import { forward } from './forward';
import { goToHistory } from './goToHistory';
import { navigate } from './navigate';
import { restoreLocation } from './restoreLocation';
import { amendStudio, closeStudio } from './studioMoves';
import { up } from './up';
import { upTo } from './upTo';
import type { SliceDeps } from '../../slice-types';

export const createNavigationSlice = ({ set, get }: SliceDeps) => {
  return {
    navigate: navigate(set, get),
    back: back(set, get),
    backInSession: backInSession({ set, get }),
    closeSession: closeSession({ set, get }),
    forward: forward(set, get),
    goToHistory: goToHistory(set, get),
    up: up(set, get),
    upTo: upTo(set, get),
    amendFocus: amendFocus(set, get),
    amendStudio: amendStudio(set, get),
    closeStudio: closeStudio(set, get),
    restoreLocation: restoreLocation(set, get),
  };
};
