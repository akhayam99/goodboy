import { appScrollIntoView } from '@goodboy/ui';
import type { Session } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { cachedStageInfoOf } from '../../../store/slices/session-view/cachedStageInfoOf';
import { isOverviewShown } from '../isOverviewShown';
import { openAttention } from '../openAttention';
import { stateWordTargetOf } from './stateWordTargetOf';

type Params = {
  readonly session: Session;
};

const NEEDS_YOU = '[data-overview-section="needs-you"]';

export const openStateWord = async ({ session }: Params): Promise<void> => {
  const state = useAppStore.getState();
  const target = stateWordTargetOf({
    state,
    session,
    info: cachedStageInfoOf({ state, session }),
  });
  if (target === null) {
    return;
  }
  await openAttention({ session, ...target });
  if (!isOverviewShown({ state: useAppStore.getState(), sessionId: session.id })) {
    return;
  }
  const surface = document.querySelector(
    `[data-pane-cell="${session.id}"], [data-pane-solo="${session.id}"]`,
  );
  const section = surface?.querySelector<HTMLElement>(NEEDS_YOU) ?? null;
  appScrollIntoView({ element: section, block: 'nearest' });
  section
    ?.querySelector<HTMLElement>('button:not([disabled]), textarea, input')
    ?.focus({ preventScroll: true });
};
