// @vitest-environment happy-dom

import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { DEMO_CHAPTERS } from '../demoChapters';
import { DEMO_PROTOCOL } from '../director/demoProtocol';
import type { HintProgress } from '../hints/hintProgressTypes';
import { useDemoHints } from '.';

const guideOf = () => {
  const guide = DEMO_CHAPTERS.find((chapter) =>
    chapter.hints.some((hint) => hint.id === 'plan-send'),
  );
  if (guide === undefined) {
    throw new Error('no guide chapter');
  }
  return guide;
};

type ReportParams = {
  readonly isRecovering: boolean;
};

describe('the demo hints on a way back', () => {
  it('asks to reopen the plan while the step points at the plan row, then goes back to the step', () => {
    const chapter = guideOf();
    const progress: HintProgress = {
      [chapter.id]: { tried: ['plan-open'], epoch: 0 },
    };
    const { result } = renderHook(() =>
      useDemoHints({
        chapter,
        progressControls: {
          progress,
          markTried: () => undefined,
          reset: () => undefined,
          settle: () => undefined,
          resetAll: () => undefined,
        },
      }),
    );
    const report = ({ isRecovering }: ReportParams) => {
      act(() => {
        result.current.onHintReport({
          key: 'guide',
          report: {
            channel: DEMO_PROTOCOL.channel,
            version: DEMO_PROTOCOL.version,
            generation: 0,
            type: 'anchor',
            hintId: 'plan-send',
            rect: { x: 10, y: 20, width: 40, height: 24 },
            isOffscreen: false,
            isRecovering,
          },
        });
      });
    };
    report({ isRecovering: true });
    expect(result.current.isRecovering).toBe(true);
    expect(result.current.coach).toMatchObject({
      hintId: 'plan-send',
      copy: 'Reopen the plan',
    });
    report({ isRecovering: false });
    expect(result.current.isRecovering).toBe(false);
    expect(result.current.coach).toMatchObject({ copy: 'Send your comment' });
  });
});

describe('the demo hints on a step with an offer', () => {
  it('keeps the coach and its button after the visitor pressed the highlighted field', () => {
    const first = DEMO_CHAPTERS[0];
    if (first === undefined) {
      throw new Error('no first chapter');
    }
    const base = first.hints[0];
    if (base === undefined) {
      throw new Error('no first hint');
    }
    const offered = {
      ...base,
      id: 'offered',
      offer: {
        eyebrow: 'Demo',
        title: 'Paste the example key',
        note: 'A demo key, it only works here',
        label: 'Paste example key',
        run: () => undefined,
      },
    };
    const chapter = { ...first, hints: [offered] };
    const progress: HintProgress = {};
    const { result } = renderHook(() =>
      useDemoHints({
        chapter,
        progressControls: {
          progress,
          markTried: () => undefined,
          reset: () => undefined,
          settle: () => undefined,
          resetAll: () => undefined,
        },
      }),
    );
    act(() => {
      result.current.onHintReport({
        key: 'bring',
        report: {
          channel: DEMO_PROTOCOL.channel,
          version: DEMO_PROTOCOL.version,
          generation: 0,
          type: 'anchor',
          hintId: 'offered',
          rect: { x: 10, y: 20, width: 40, height: 24 },
          isOffscreen: false,
          isClicked: true,
          isPressed: true,
        },
      });
    });
    expect(result.current.coach?.offer?.label).toBe('Paste example key');
  });
});
