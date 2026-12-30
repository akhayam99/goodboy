type Params = {
  readonly path: string;
};

const SLASHED_DRIVE = /^\/[a-z](?:\/|$)/i;

export const isOnSlashedDrive = ({ path }: Params): boolean => SLASHED_DRIVE.test(path);
