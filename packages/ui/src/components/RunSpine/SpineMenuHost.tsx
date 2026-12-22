import type { ReactNode } from 'react';
import type { SpineMenu, SpineMenuWrap } from './spineTypes';

type Props = {
  readonly id: string;
  readonly withMenu: SpineMenuWrap | undefined;
  readonly children: (menu: SpineMenu | null) => ReactNode;
};

export const SpineMenuHost = ({ id, withMenu, children }: Props) =>
  withMenu === undefined ? children(null) : withMenu({ id, children });
