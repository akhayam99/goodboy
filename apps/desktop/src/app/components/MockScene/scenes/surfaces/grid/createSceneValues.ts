type QueryArgs = {
  readonly sql?: unknown;
  readonly params?: unknown;
};

type AnswerParams = {
  readonly command: string;
  readonly payload: unknown;
};

type Params = {
  readonly sessionIds: () => ReadonlyArray<string>;
};

const argsOf = ({ payload }: Pick<AnswerParams, 'payload'>): QueryArgs =>
  typeof payload === 'object' && payload !== null ? payload : {};

export const createSceneValues = ({ sessionIds }: Params) => {
  const values = new Map<string, string>();
  return ({ command, payload }: AnswerParams): unknown => {
    if (command === 'db_transaction') {
      return { status: 'committed', results: [] };
    }
    const { sql, params } = argsOf({ payload });
    if (typeof sql !== 'string' || !Array.isArray(params)) {
      return null;
    }
    if (command === 'db_select' && sql.startsWith('SELECT id FROM sessions')) {
      return sessionIds().map((id) => ({ id }));
    }
    if (!sql.includes('workspace_values')) {
      return null;
    }
    const given = params.map(String);
    if (command === 'db_select') {
      const value = values.get(`${given[0]}/${given[1]}`);
      return value === undefined ? [] : [{ value }];
    }
    if (sql.startsWith('INSERT')) {
      const key = `${given[0]}/${given[1]}`;
      const isKept = sql.includes('DO NOTHING') && values.has(key);
      if (!isKept) {
        values.set(key, given[2] ?? '');
      }
      return { rowsAffected: isKept ? 0 : 1 };
    }
    if (sql.startsWith('UPDATE')) {
      const key = `${given[2]}/${given[3]}`;
      const isCurrent = values.get(key) === given[4];
      if (isCurrent) {
        values.set(key, given[0] ?? '');
      }
      return { rowsAffected: isCurrent ? 1 : 0 };
    }
    return null;
  };
};
