type Params = {
  readonly provider: string;
};

const FIGMA_READ_PROVIDERS: ReadonlyArray<string> = ['anthropic', 'cursor', 'codex'];

export const canReadFigmaFrame = ({ provider }: Params): boolean =>
  FIGMA_READ_PROVIDERS.includes(provider);
