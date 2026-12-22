import type { Database, Statement } from '@goodboy/db';

export type DbFault = {
  readonly match: RegExp;
  readonly message?: string;
  readonly skip?: number;
};

type ArmedFault = {
  readonly match: RegExp;
  readonly message: string;
  remaining: number;
};

const BROKEN_STATEMENT = 'INSERT INTO story_fault_no_such_table (id) VALUES (1)';

export type DbHook = {
  readonly match: RegExp;
  readonly before: () => Promise<unknown>;
};

type SqlDelay = {
  readonly name: string;
  readonly ms: number;
};

const state: {
  db: Database | null;
  faults: ArmedFault[];
  hooks: DbHook[];
  delays: SqlDelay[];
} = {
  db: null,
  faults: [],
  hooks: [],
  delays: [],
};

export const openStorySqlite = async (): Promise<Database> => {
  const { makeMigratedTestDatabase } = await import('@goodboy/db/test-helpers');
  state.faults = [];
  state.hooks = [];
  state.delays = [];
  state.db = await makeMigratedTestDatabase();
  return state.db;
};

export const storySqlite = (): Database => {
  if (state.db === null) {
    throw new Error('storySqlite: call openStorySqlite() in beforeEach first');
  }
  return state.db;
};

export const delaySqliteReads = ({ name, ms }: SqlDelay): void => {
  state.delays.push({ name, ms });
};

type DelayParams = {
  readonly sql: string;
};

const runDelays = async ({ sql }: DelayParams): Promise<void> => {
  const waits = state.delays
    .filter((delay) => sql.includes(delay.name))
    .map((delay) => new Promise<void>((resolve) => setTimeout(resolve, delay.ms)));
  await Promise.all(waits);
};

export const injectDbFault = ({
  match,
  message = 'injected db fault',
  skip = 0,
}: DbFault): void => {
  state.faults.push({ match, message, remaining: skip });
};

export const armedDbFaults = (): number => state.faults.length;

export const injectDbHook = ({ match, before }: DbHook): void => {
  state.hooks.push({ match, before });
};

type HookParams = {
  readonly sql: string;
};

const runHookBefore = async ({ sql }: HookParams): Promise<void> => {
  const index = state.hooks.findIndex((hook) => hook.match.test(sql));
  const hook = state.hooks[index];
  if (hook === undefined) {
    return;
  }
  state.hooks.splice(index, 1);
  await hook.before();
};

const takeFault = (sql: string): ArmedFault | undefined => {
  const index = state.faults.findIndex((fault) => fault.match.test(sql));
  const fault = state.faults[index];
  if (fault === undefined) {
    return undefined;
  }
  if (fault.remaining > 0) {
    fault.remaining -= 1;
    return undefined;
  }
  state.faults.splice(index, 1);
  return fault;
};

const failOn = (sql: string): void => {
  const fault = takeFault(sql);
  if (fault !== undefined) {
    throw new Error(fault.message);
  }
};

const breakMatchingStatement = (statements: ReadonlyArray<Statement>): ReadonlyArray<Statement> => {
  const broken = statements.findIndex((statement) => {
    const fault = takeFault(statement.sql);
    return fault !== undefined;
  });
  if (broken === -1) {
    return statements;
  }
  return statements.map((statement, index) =>
    index === broken ? { sql: BROKEN_STATEMENT, params: [] } : statement,
  );
};

export const faultingSqliteDatabase: Database = {
  async exec(sql) {
    failOn(sql);
    await storySqlite().exec(sql);
  },
  async execute(sql, params) {
    await runHookBefore({ sql });
    failOn(sql);
    return storySqlite().execute(sql, params);
  },
  async select<T>(sql: string, params?: ReadonlyArray<unknown>) {
    await runDelays({ sql });
    failOn(sql);
    return storySqlite().select<T>(sql, params);
  },
  async transaction({ statements }) {
    return storySqlite().transaction({ statements: breakMatchingStatement(statements) });
  },
};

export const sqliteDbLibModuleMock = () => ({ tauriDatabase: faultingSqliteDatabase });

export const rowsOf = async <T extends Readonly<Record<string, unknown>>>({
  sql,
  params = [],
}: {
  readonly sql: string;
  readonly params?: ReadonlyArray<unknown>;
}): Promise<ReadonlyArray<T>> => storySqlite().select<T>(sql, params);
