type Params = {
  readonly mountId: string | null;
  readonly projectId: string;
};

export const rebaseRequestKey = ({ mountId, projectId }: Params): string =>
  mountId == null ? `project:${projectId}` : `mount:${mountId}`;
