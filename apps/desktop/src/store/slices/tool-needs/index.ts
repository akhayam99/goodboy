import type { SliceDeps } from '../../slice-types';
import { addToolNeed } from './addToolNeed';
import { closeToolNeed } from './closeToolNeed';
import { declineToolNeed } from './declineToolNeed';
import { meetToolNeeds } from './meetToolNeeds';

export const createToolNeedsSlice = ({ set, get }: SliceDeps) => ({
  addToolNeed: addToolNeed({ set }),
  closeToolNeed: closeToolNeed({ set }),
  declineToolNeed: declineToolNeed({ set, get }),
  meetToolNeeds: meetToolNeeds({ get }),
});
