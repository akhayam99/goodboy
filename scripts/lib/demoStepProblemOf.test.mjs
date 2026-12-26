import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { demoStepProblemOf } from './demoStepProblemOf.mjs';

const STEP = {
  group: 'Review and ship',
  resultMs: 420,
  headerAfter: 'Storage freed',
  guideLayers: [],
  dockCoversApp: false,
};

describe('demoStepProblemOf', () => {
  it('passes a step whose result showed and whose callout stays clear', () => {
    assert.equal(demoStepProblemOf({ entry: STEP }), undefined);
  });

  it('passes a last step once the group moved on', () => {
    assert.equal(
      demoStepProblemOf({ entry: { ...STEP, advanceMs: 900, advancedTo: '#get' } }),
      undefined,
    );
  });

  it('fails a last step whose result showed but whose group never moved on', () => {
    assert.equal(
      demoStepProblemOf({ entry: { ...STEP, advanceMs: -1, advancedTo: '#ship' } }),
      'group never moved on; hash: #ship',
    );
  });

  it('fails a step whose result never showed', () => {
    assert.equal(
      demoStepProblemOf({ entry: { ...STEP, resultMs: -1, headerAfter: 'Remove the cache' } }),
      'the guide never went on; dock: Remove the cache',
    );
  });

  it('fails a step whose ring never held still on a usable control', () => {
    assert.equal(
      demoStepProblemOf({ entry: { ...STEP, isSettled: false } }),
      'ring never held still on a usable control',
    );
  });

  it('fails a step that pressed a fallback control', () => {
    assert.equal(
      demoStepProblemOf({
        entry: { ...STEP, id: 'story-answer', isSettled: true, usedFallback: true },
      }),
      'ring centre is not a control; pressed another control inside the ring',
    );
  });

  it('fails a step whose brief never reached its full text', () => {
    assert.equal(
      demoStepProblemOf({ entry: { ...STEP, hasBrief: false } }),
      'brief never reached its full text',
    );
  });

  it('fails a step whose dock covers the app', () => {
    assert.equal(
      demoStepProblemOf({ entry: { ...STEP, dockCoversApp: true } }),
      'dock covers app pixels',
    );
  });

  it('fails a step that draws any guide layer inside the app frame', () => {
    assert.equal(
      demoStepProblemOf({ entry: { ...STEP, guideLayers: ['demo-spotlight'] } }),
      'guide layer drawn inside the app frame: demo-spotlight',
    );
  });

  it('passes a step that stays under the layout shift and long task limits', () => {
    assert.equal(
      demoStepProblemOf({ entry: { ...STEP, layoutShift: 0.05, longTaskMs: 200 } }),
      undefined,
    );
  });

  it('fails a step whose layout shifted over 0.05', () => {
    assert.equal(
      demoStepProblemOf({ entry: { ...STEP, layoutShift: 0.14, longTaskMs: 0 } }),
      'layout shifted 0.14 (limit 0.05)',
    );
  });

  it('fails a step with a long task over 200 ms', () => {
    assert.equal(
      demoStepProblemOf({ entry: { ...STEP, layoutShift: 0, longTaskMs: 310 } }),
      'long task of 310 ms (limit 200 ms)',
    );
  });
});
