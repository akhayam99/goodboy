type Params = Readonly<{ folderName: string | null }>;

export const leaseLostMessage = ({ folderName }: Params): string =>
  `Another session took ${folderName ?? 'the folder'}. Retry.`;
