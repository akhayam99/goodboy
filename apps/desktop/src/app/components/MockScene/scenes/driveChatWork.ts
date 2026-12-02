import { NAMES } from '../../../../shared/utils/names';

type PanelButtonParams = {
  readonly text: string;
};

type Step = {
  readonly find: () => HTMLElement | null;
  readonly isDone: (element: HTMLElement) => boolean;
};

export type ChatWorkStage = 'drawer' | 'project' | 'add' | 'session' | 'started' | 'back';

const isExpanded = (element: HTMLElement): boolean =>
  element.getAttribute('aria-expanded') === 'true';

const isSelected = (element: HTMLElement): boolean =>
  element.getAttribute('aria-selected') === 'true';

const visibleText = (element: HTMLElement): string => {
  const copy = element.cloneNode(true);
  if (!(copy instanceof HTMLElement)) {
    return '';
  }
  copy.querySelectorAll('[aria-hidden="true"]').forEach((hidden) => hidden.remove());
  return copy.textContent?.trim() ?? '';
};

const buttonWithText = (text: string): Step => ({
  find: () =>
    Array.from(document.querySelectorAll('button')).find(
      (button) => visibleText(button) === text,
    ) ?? null,
  isDone: isExpanded,
});

const panelOf = (): HTMLElement | null =>
  document.querySelector<HTMLElement>(
    `aside[aria-label="${NAMES.startWorkFromChat}"], [role="complementary"][aria-label="${NAMES.startWorkFromChat}"]`,
  );

const buttonInPanelWithText = ({ text }: PanelButtonParams): Step => ({
  find: () =>
    Array.from(panelOf()?.querySelectorAll('button') ?? []).find(
      (button) => visibleText(button) === text,
    ) ?? null,
  isDone: isExpanded,
});

const tabWithText = (text: string): Step => ({
  find: () =>
    Array.from(document.querySelectorAll<HTMLElement>('[role="tab"]')).find(
      (tab) => tab.textContent?.trim() === text,
    ) ?? null,
  isDone: isSelected,
});

const comboboxLabelled = (label: string): Step => ({
  find: () => document.querySelector<HTMLElement>(`[role="combobox"][aria-label="${label}"]`),
  isDone: isExpanded,
});

const landedButtonStartingWith = (prefix: string): Step => ({
  find: () => {
    if (document.querySelector('[data-scene-view="session"]') === null) {
      return null;
    }
    return (
      Array.from(document.querySelectorAll('button')).find((button) =>
        button.getAttribute('aria-label')?.startsWith(prefix),
      ) ?? null
    );
  },
  isDone: () => false,
});

const STEPS: Readonly<Record<ChatWorkStage, ReadonlyArray<Step>>> = {
  drawer: [buttonWithText('Start work from chat')],
  project: [buttonWithText('Start work from chat'), comboboxLabelled('Projects')],
  add: [buttonWithText('Start work from chat'), tabWithText('Add to a session')],
  session: [
    buttonWithText('Start work from chat'),
    tabWithText('Add to a session'),
    comboboxLabelled('Session'),
  ],
  started: [buttonWithText('Start work from chat'), buttonInPanelWithText({ text: NAMES.start })],
  back: [
    buttonWithText('Start work from chat'),
    buttonInPanelWithText({ text: NAMES.start }),
    landedButtonStartingWith('Back to '),
  ],
};

export const isChatWorkStage = (value: string | null): value is ChatWorkStage =>
  value !== null && value in STEPS;

type DriveParams = {
  readonly stage: ChatWorkStage;
};

const isReachable = (element: HTMLElement): boolean =>
  !(element instanceof HTMLButtonElement && element.disabled) &&
  element.getAttribute('aria-disabled') !== 'true';

export const driveChatWork = ({ stage }: DriveParams): (() => void) => {
  const steps = STEPS[stage];
  const clicked = new WeakSet<HTMLElement>();
  const completed = new Set<Step>();
  const advance = (): void => {
    for (const step of steps) {
      if (completed.has(step)) {
        continue;
      }
      const element = step.find();
      if (element === null || !isReachable(element)) {
        return;
      }
      if (step.isDone(element) || clicked.has(element)) {
        completed.add(step);
        continue;
      }
      clicked.add(element);
      completed.add(step);
      element.click();
    }
    observer.disconnect();
  };
  const observer = new MutationObserver(advance);
  observer.observe(document.body, { childList: true, subtree: true, attributes: true });
  advance();
  return () => observer.disconnect();
};
