import type {
  BootstrapPhase,
  ClaudePermissionMode,
  ProjectId,
  RemoteProbe,
  Session,
} from '@goodboy/types';
import type { MoveToBootstrapResult } from './moveToBootstrap';
import type { PublishProjectParams, PublishResult } from './publishProject/publishTypes';
import type { NewProject } from './createNewProject';
import type { BootstrapState } from './state';

type CreateNewProjectParams = {
  readonly parentPath: string;
  readonly name: string;
  readonly defaultPermissionMode?: ClaudePermissionMode;
};

type SetBootstrapPhaseParams = {
  readonly projectId: ProjectId;
  readonly patch: Partial<Omit<BootstrapPhase, 'updatedAt'>>;
};

type EnsureFirstLapSessionParams = {
  readonly projectId: ProjectId;
};

type ProbeProjectRemoteParams = {
  readonly projectId: ProjectId;
};

export type BootstrapSlice = BootstrapState & {
  hydrateBootstrapPhases(): Promise<void>;
  setBootstrapPhase(params: SetBootstrapPhaseParams): Promise<BootstrapPhase>;
  createNewProject(params: CreateNewProjectParams): Promise<NewProject>;
  ensureFirstLapSession(params: EnsureFirstLapSessionParams): Promise<Session>;
  probeProjectRemote(params: ProbeProjectRemoteParams): Promise<RemoteProbe>;
  publishProject(params: PublishProjectParams): Promise<PublishResult>;
  moveToBootstrap(params: ProbeProjectRemoteParams): Promise<MoveToBootstrapResult>;
  resumeBootstrapMove(params: ProbeProjectRemoteParams): Promise<MoveToBootstrapResult>;
  dismissBootstrapReport(params: ProbeProjectRemoteParams): void;
};
