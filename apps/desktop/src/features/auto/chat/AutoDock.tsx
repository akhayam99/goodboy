import type { Agent, SessionId } from '@goodboy/types';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import { AutoDockAttachments } from './AutoDockAttachments';
import { AutoDockLive } from './AutoDockLive';
import { AutoDockNotes } from './AutoDockNotes';
import type { AutoTreeActions } from './useAutoTreeActions';

type Props = {
  readonly sessionId: SessionId;
  readonly view: AutoTreeView;
  readonly rootAgent: Agent;
  readonly actions: AutoTreeActions;
  readonly isInStrip?: boolean;
};

export const AutoDock = ({ sessionId, view, rootAgent, actions, isInStrip = false }: Props) => (
  <div data-auto-dock="" data-dock-row="" className="flex min-w-0 flex-col gap-2 empty:hidden">
    <AutoDockNotes sessionId={sessionId} isUpdatedHidden={isInStrip} />
    <AutoDockAttachments sessionId={sessionId} view={view} />
    <AutoDockLive sessionId={sessionId} view={view} rootAgent={rootAgent} actions={actions} />
  </div>
);
