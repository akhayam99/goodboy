import type { ClosedLook } from '@goodboy/core/voice';
import type { WorkspaceId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import { isReadConnected } from './isReadConnected';
import { PRIVATE_READ_IDS } from './PRIVATE_READ_IDS';
import { PRIVATE_READS } from './PRIVATE_READS';
import type { PrivateReadId } from './privateReadTypes';

type Params = {
  readonly state: AppStore;
  readonly workspaceId: WorkspaceId | null;
  readonly openReads: ReadonlySet<PrivateReadId>;
};

const OFF = 'Off: call it, the app asks for a yes.';
const NOT_CONNECTED = 'Not connected: call it for why.';

export const closedLooksOf = ({
  state,
  workspaceId,
  openReads,
}: Params): ReadonlyArray<ClosedLook> =>
  PRIVATE_READ_IDS.flatMap((read) => {
    const { tools, about, consent } = PRIVATE_READS[read];
    const isConnected = isReadConnected({ read, state, workspaceId });
    if (isConnected && (consent === null || openReads.has(read))) {
      return [];
    }
    const note = `${about.replace('your', 'Their')}. ${isConnected ? OFF : NOT_CONNECTED}`;
    return tools.map((name, index) => ({ name, note: index === 0 ? note : null }));
  });
