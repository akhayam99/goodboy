export type LedgerFile = {
  readonly path: string;
  readonly kind: 'json' | 'allowed';
};

export type OwnerException = {
  readonly rule: string;
  readonly file: string;
  readonly count: number;
};

export const discoverFiles: () => ReadonlyArray<LedgerFile>;

export const parseExceptions: (params: { readonly text: string }) => ReadonlyArray<OwnerException>;

export const findGrowth: (params: {
  readonly files: ReadonlyArray<LedgerFile>;
  readonly readBase: (params: { readonly path: string }) => string | null;
  readonly readHead: (params: { readonly path: string }) => string | null;
  readonly exceptions: ReadonlyArray<OwnerException>;
}) => ReadonlyArray<string>;
