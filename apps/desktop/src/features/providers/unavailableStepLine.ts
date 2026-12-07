type Params = {
  readonly docsUrl: string;
};

export const unavailableStepLine = ({ docsUrl }: Params): string =>
  `This step can't run on this computer yet. Follow the steps in the docs: ${docsUrl}`;
