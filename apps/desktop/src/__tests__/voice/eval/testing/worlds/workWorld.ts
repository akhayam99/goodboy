import type { WorldBuilder } from './caseWorld';
import { workBrowser } from './workBrowser';
import { workChats } from './workChats';
import { workConnections } from './workConnections';
import { workMails } from './workMails';
import { workMeetings } from './workMeetings';
import { workNotifications } from './workNotifications';
import { workPorts } from './workPorts';
import { workRecords } from './workRecords';
import { workReminders } from './workReminders';
import { workTasks } from './workTasks';
import { workWatches } from './workWatches';
import { workWorkspaces } from './workWorkspaces';

const BUILDERS: ReadonlyArray<WorldBuilder> = [
  workBrowser,
  workChats,
  workConnections,
  workMails,
  workMeetings,
  workNotifications,
  workPorts,
  workRecords,
  workReminders,
  workTasks,
  workWatches,
  workWorkspaces,
];

export const workWorld: WorldBuilder = (params) => {
  for (const builder of BUILDERS) {
    const world = builder(params);
    if (world !== null) {
      return world;
    }
  }
  return null;
};
