import { useCallback, useSyncExternalStore } from 'react';
import type { DrawerSizing } from '@goodboy/ui';
import { pageDetailSlot } from '../../../shared/components/StudioShell/pageDetailSlot';

export type PageDetailFrame = {
  readonly detailKey: string;
  readonly detailKind: string;
  readonly detailSizing: DrawerSizing;
  readonly detailLabel: string;
  readonly detailResizeLabel: string;
};

type SameParams = {
  readonly first: PageDetailFrame;
  readonly second: PageDetailFrame;
};

const isSamePageDetail = ({ first, second }: SameParams): boolean =>
  first.detailKey === second.detailKey &&
  first.detailKind === second.detailKind &&
  first.detailSizing === second.detailSizing &&
  first.detailLabel === second.detailLabel &&
  first.detailResizeLabel === second.detailResizeLabel;

let known: PageDetailFrame | null = null;

const pageDetailFrameOf = (): PageDetailFrame | null => {
  const spec = pageDetailSlot.current();
  if (spec === null) {
    known = null;
    return null;
  }
  const next = {
    detailKey: spec.drawerKey ?? 'detail',
    detailKind: spec.detailKind,
    detailSizing: spec.sizing ?? 'side',
    detailLabel: spec.ariaLabel,
    detailResizeLabel: spec.resizeLabel,
  };
  known = known !== null && isSamePageDetail({ first: known, second: next }) ? known : next;
  return known;
};

export const usePageDetail = (): PageDetailFrame | null => {
  const listen = useCallback((listener: () => void) => pageDetailSlot.subscribe({ listener }), []);
  return useSyncExternalStore(listen, pageDetailFrameOf);
};
