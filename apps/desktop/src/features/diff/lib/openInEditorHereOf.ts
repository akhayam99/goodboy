import type { DiffFileActions } from '../components/DiffView/types';
import { lineInViewOf } from './lineInViewOf';

type Params = {
  readonly fileActions: DiffFileActions | null;
  readonly path: string;
  readonly sectionRef: { readonly current: HTMLElement | null };
};

export const openInEditorHereOf = ({
  fileActions,
  path,
  sectionRef,
}: Params): (() => void) | null => {
  const openInEditor = fileActions?.onOpenInEditor;
  return openInEditor === undefined
    ? null
    : () => openInEditor({ path, line: lineInViewOf({ section: sectionRef.current }) });
};
