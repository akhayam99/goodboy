type LaneIdParams = {
  readonly id: string;
};

export const spineLaneId = ({ id }: LaneIdParams): string => `spine-lane-${id}`;
