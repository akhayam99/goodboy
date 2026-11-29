export const MEETING_STACK_PX = 720;
export const MEETING_SIDE_PX = 232;

type Params = {
  readonly width: number | null;
};

export const isMeetingStackedOf = ({ width }: Params): boolean =>
  width !== null && width < MEETING_STACK_PX;
