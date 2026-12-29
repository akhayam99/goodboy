type Params = {
  readonly code: string | null;
};

type Refusal = {
  readonly code: string;
  readonly line: string;
};

const REFUSALS: ReadonlyArray<Refusal> = [
  {
    code: 'wsl_folder',
    line: "Goodboy can't work in WSL folders yet. Keep the project on a Windows disk.",
  },
  {
    code: 'network_folder',
    line: "Goodboy can't work on a network folder yet. Keep the project on this computer.",
  },
  {
    code: 'other_account',
    line: "Git doesn't trust this folder, because another Windows account owns it.",
  },
];

export const folderRefusalLineOf = ({ code }: Params): string | null =>
  REFUSALS.find((refusal) => refusal.code === code)?.line ?? null;
