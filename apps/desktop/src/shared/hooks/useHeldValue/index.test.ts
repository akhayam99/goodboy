// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useHeldValue } from '.';

type Props = {
  readonly stage: string;
  readonly isHeld: boolean;
};

const useStage = ({ stage, isHeld }: Props) => useHeldValue({ value: stage, isHeld });

describe('useHeldValue', () => {
  it('follows the value while nothing holds it', () => {
    const view = renderHook(useStage, { initialProps: { stage: 'a', isHeld: false } });

    view.rerender({ stage: 'b', isHeld: false });

    expect(view.result.current).toBe('b');
  });

  it('keeps the value of the start of the hold until it ends', () => {
    const view = renderHook(useStage, { initialProps: { stage: 'a', isHeld: true } });

    view.rerender({ stage: 'b', isHeld: true });
    expect(view.result.current).toBe('a');
    view.rerender({ stage: 'b', isHeld: false });

    expect(view.result.current).toBe('b');
  });
});
