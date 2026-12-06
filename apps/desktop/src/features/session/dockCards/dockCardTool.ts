import type { MountId, SessionId } from '@goodboy/types';

export type DockCardTool =
  | {
      readonly kind: 'pull-request';
      readonly sessionId: SessionId;
      readonly mountId: MountId;
    }
  | {
      readonly kind: 'terminal';
      readonly sessionId: SessionId;
      readonly cwd: string;
    };
