import { formatBytes } from '../../../shared/utils/formatBytes';

type Params = {
  readonly modelName: string;
  readonly sizeBytes: number;
};

export const modelDownloadLineOf = ({ modelName, sizeBytes }: Params): string =>
  `${modelName} is ${formatBytes({ bytes: sizeBytes })}, downloaded once from a Goodboy release on GitHub. The request carries nothing from your calls or notes. Nothing is captured while it downloads.`;
