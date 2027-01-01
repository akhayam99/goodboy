import type { BootstrapPhase, ProjectId, RemoteProbe } from '@goodboy/types';
import type { MoveToBootstrapResult } from './moveToBootstrap';
import type { PublishProjectParams, PublishResult } from './publishProject/publishTypes';
import type { BootstrapState } from './state';

type SetBootstrapPhaseParams = {
  readonly projectId: ProjectId;
  readonly patch: Partial<Omit<BootstrapPhase, 'updatedAt'>>;
};

type ProbeProjectRemoteParams = {
  readonly projectId: ProjectId;
};

export type BootstrapSlice = BootstrapState & {
  hydrateBootstrapPhases(): Promise<void>;
  setBootstrapPhase(params: SetBootstrapPhaseParams): Promise<BootstrapPhase>;
  probeProjectRemote(params: ProbeProjectRemoteParams): Promise<RemoteProbe>;
  publishProject(params: PublishProjectParams): Promise<PublishResult>;
  moveToBootstrap(params: ProbeProjectRemoteParams): Promise<MoveToBootstrapResult>;
  resumeBootstrapMove(params: ProbeProjectRemoteParams): Promise<MoveToBootstrapResult>;
  dismissBootstrapReport(params: ProbeProjectRemoteParams): void;
};
