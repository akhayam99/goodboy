import type { SliceDeps } from '../../slice-types';
import { addToolNeed } from './addToolNeed';
import { declineToolNeed } from './declineToolNeed';
import { dropToolNeedIds } from './dropToolNeedIds';
import { meetToolNeeds } from './meetToolNeeds';
import { markToolNeedOpen } from './markToolNeedOpen';

export const createToolNeedsSlice = ({ set, get }: SliceDeps) => ({
  addToolNeed: addToolNeed({ set }),
  markToolNeedOpen: markToolNeedOpen({ set }),
  dropToolNeedIds: dropToolNeedIds({ set }),
  declineToolNeed: declineToolNeed({ set, get }),
  meetToolNeeds: meetToolNeeds({ set, get }),
});
