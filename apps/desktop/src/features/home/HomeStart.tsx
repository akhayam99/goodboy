import type { WorkspaceId } from '@goodboy/types';
import { SessionKickoff } from '../session/startSurfaces';

type Props = {
  readonly workspaceId: WorkspaceId;
};

export const HomeStart = ({ workspaceId }: Props) => (
  <section aria-label="Start the next thing" data-home-start="" className="min-w-0">
    <SessionKickoff key={workspaceId} workspaceId={workspaceId} />
  </section>
);
