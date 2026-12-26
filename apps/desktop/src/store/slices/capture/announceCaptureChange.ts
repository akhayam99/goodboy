import type { WorkspaceId } from '@goodboy/types';
import { announceDataChanged } from '../../../shared/lib/dataChanged';
import { captureWrites } from './captureWrites';

type Params = {
  readonly workspaceId: WorkspaceId;
};

export const announceCaptureChange = ({ workspaceId }: Params): void => {
  captureWrites.loads.cancel({ key: captureWrites.entriesKey({ workspaceId }) });
  announceDataChanged({ change: { kind: 'workspace', key: 'notes', workspaceId } }).catch(
    (error: unknown) => console.warn('telling the other windows failed', error),
  );
};
