import { describe, expect, it } from 'vitest';
import {
  AUTO_CROSSING_REPORT_CHARS,
  crossingAnswerOf,
  crossingPathOf,
  handoverLineOf,
  parseCrossingMarkers,
} from './crossing';

const PAYMENTS = 'payments-api';

describe('crossingPathOf', () => {
  it('runs a tester ask for an implementer in its own area as a sub', () => {
    const path = crossingPathOf({
      caller: { job: 'tester', area: PAYMENTS },
      target: { job: 'implementer', area: PAYMENTS },
      isCallerSub: false,
      isLive: true,
    });

    expect(path).toBe('sub');
  });

  it('hands over a scribe ask for code to the Lead', () => {
    const path = crossingPathOf({
      caller: { job: 'scribe', area: PAYMENTS },
      target: { job: 'implementer', area: PAYMENTS },
      isCallerSub: false,
      isLive: true,
    });

    expect(path).toBe('handover');
  });

  it('hands over a change in another area even for a builder', () => {
    const path = crossingPathOf({
      caller: { job: 'implementer', area: PAYMENTS },
      target: { job: 'implementer', area: 'notify-relay' },
      isCallerSub: false,
      isLive: true,
    });

    expect(path).toBe('handover');
  });

  it('lets a reader sub run in any area', () => {
    const path = crossingPathOf({
      caller: { job: 'scribe', area: PAYMENTS },
      target: { job: 'scout', area: 'notify-relay' },
      isCallerSub: false,
      isLive: true,
    });

    expect(path).toBe('sub');
  });

  it('lets an implementer start a git sub and a scribe sub', () => {
    const jobs = ['git', 'scribe'] as const;

    for (const job of jobs) {
      const path = crossingPathOf({
        caller: { job: 'implementer', area: PAYMENTS },
        target: { job, area: PAYMENTS },
        isCallerSub: false,
        isLive: true,
      });
      expect(path).toBe('sub');
    }
  });

  it('notes the ask of a sub for its parent', () => {
    const path = crossingPathOf({
      caller: { job: 'implementer', area: PAYMENTS },
      target: { job: 'tester', area: PAYMENTS },
      isCallerSub: true,
      isLive: true,
    });

    expect(path).toBe('noted');
  });

  it('files a handover when the marker arrives after the turn ended', () => {
    const path = crossingPathOf({
      caller: { job: 'tester', area: PAYMENTS },
      target: { job: 'implementer', area: PAYMENTS },
      isCallerSub: false,
      isLive: false,
    });

    expect(path).toBe('handover');
  });
});

describe('crossingAnswerOf', () => {
  it('prints the report of a sub and cuts it at the limit', () => {
    const report = 'x'.repeat(AUTO_CROSSING_REPORT_CHARS + 50);

    const answer = crossingAnswerOf({
      path: 'sub',
      job: 'implementer',
      report,
      handoverId: null,
    });

    expect(answer).toBe(`${'x'.repeat(AUTO_CROSSING_REPORT_CHARS)}...`);
  });

  it('names who has a handover', () => {
    const answer = crossingAnswerOf({
      path: 'handover',
      job: 'implementer',
      report: null,
      handoverId: 'h3',
    });

    expect(answer).toBe('The Lead has it as h3: go on without it.');
  });

  it('tells a sub to go on', () => {
    const answer = crossingAnswerOf({
      path: 'noted',
      job: 'tester',
      report: null,
      handoverId: null,
    });

    expect(answer).toContain('Noted for your parent');
  });
});

describe('handoverLineOf', () => {
  it('writes the line the Lead reads in its ledger', () => {
    const line = handoverLineOf({
      handoverId: 'h3',
      fromLabel: 'd14',
      fromJob: 'scribe',
      job: 'implementer',
      area: PAYMENTS,
      brief: 'Round the\nrefund total.',
    });

    expect(line).toBe('h3 from d14 scribe: implementer in payments-api: Round the refund total.');
  });
});

describe('parseCrossingMarkers', () => {
  it('reads a crossing marker with its area and brief', () => {
    const found = parseCrossingMarkers({
      text: 'Done. <<agent job="implementer" area="payments-api">>Round the refund total.<</agent>>',
    });

    expect(found).toEqual([
      { job: 'implementer', area: PAYMENTS, brief: 'Round the refund total.' },
    ]);
  });

  it('drops a marker with no brief and reads a job alias', () => {
    const found = parseCrossingMarkers({
      text: '<<agent job="implementer">><</agent>> <<agent job="builder">>Fix it.<</agent>>',
    });

    expect(found.map((request) => request.job)).toEqual(['implementer']);
  });
});
