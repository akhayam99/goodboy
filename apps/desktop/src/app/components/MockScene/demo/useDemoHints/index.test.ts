// @vitest-environment happy-dom

import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { DEMO_CHAPTERS, type DemoChapter } from '../demoChapters';
import { DEMO_PROTOCOL } from '../director/demoProtocol';
import type { DemoHint } from '../hints/demoHintTypes';
import type { HintProgress } from '../hints/hintProgressTypes';
import { always } from '../hints/always';
import { useDemoHints, type DemoHints } from '.';

type StepParams = {
  readonly id: string;
};

const step = ({ id }: StepParams): DemoHint => ({
  id,
  instruction: `Press **${id}**.`,
  limitMs: 8000,
  beat: 0,
  anchor: `#${id}`,
  recovery: { instruction: 'Press the title to open it again.' },
  revealWhen: always,
  doneWhen: always,
});

const guideOf = (): DemoChapter => ({
  ...DEMO_CHAPTERS[0],
  hints: [step({ id: 'plan-open' }), step({ id: 'plan-send' })],
});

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
    expect(result.current.coach).toMatchObject({ hintId: 'plan-send' });
    report({ isRecovering: false });
    expect(result.current.isRecovering).toBe(false);
    expect(result.current.coach).toMatchObject({ hintId: 'plan-send' });
  });
});

type WorkReportParams = {
  readonly result: { readonly current: DemoHints };
  readonly workingIndex: number | null;
  readonly isClicked: boolean;
};

describe('the demo hints while a step works', () => {
  const report = ({ result, workingIndex, isClicked }: WorkReportParams) =>
    act(() => {
      result.current.onHintReport({
        key: 'bring',
        report: {
          channel: DEMO_PROTOCOL.channel,
          version: DEMO_PROTOCOL.version,
          generation: 0,
          type: 'anchor',
          hintId: 'chained',
          rect: { x: 10, y: 20, width: 40, height: 24 },
          isOffscreen: false,
          isClicked,
          workingIndex,
        },
      });
    });

  it('claims no work before the press, then says each line the frame reports', () => {
    const first = DEMO_CHAPTERS[0];
    const base = first?.hints[0];
    if (first === undefined || base === undefined) {
      throw new Error('no first hint');
    }
    const chained = {
      ...base,
      id: 'chained',
      working: [
        { text: 'Goodboy fills the brief', when: always },
        { text: 'The Lead is handing it over', when: always },
      ],
    };
    const chapter = { ...first, hints: [chained] };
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

    report({ result, workingIndex: null, isClicked: false });
    expect(result.current.working).toBeUndefined();

    report({ result, workingIndex: 0, isClicked: true });
    expect(result.current.working).toBe('Goodboy fills the brief');

    report({ result, workingIndex: 1, isClicked: true });
    expect(result.current.working).toBe('The Lead is handing it over');
  });
});

describe('the demo hints between two steps', () => {
  it('draws no outline for a finished step', () => {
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
    const envelope = {
      channel: DEMO_PROTOCOL.channel,
      version: DEMO_PROTOCOL.version,
      generation: 0,
    };
    act(() => {
      result.current.onHintReport({
        key: 'guide',
        report: {
          ...envelope,
          type: 'anchor',
          hintId: 'plan-send',
          rect: { x: 10, y: 20, width: 40, height: 24 },
          isOffscreen: false,
        },
      });
    });
    expect(result.current.coach).toMatchObject({ hintId: 'plan-send' });
    act(() => {
      result.current.onHintReport({
        key: 'guide',
        report: { ...envelope, type: 'tried', hintId: 'plan-send' },
      });
    });
    expect(result.current.held?.id).toBe('plan-send');
    expect(result.current.coach).toBeUndefined();
    expect(result.current.offscreen).toBeUndefined();
  });
});
