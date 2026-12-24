type Params = {
  readonly title: string;
};

export const guideRowLabelOf = ({ title }: Params): string => `Guide: ${title}`;
