import { beforeAll, describe, expect, it } from 'vitest';
import type { ProjectId, SearchQuery, SessionId } from '@goodboy/types';
import type { Database } from '../client';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import { SEARCH_WORLD, seedSearchWorld } from '../test-helpers/search-fixtures';
import { readSearchIndexStatus, searchIndex } from './search';

const QUERY: SearchQuery = {
  text: '',
  kinds: [],
  workspaceId: null,
  sessionId: null,
  projectIds: [],
  providers: [],
  statuses: [],
  after: null,
  before: null,
  archived: 'exclude',
  limit: 50,
};

type PlanRow = {
  readonly parent: number;
  readonly detail: string;
};

type PlanParams = {
  readonly db: Database;
  readonly query: Partial<SearchQuery>;
};

type Plan = {
  readonly all: ReadonlyArray<string>;
  readonly topLevel: ReadonlyArray<string>;
};

const planOf = async ({ db, query }: PlanParams): Promise<Plan> => {
  const statements: Array<{ readonly sql: string; readonly params: ReadonlyArray<unknown> }> = [];
  const recording: Database = {
    ...db,
    select: async <T>(sql: string, params: ReadonlyArray<unknown> = []) => {
      statements.push({ sql, params });
      return db.select<T>(sql, params);
    },
  };
  await searchIndex({ db: recording, query: { ...QUERY, ...query }, now: SEARCH_WORLD.now });
  const main = statements.find((statement) => statement.sql.startsWith('WITH d AS'));
  if (main === undefined) {
    throw new Error('searchIndex did not run its main query');
  }
  const rows = await db.select<PlanRow>(`EXPLAIN QUERY PLAN ${main.sql}`, main.params);
  return {
    all: rows.map((row) => row.detail),
    topLevel: rows.filter((row) => row.parent === 0).map((row) => row.detail),
  };
};

const isFullScan = (detail: string): boolean =>
  detail.startsWith('SCAN ') &&
  !detail.includes('USING INDEX') &&
  !detail.includes('VIRTUAL TABLE');

describe('search query plans', () => {
  let db: Database;

  beforeAll(async () => {
    db = await makeMigratedTestDatabase();
    await seedSearchWorld({ db });
  });

  it.each([
    { name: 'a rare word', query: { text: 'kestrel' } },
    {
      name: 'a rare word inside one project',
      query: { text: 'kestrel', projectIds: [SEARCH_WORLD.projectId as ProjectId] },
    },
    {
      name: 'a prefix scoped to one session and one kind',
      query: {
        text: 'pay',
        sessionId: SEARCH_WORLD.sessionId as SessionId,
        kinds: ['message'] as SearchQuery['kinds'],
      },
    },
  ])('walks the full text index, then reads documents by rowid for $name', async ({ query }) => {
    const plan = await planOf({ db, query });

    expect(plan.topLevel[0]).toMatch(/^SCAN search_index VIRTUAL TABLE INDEX/);
    expect(plan.topLevel).toContain(
      'SEARCH d USING INDEX sqlite_autoindex_search_docs_2 (fts_rowid=?)',
    );
    expect(plan.all.filter(isFullScan)).toEqual([]);
  });

  it('lists the newest documents through the occurred_at index without sorting', async () => {
    const plan = await planOf({ db, query: {} });

    expect(plan.topLevel[0]).toBe('SCAN d USING INDEX idx_search_docs_occurred');
    expect(plan.all.filter(isFullScan)).toEqual([]);
    expect(plan.topLevel).not.toContain('USE TEMP B-TREE FOR ORDER BY');
  });

  it('narrows a kind filter with the kind index instead of scanning every document', async () => {
    const plan = await planOf({ db, query: { kinds: ['message'] } });

    expect(plan.topLevel[0]).toBe('SEARCH d USING INDEX idx_search_docs_kind (kind=?)');
    expect(plan.all.filter(isFullScan)).toEqual([]);
  });

  it('joins every owner lookup by primary key', async () => {
    const plan = await planOf({ db, query: { text: 'kestrel' } });
    const joins = plan.topLevel.filter((detail) => detail.includes('LEFT-JOIN'));

    expect(joins.length).toBeGreaterThan(0);
    expect(joins.filter((detail) => !detail.includes('USING INDEX'))).toEqual([]);
  });
});

describe('the search index size', () => {
  it('reads the pages of the search tables only, not the whole file', async () => {
    const db = await makeMigratedTestDatabase();
    const statements: Array<string> = [];
    const recording: Database = {
      ...db,
      select: async <T>(sql: string, params: ReadonlyArray<unknown> = []) => {
        statements.push(sql);
        return db.select<T>(sql, params);
      },
    };

    await readSearchIndexStatus({ db: recording });
    const sizeSql = statements.find((sql) => sql.includes('FROM dbstat'));
    if (sizeSql === undefined) {
      throw new Error('readSearchIndexStatus did not read the index size');
    }
    const plan = await db.select<PlanRow>(`EXPLAIN QUERY PLAN ${sizeSql}`);
    const dbstatScans = plan.map((row) => row.detail).filter((detail) => detail.includes('dbstat'));

    expect(dbstatScans.length).toBeGreaterThan(0);
    expect(dbstatScans.every((detail) => !detail.includes('INDEX 0x0'))).toBe(true);
  });
});
