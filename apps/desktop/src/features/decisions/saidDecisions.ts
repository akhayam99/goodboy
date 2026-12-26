type ClaimParams = {
  readonly scope: string;
  readonly id: string;
};

type ScopeParams = {
  readonly scope: string;
};

const said = new Set<string>();
const saidAtByScope = new Map<string, number>();

const JUST_NOW_MS = 1500;

export const saidDecisions = {
  claim: ({ scope, id }: ClaimParams): boolean => {
    const key = `${scope}:${id}`;
    if (said.has(key)) {
      return false;
    }
    said.add(key);
    saidAtByScope.set(scope, Date.now());
    return true;
  },
  wasJustSaid: ({ scope }: ScopeParams): boolean =>
    Date.now() - (saidAtByScope.get(scope) ?? 0) < JUST_NOW_MS,
  reset: (): void => {
    said.clear();
    saidAtByScope.clear();
  },
};
