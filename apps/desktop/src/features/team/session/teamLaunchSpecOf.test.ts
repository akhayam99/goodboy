// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { ADA, said, tsAt } from '../rows/testing/teamFixtures';
import type { TeamSpot } from '../view/teamSpotOf';
import { THREAD_WORDS } from '../work/testing/THREAD_WORDS';
import { teamLaunchSpecOf } from './teamLaunchSpecOf';

const PUBLIC: TeamSpot = {
  kind: 'public',
  name: 'payments-api',
  label: '#payments-api',
  isTalk: false,
};
const KEY = 'ghp_0123456789abcdefghijABCDEFGHIJ012345';

const specOf = (spot: TeamSpot, text = 'The refund is one cent short') =>
  teamLaunchSpecOf({
    thread: { channelId: 'C1', threadTs: tsAt({ at: 0 }) },
    spot,
    messages: [said({ at: 0, by: ADA, text })],
    words: THREAD_WORDS,
  });

describe('teamLaunchSpecOf', () => {
  it('carries the thread, its channel and the names of people into the session', () => {
    const spec = specOf(PUBLIC);

    expect(spec.linkedSessionId).toBeNull();
    expect(spec.externalTask).toMatchObject({
      provider: 'slack',
      externalId: `C1:${tsAt({ at: 0 })}`,
      title: 'The refund is one cent short',
    });
    expect(spec.briefSource?.body).toBe(spec.goalSeed);
    expect(spec.goalSeed).toBe(
      'Slack thread in #payments-api\n\nAda: The refund is one cent short',
    );
  });

  it.each([
    [{ ...PUBLIC, kind: 'private' }, '#payments-api', 'Slack thread'],
    [{ kind: 'direct', name: 'Ada', label: 'Ada', isTalk: true }, 'Ada', 'Slack messages'],
  ] as const)(
    'keeps private words in the goal only, and asks no brief for them',
    (spot, identifier, title) => {
      const { goalSeed, externalTask, briefSource, title: proposed } = specOf(spot);

      expect(briefSource).toBeNull();
      expect(externalTask).toMatchObject({ identifier, title });
      expect(JSON.stringify(externalTask)).not.toContain('refund');
      expect(proposed).toBe(title);
      expect(goalSeed).toBe(`${title}\n\nAda: The refund is one cent short`);
    },
  );

  it('covers a key in the goal, in the name of the task and in the brief', () => {
    expect(JSON.stringify(specOf(PUBLIC, `${KEY} is the key`))).not.toContain('ghp_');
    expect(JSON.stringify(specOf(PUBLIC, `${'word '.repeat(395)}${KEY}`))).not.toContain('ghp_');
  });

  it('covers a key whose own signs look like the marks of Slack', () => {
    const signs = 'a1b2'.repeat(4);
    const spec = specOf(PUBLIC, `glpat-_${signs}_-ab is the key`);

    expect(spec.externalTask?.title).toBe('[secret] is the key');
    expect(JSON.stringify(spec)).not.toContain(signs);
  });
});
