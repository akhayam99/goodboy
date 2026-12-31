type Params = { readonly key: string };

const SIGN = /[./-]/g;

export const taskKeyPatternOf = ({ key }: Params): RegExp =>
  new RegExp(
    `(?<![\\p{L}\\p{N}_#./-])${key.replace(SIGN, '[$&]')}(?![\\p{L}\\p{N}_-]|[.,:/]\\d)`,
    'giu',
  );
