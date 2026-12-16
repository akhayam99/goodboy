import type { AppStore } from '../../../store/store';

type Params = {
  readonly state: AppStore;
  readonly artifactId: string;
};

export const artifactTitleOf = ({ state, artifactId }: Params): string => {
  for (const session of state.sessions) {
    const found =
      (state.sessionArtifacts[session.id] ?? []).find((artifact) => artifact.id === artifactId) ??
      (state.sessionPlans[session.id] ?? []).find((plan) => plan.id === artifactId);
    if (found !== undefined) {
      return `"${found.title}"`;
    }
  }
  return 'the document';
};
