import { cn } from './cn';

type Params = {
  readonly isFloating: boolean;
  readonly isSheet: boolean;
  readonly isOverflowVisible: boolean;
};

export const drawerAsideClassOf = ({ isFloating, isSheet, isOverflowVisible }: Params): string =>
  isFloating
    ? cn('pointer-events-none absolute bottom-0 right-0 z-20', isSheet ? 'top-px' : 'top-0')
    : cn(
        'relative col-start-2 row-span-2 row-start-1',
        isOverflowVisible ? 'overflow-visible' : 'overflow-clip',
      );
