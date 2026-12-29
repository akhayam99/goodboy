import type { SetFn } from '../../slice-types';

type Params = {
  readonly set: SetFn;
  readonly key: string;
  readonly isOn: boolean | null;
};

export const holdTeamReaction = ({ set, key, isOn }: Params): void => {
  set((state) => {
    const others = Object.fromEntries(
      Object.entries(state.teamReactions).filter(([held]) => held !== key),
    );
    return { teamReactions: isOn === null ? others : { ...others, [key]: isOn } };
  });
};
