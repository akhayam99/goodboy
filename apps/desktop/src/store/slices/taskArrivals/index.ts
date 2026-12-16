import { markTasksSeen } from './markTasksSeen';
import { noteTaskRecords } from './noteTaskRecords';
import { noteTrackerFetch } from './noteTrackerFetch';
import { refreshTrackerItems } from './refreshTrackerItems';
import { retryTaskFeed } from './retryTaskFeed';
import type { SliceDeps } from '../../slice-types';

export const createTaskArrivalsSlice = ({ set, get }: SliceDeps) => {
  return {
    noteTaskRecords: noteTaskRecords({ set, get }),
    markTasksSeen: markTasksSeen({ set, get }),
    retryTaskFeed: retryTaskFeed({ set, get }),
    noteTrackerFetch: noteTrackerFetch({ set, get }),
    refreshTrackerItems: refreshTrackerItems({ set, get }),
  };
};
