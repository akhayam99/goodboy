export type ExactGrant = Readonly<{
  tool: string;
  field: string;
  value: string;
}>;

export const EXACT_GRANT_PREFIX = 'exact:';

export const WHOLE_INPUT = '*';

export const exactGrantText = ({ tool, field, value }: ExactGrant): string =>
  `${EXACT_GRANT_PREFIX}${JSON.stringify({ tool, field, value })}`;
