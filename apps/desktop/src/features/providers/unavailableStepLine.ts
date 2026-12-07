type Params = {
  readonly docsUrl: string;
};

export const unavailableStepLine = ({ docsUrl }: Params): string =>
  `Goodboy cannot run this step on this computer yet. Follow the steps in the docs: ${docsUrl}`;
