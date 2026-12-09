type Claim = {
  readonly open: () => void;
};

const claims: Array<Claim> = [];

type ClaimParams = {
  readonly open: () => void;
};

const claim = ({ open }: ClaimParams): (() => void) => {
  const entry: Claim = { open };
  claims.push(entry);
  return () => {
    const index = claims.indexOf(entry);
    if (index !== -1) {
      claims.splice(index, 1);
    }
  };
};

const openTopmost = (): boolean => {
  const top = claims.at(-1);
  if (top === undefined) {
    return false;
  }
  top.open();
  return true;
};

export const findClaims = { claim, openTopmost };
