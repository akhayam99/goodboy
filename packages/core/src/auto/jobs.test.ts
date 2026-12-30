import { describe, expect, it } from 'vitest';
import { jobBriefOf, jobExpectedOf, jobsMenuOf } from './jobBrief';
import {
  AUTO_JOBS,
  AUTO_MARKER_LINES,
  AUTO_PERMISSION_SETS,
  JOBS,
  autoJobOfName,
  canJobEmitMarker,
  markersOfJob,
} from './jobs';
import { composeDelegationKickoff } from './kickoff';
import { nearestAutoDelegationRole } from './roles';

const THIRTEEN_NAMES = [...AUTO_JOBS, 'reader', 'builder', 'rewriter'] as const;

describe('the JOBS table', () => {
  it('holds ten jobs, each on one of the four permission sets', () => {
    expect(AUTO_JOBS).toHaveLength(10);
    expect(AUTO_PERMISSION_SETS).toEqual(['read', 'text', 'write', 'history']);
    for (const job of AUTO_JOBS) {
      expect(AUTO_PERMISSION_SETS).toContain(JOBS[job].set);
    }
  });

  it('starts every one of the 13 names as its job', () => {
    const jobs = THIRTEEN_NAMES.map((name) => autoJobOfName({ name }));
    expect(jobs).toEqual([...AUTO_JOBS, 'scout', 'implementer', 'git']);
  });

  it('answers null for a name that is not one of the 13', () => {
    for (const name of ['developer', 'Scout', '', 'constructor', '__proto__', 3, null]) {
      expect(autoJobOfName({ name })).toBeNull();
    }
  });

  it('puts every alias on a job through the nearest name', () => {
    for (const word of ['developer', 'debugger', 'qa', 'cifixer', 'history', 'architect']) {
      expect(AUTO_JOBS).toContain(nearestAutoDelegationRole({ role: word }));
    }
    expect(nearestAutoDelegationRole({ role: 'implemnter' })).toBe('implementer');
  });

  it('lets only the text and history sets emit a marker', () => {
    for (const job of AUTO_JOBS) {
      const markers = markersOfJob({ job });
      expect(markers.length > 0, job).toBe(JOBS[job].set === 'text' || JOBS[job].set === 'history');
    }
    expect(markersOfJob({ job: 'scribe' })).toEqual(['comment', 'reply', 'resolve']);
    expect(markersOfJob({ job: 'git' })).toEqual([
      'retarget',
      'close',
      'deleteBranch',
      'renameBranch',
      'dropArea',
    ]);
  });

  it('lets the git job close, retarget and delete and the scribe only write text', () => {
    for (const kind of ['retarget', 'close', 'deleteBranch', 'renameBranch', 'dropArea'] as const) {
      expect(canJobEmitMarker({ job: 'git', kind })).toBe(true);
      expect(canJobEmitMarker({ job: 'scribe', kind })).toBe(false);
      expect(canJobEmitMarker({ job: 'implementer', kind })).toBe(false);
    }
    for (const kind of ['comment', 'reply', 'resolve'] as const) {
      expect(canJobEmitMarker({ job: 'scribe', kind })).toBe(true);
      expect(canJobEmitMarker({ job: 'git', kind })).toBe(false);
    }
  });

  it('asks for an artifact from the four reading jobs only', () => {
    for (const job of AUTO_JOBS) {
      expect(JOBS[job].artifact !== null, job).toBe(JOBS[job].set === 'read');
    }
  });
});

describe('the brief of a job', () => {
  it('equals the row: the job, its area, what is yours and what is not', () => {
    for (const job of AUTO_JOBS) {
      const brief = jobBriefOf({ job, area: 'payments-api', isWindows: false });
      expect(brief).toContain(`Job: ${job} in payments-api. Yours: ${JOBS[job].yours}.`);
      expect(brief).toContain(`Not yours: ${JOBS[job].notYours}.`);
      for (const crossing of JOBS[job].crossings) {
        expect(brief).toContain(`${crossing.need} to ${crossing.job}`);
      }
    }
  });

  it('never makes a child fail when the work is not its own', () => {
    for (const job of AUTO_JOBS) {
      const brief = jobBriefOf({ job, area: null, isWindows: false });
      expect(brief).toContain('do not do it and do not fail');
      expect(brief).toContain('needs="role:<job>"');
      expect(brief).not.toContain('agent run');
    }
  });

  it('forbids every job from starting a desktop app', () => {
    for (const job of AUTO_JOBS) {
      expect(jobBriefOf({ job, area: null, isWindows: false })).toContain(
        'Never start a desktop app: no `open -a`',
      );
    }
  });

  it('tells the git job to run history and branch commands in its own shell', () => {
    const brief = jobBriefOf({ job: 'git', area: null, isWindows: false });
    expect(brief).toContain('You run every history and branch command yourself in your shell');
    expect(brief).not.toMatch(/no shell|hand it|hand the/i);
  });

  it('prints the marker lines the job may emit and no other', () => {
    for (const job of AUTO_JOBS) {
      const expected = jobExpectedOf({ role: job, isWindows: false });
      for (const [kind, line] of Object.entries(AUTO_MARKER_LINES)) {
        const isHeld = markersOfJob({ job }).some((candidate) => candidate === kind);
        expect(expected.includes(line), `${job} ${kind}`).toBe(isHeld);
      }
    }
  });

  it('is the section a child reads, with the mount as the area', () => {
    const kickoff = composeDelegationKickoff({
      role: 'tester',
      childAgentId: 'agent-tester-1',
      task: 'cover the retry limit',
      doneWhen: null,
      expected: null,
      inputs: [],
      revise: null,
      mountLabel: 'payments-api',
      isWindows: false,
    });
    expect(kickoff).toContain(
      jobBriefOf({ job: 'tester', area: 'payments-api', isWindows: false }),
    );
  });

  it('lists every job once in the menu', () => {
    const menu = jobsMenuOf();
    for (const job of AUTO_JOBS) {
      expect(menu.split(`- ${job} (`)).toHaveLength(2);
    }
  });
});
