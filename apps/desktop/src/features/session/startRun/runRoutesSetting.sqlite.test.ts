import { beforeEach, describe, expect, it } from 'vitest';
import { getSetting, insertSettingIfAbsent } from '@goodboy/db';
import {
  brandId,
  parseWorkflowRules,
  type AgentId,
  type RunRoute,
  type SessionId,
} from '@goodboy/types';
import { openStorySqlite, storySqlite } from '../../../store/storyHarness';
import { parseRunRoutes, runRoutesKey, writeRunRoute } from './runRoutesSetting';

const SESSION = brandId<SessionId>({ value: 'session-harborline' });
const FIRST = brandId<AgentId>({ value: 'agent-ledger-core' });
const SECOND = brandId<AgentId>({ value: 'agent-notify-relay' });

const LEAD: RunRoute = {
  shape: 'lead',
  row: 6,
  presetName: null,
  closeness: null,
  choice: 'Agent · Auto agent',
  why: 'Not sure yet: an Auto agent first',
};

const QUESTION: RunRoute = { ...LEAD, row: 5, why: 'A question or a check, and no preset fits' };

const readRoutes = async (): Promise<unknown> =>
  JSON.parse((await getSetting(storySqlite(), runRoutesKey({ sessionId: SESSION }))) ?? '{}');

beforeEach(async () => {
  await openStorySqlite();
});

describe('the route of each run, kept in the settings table', () => {
  it('keeps both routes when two windows start a run at once', async () => {
    await Promise.all([
      writeRunRoute({ db: storySqlite(), sessionId: SESSION, agentId: FIRST, route: LEAD }),
      writeRunRoute({ db: storySqlite(), sessionId: SESSION, agentId: SECOND, route: QUESTION }),
    ]);

    expect(await readRoutes()).toEqual({ [FIRST]: LEAD, [SECOND]: QUESTION });
  });

  it('drops an entry it cannot read when it writes the next route', async () => {
    await insertSettingIfAbsent({
      db: storySqlite(),
      key: runRoutesKey({ sessionId: SESSION }),
      value: '{"agent-ledger-core":{"shape":"wizard"}}',
    });

    await writeRunRoute({ db: storySqlite(), sessionId: SESSION, agentId: SECOND, route: LEAD });

    expect(await readRoutes()).toEqual({ [SECOND]: LEAD });
  });

  it('opens a route saved with a role as a Lead route, and writes it back without the role', async () => {
    const stored = {
      [FIRST]: {
        shape: 'lead',
        row: 1,
        presetName: null,
        closeness: null,
        choice: 'Agent · Scout',
        why: 'You asked for a Scout',
        ask: 'List the pages',
        role: 'scout',
      },
    };
    await insertSettingIfAbsent({
      db: storySqlite(),
      key: runRoutesKey({ sessionId: SESSION }),
      value: JSON.stringify(stored),
    });

    const read = parseRunRoutes({ raw: JSON.stringify(stored) })[FIRST];

    expect(read).toEqual({
      shape: 'lead',
      row: 1,
      presetName: null,
      closeness: null,
      choice: 'Lead',
      why: 'You asked for a Scout',
      ask: 'List the pages',
    });
    expect(read).not.toHaveProperty('role');
    await writeRunRoute({ db: storySqlite(), sessionId: SESSION, agentId: SECOND, route: LEAD });
    const written = await readRoutes();
    expect(written).toMatchObject({ [SECOND]: LEAD, [FIRST]: { shape: 'lead', choice: 'Lead' } });
    expect(JSON.stringify(written)).not.toContain('"role"');
  });

  it.each(['plan', 'orchestrated'])(
    'opens a route saved with the shape %s as a Lead route, and writes it back as a Lead',
    async (shape) => {
      const stored = {
        [FIRST]: {
          shape,
          row: 2,
          presetName: null,
          closeness: null,
          choice: 'Orchestrated',
          why: 'You picked it',
          ask: 'List the pages',
        },
      };
      await insertSettingIfAbsent({
        db: storySqlite(),
        key: runRoutesKey({ sessionId: SESSION }),
        value: JSON.stringify(stored),
      });

      expect(parseRunRoutes({ raw: JSON.stringify(stored) })[FIRST]).toEqual({
        shape: 'lead',
        row: 2,
        presetName: null,
        closeness: null,
        choice: 'Lead',
        why: 'You picked it',
        ask: 'List the pages',
      });
      await writeRunRoute({ db: storySqlite(), sessionId: SESSION, agentId: SECOND, route: LEAD });
      expect(await readRoutes()).toMatchObject({
        [SECOND]: LEAD,
        [FIRST]: { shape: 'lead', choice: 'Lead' },
      });
    },
  );

  it('still drops a route with a shape nobody wrote', () => {
    const stored = { [FIRST]: { shape: 'wizard', row: 1, choice: 'Lead', why: 'x' } };

    expect(parseRunRoutes({ raw: JSON.stringify(stored) })).toEqual({});
  });

  it('reads the route of a plan back from its run rules', () => {
    const rules = parseWorkflowRules({
      value: JSON.parse(JSON.stringify({ autonomy: 4, guidanceRoles: [], route: QUESTION })),
    });

    expect(rules?.route).toEqual(QUESTION);
  });
});
