import { describe, expect, it } from 'vitest';
import type { ReactNode } from 'react';
import { renderHook } from '@testing-library/react';
import { StageCellNameContext } from '../../navigation/StageCellNameContext';
import { useRegionName } from '.';

type WrapperProps = {
  readonly children: ReactNode;
};

const InCell = ({ children }: WrapperProps) => (
  <StageCellNameContext.Provider value="payments-api, left">
    {children}
  </StageCellNameContext.Provider>
);

describe('useRegionName', () => {
  it('keeps the plain name outside the sessions side by side', () => {
    const { result } = renderHook(() => useRegionName({ name: 'Next' }));
    expect(result.current).toBe('Next');
  });

  it('adds the cell name so two sessions side by side never share a region name', () => {
    const { result } = renderHook(() => useRegionName({ name: 'Next' }), { wrapper: InCell });
    expect(result.current).toBe('Next, payments-api, left');
  });
});
