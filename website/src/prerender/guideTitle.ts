const TITLE_MAX = 60;
const SUFFIX = ' | Goodboy';

type Params = {
  readonly title: string;
};

export const guideTitle = ({ title }: Params) =>
  title.length + SUFFIX.length <= TITLE_MAX ? `${title}${SUFFIX}` : title;
