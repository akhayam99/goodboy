import { IconButton } from '@goodboy/ui';
import { Maximize, Restore } from '@goodboy/ui/icons';
import { useAppStore } from '../../../../store';

export const WidenButton = () => {
  const isWide = useAppStore((state) => state.maximizedDock === 'assistant');
  return (
    <IconButton
      icon={isWide ? Restore : Maximize}
      label={isWide ? 'Narrow the chat' : 'Widen the chat'}
      variant="ghost"
      aria-pressed={isWide}
      onClick={() => {
        const state = useAppStore.getState();
        if (isWide) {
          state.restoreDock();
          return;
        }
        state.maximizeDock({ kind: 'assistant' });
      }}
    />
  );
};
