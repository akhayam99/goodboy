import type { WorkspaceAudience } from '@goodboy/types';

type AudienceOption = {
  readonly value: WorkspaceAudience;
  readonly label: string;
};

export const AUDIENCE_OPTIONS = [
  { value: 'client', label: 'A client' },
  { value: 'team', label: 'A team' },
  { value: 'personal', label: 'Just you' },
] as const satisfies ReadonlyArray<AudienceOption>;
