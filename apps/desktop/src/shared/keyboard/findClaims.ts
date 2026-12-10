type Claim = {
  readonly open: () => void;
  readonly isFocused?: () => boolean;
};

const claims: Array<Claim> = [];

type ClaimParams = {
  readonly open: () => void;
  readonly isFocused?: () => boolean;
};

const claim = ({ open, isFocused }: ClaimParams): (() => void) => {
  const entry: Claim = { open, isFocused };
  claims.push(entry);
  return () => {
    const index = claims.indexOf(entry);
    if (index !== -1) {
      claims.splice(index, 1);
    }
  };
};

const openFocused = (): boolean => {
  const focused = [...claims].reverse().find((entry) => entry.isFocused?.() === true);
  if (focused === undefined) {
    return false;
  }
  focused.open();
  return true;
};

const openTopmost = (): boolean => {
  const top = [...claims].reverse().find((entry) => entry.isFocused === undefined);
  if (top === undefined) {
    return false;
  }
  top.open();
  return true;
};

export const findClaims = { claim, openFocused, openTopmost };
