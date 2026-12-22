import { useAppStore } from '../../../../store';
import { selectGridTool } from '../../../../store/slices/drawer/selectGridTool';

export const useIsPaneOpen = (): boolean =>
  useAppStore((state) => selectGridTool({ state, kind: 'assistant' }) !== null);
