import type { ReactNode } from 'react';
import { PageColumn } from '@goodboy/ui';

type Props = {
  readonly isWide: boolean;
  readonly children: ReactNode;
};

export const ReadingColumn = ({ isWide, children }: Props) =>
  isWide ? <PageColumn width="measure">{children}</PageColumn> : <>{children}</>;
