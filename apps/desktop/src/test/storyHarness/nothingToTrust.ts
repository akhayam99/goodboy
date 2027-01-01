import type { RepoInspection } from '../../features/repoTrust/types';

export const NOTHING_TO_TRUST: RepoInspection = {
  repoKey: '',
  state: 'none',
  files: [],
  digest: null,
  digestBeforeSkills: null,
  isOutside: false,
  isTextHeld: false,
  hasHeldSkills: false,
  hasHeldAgents: false,
};
