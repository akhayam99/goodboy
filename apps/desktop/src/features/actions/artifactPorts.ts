export type ArtifactPortId =
  | 'runPlan'
  | 'runAgain'
  | 'restore'
  | 'edit'
  | 'regenerate'
  | 'newVariant'
  | 'copySource'
  | 'saveSource'
  | 'openInBrowser'
  | 'showInFinder'
  | 'delete';

export type ArtifactPort = {
  readonly run: () => void | Promise<void>;
  readonly label?: string;
  readonly description?: string | null;
  readonly blockedReason?: string | null;
  readonly isBusy?: boolean;
};

export type ArtifactPorts = Readonly<Partial<Record<ArtifactPortId, ArtifactPort>>>;
