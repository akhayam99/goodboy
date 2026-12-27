import type { ReactNode } from 'react';
import { useObjectMenuTrigger } from '../useObjectMenuTrigger';
import type { ObjectMenuTrigger as MenuTrigger, ObjectTarget } from '../types';

type Props = {
  readonly target: ObjectTarget | null;
  readonly anchorKey: string;
  readonly children: (menu: MenuTrigger) => ReactNode;
};

export const ObjectMenuTrigger = ({ target, anchorKey, children }: Props) => {
  const menu = useObjectMenuTrigger({ target, anchorKey });
  return children(menu);
};
