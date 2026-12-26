import { formatError } from '@goodboy/ui';
import { useAppStore } from '../../store';
import { selectGridTool } from '../../store/slices/drawer/selectGridTool';
import { loadAssistantPane } from './loadAssistantPane';

const COMPOSER_FIELD = '[data-testid="assistant-composer"] textarea';
const MAX_FRAMES = 20;

type FrameParams = {
  readonly left: number;
};

const focusComposer = ({ left }: FrameParams): void => {
  const field = document.querySelector<HTMLTextAreaElement>(COMPOSER_FIELD);
  if (field !== null) {
    field.focus();
    return;
  }
  if (left > 0) {
    requestAnimationFrame(() => focusComposer({ left: left - 1 }));
  }
};

export const toggleAssistant = (): void => {
  const state = useAppStore.getState();
  const isOpen = selectGridTool({ state, kind: 'assistant' }) !== null;
  state.toggleDrawer({ kind: 'assistant', sessionId: null, payload: null });
  if (!isOpen) {
    loadAssistantPane()
      .then(() => focusComposer({ left: MAX_FRAMES }))
      .catch((error: unknown) => console.warn(`assistant pane load failed: ${formatError(error)}`));
  }
};
