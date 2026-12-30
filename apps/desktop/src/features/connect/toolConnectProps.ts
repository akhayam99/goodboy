import type { WorkspaceId } from '@goodboy/types';
import type { SlackAct } from '../integrations/slack/slackRefusalTypes';
import type { ConnectNeed } from './connectNeed';

export type ToolConnectProps = {
  readonly workspaceId: WorkspaceId;
  readonly need: ConnectNeed;
  readonly act?: SlackAct;
  readonly why: string | null;
  readonly hasHead: boolean;
  readonly isFlat: boolean;
  readonly shouldTakeFocus: boolean;
  readonly onDone: () => void;
  readonly onClose: (() => void) | null;
};
