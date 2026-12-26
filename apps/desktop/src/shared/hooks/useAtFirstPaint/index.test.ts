// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useAtFirstPaint } from '.';

type Props = {
  readonly key: string;
  readonly stage: string;
};

const useStage = ({ key, stage }: Props) => useAtFirstPaint({ key, value: stage });

describe('useAtFirstPaint', () => {
  it('keeps the value of the first paint while the same key stays', () => {
    const view = renderHook(useStage, { initialProps: { key: 'session-1', stage: 'draft' } });

    view.rerender({ key: 'session-1', stage: 'ready' });

    expect(view.result.current).toBe('draft');
  });

  it('takes the new value when the key changes', () => {
    const view = renderHook(useStage, { initialProps: { key: 'session-1', stage: 'draft' } });

    view.rerender({ key: 'session-2', stage: 'ready' });

    expect(view.result.current).toBe('ready');
  });
});
