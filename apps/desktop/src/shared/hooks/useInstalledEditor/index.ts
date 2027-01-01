import { useEffect, useMemo } from 'react';
import type { DetectedEditor } from '../../lib/editor';
import { resolveEditorBinary } from '../../lib/editorSettings';
import { installedEditorOf } from '../../lib/installedEditorOf';
import { useAppStore } from '../../../store';

type Params = {
  readonly isWanted: boolean;
};

export const useInstalledEditor = ({ isWanted }: Params): DetectedEditor | null => {
  const configured = useAppStore((state) => resolveEditorBinary({ settings: state.settings }));
  const detected = useAppStore((state) => state.detectedEditors);
  const loadDetectedEditors = useAppStore((state) => state.loadDetectedEditors);

  useEffect(() => {
    if (isWanted && detected.length === 0) {
      void loadDetectedEditors();
    }
  }, [isWanted, detected.length, loadDetectedEditors]);

  return useMemo(() => installedEditorOf({ configured, detected }), [configured, detected]);
};
