import { describe, expect, it } from 'vitest';
import { bugAnalysisOf } from './bugAnalysisOf';
import { bugTextOf } from './bugTextOf';
import { bugSessionSpecOf } from './bugSessionSpecOf';
import { ADA, said, tsAt } from '../rows/testing/teamFixtures';
import { teamLaunchSpecOf } from '../session/teamLaunchSpecOf';
import { threadMessageOf } from '../work/testing/threadMessageOf';
import { THREAD_WORDS } from '../work/testing/THREAD_WORDS';
import { aBugFinding } from './testing/aBugFinding';
import { pinTimeZone } from '../../../test/pinTimeZone';

pinTimeZone({ timeZone: 'UTC' });

describe('the analysis in a task or a goal', () => {
  it('has its own heading, the file with its last change, and no name of a person', () => {
    const text = bugAnalysisOf({ finding: aBugFinding() });
    expect(text.startsWith('Analysis:\n\nThe refund is rounded twice.')).toBe(true);
    expect(text).toContain('`ledger-core/src/refund.ts:12`, last changed Dec 15, 2025 in a1b2c3d');
    expect(text.split('\n\n')).toContain('Sure');
    expect(text).not.toContain('How sure');
    expect(text).not.toContain('Branch that was read');
    expect(text).not.toContain('Ada');
    expect(text).not.toContain('/repo/');
  });

  it('names the branch that was read', () => {
    const branches = [{ project: 'ledger-core', branch: 'ada/refund-parts' }];
    const finding = aBugFinding({ branches });
    const line = 'Branch that was read: ledger-core on ada/refund-parts';
    expect(bugAnalysisOf({ finding })).toContain(line);
    expect(bugTextOf({ finding })).toContain(line);
  });

  it('says what was looked at when there is no cause', () => {
    const finding = aBugFinding({ cause: null, sure: null, places: [], proof: null });
    expect(bugAnalysisOf({ finding })).toBe(
      'Analysis:\n\nNo cause found.\n\nLooked at: src/refund.ts',
    );
  });

  it('stands in the goal of a session with the link, and goes on without one', () => {
    const spec = teamLaunchSpecOf({
      thread: { channelId: 'C1', threadTs: tsAt({ at: 0 }) },
      spot: { kind: 'public', name: 'bugs', label: '#bugs', isTalk: false },
      messages: [
        threadMessageOf({ message: said({ at: 0, by: ADA, text: 'A refund loses a cent.' }) }),
      ],
      words: THREAD_WORDS,
    });
    const link = 'https://harborline.slack.com/archives/C1/p1';
    const goal = bugSessionSpecOf({ spec, analysis: 'Analysis:\n\nTwice.', permalink: link });
    expect(goal.goalSeed).toBe(`${spec.goalSeed}\n\nAnalysis:\n\nTwice.\n\nThe thread: ${link}`);
    const bare = bugSessionSpecOf({ spec, analysis: 'Analysis:\n\nTwice.', permalink: null });
    expect(bare.goalSeed).toBe(`${spec.goalSeed}\n\nAnalysis:\n\nTwice.`);
    expect(bare.briefSource).toBeNull();
  });
});
