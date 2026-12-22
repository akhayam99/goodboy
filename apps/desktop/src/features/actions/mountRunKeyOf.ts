type Params = {
  readonly sessionId: string;
  readonly mountId: string;
};

export const mountRunKeyOf = ({ sessionId, mountId }: Params): string =>
  `mount:${sessionId}:${mountId}`;
