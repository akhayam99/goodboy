import type { WorkspaceId } from '@goodboy/types';
import type { StudioPlace } from '../../../store/slices/navigation/studio';

export type TargetStudio = Extract<StudioPlace, { readonly kind: 'inbox' | 'team' }>;

export type StudioTarget = {
  readonly workspaceId: WorkspaceId;
  readonly studio: TargetStudio;
};
