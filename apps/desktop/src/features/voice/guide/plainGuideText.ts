type Params = {
  readonly markdown: string;
};

export const plainGuideText = ({ markdown }: Params): string =>
  markdown
    .replaceAll('**', '')
    .replaceAll('`', '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
