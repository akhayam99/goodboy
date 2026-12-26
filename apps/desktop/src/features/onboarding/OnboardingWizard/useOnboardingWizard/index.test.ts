import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { WizardState } from '../../onboardingSettings';
import { WIZARD_WINDOW_DECISION } from '../wizardWindowDecision';
import { useOnboardingWizard } from './index';

const OPEN_EVENT = 'goodboy:open-onboarding-wizard';
const PROGRESS_EVENT = 'goodboy:onboarding-progress';

let wizardState: WizardState = 'open';
let savedStep: string | null = null;
let hydrated = true;
const workspaces: Array<{ id: string }> = [];
let projects: ReadonlyArray<{ workspaceId: string }> = [];
let currentWorkspaceId: string | null = null;

vi.mock('../../onboardingSettings', () => ({
  OPEN_WIZARD_EVENT: 'goodboy:open-onboarding-wizard',
  ONBOARDING_PROGRESS_EVENT: 'goodboy:onboarding-progress',
  getWizardState: () => wizardState,
  getWizardStep: () => savedStep,
}));

vi.mock('../../../../store', () => ({
  useAppStore: (
    selector: (s: {
      hydrated: boolean;
      currentWorkspaceId: string | null;
      projects: ReadonlyArray<{ workspaceId: string }>;
    }) => unknown,
  ) =>
    selector({
      hydrated,
      currentWorkspaceId,
      projects,
    }),
  useWorkspaces: () => workspaces,
}));

const reset = () => {
  WIZARD_WINDOW_DECISION.hasDecided = false;
  wizardState = 'open';
  savedStep = null;
  hydrated = true;
  workspaces.length = 0;
  projects = [];
  currentWorkspaceId = null;
};

type RenderParams = {
  readonly isMainWindow?: boolean;
};

const renderWizard = ({ isMainWindow = true }: RenderParams = {}) =>
  renderHook(() => useOnboardingWizard({ isMainWindow }));

const openEvent = () =>
  act(() => {
    window.dispatchEvent(new CustomEvent(OPEN_EVENT));
  });

describe('useOnboardingWizard', () => {
  beforeEach(reset);
  afterEach(reset);

  describe('open/close decision', () => {
    it('opens on a genuine first run with nothing connected', () => {
      const { result } = renderWizard();
      expect(result.current.isOpen).toBe(true);
    });

    it('stays closed when a workspace already exists and no step was ever written', () => {
      workspaces.push({ id: 'w1' });
      const { result } = renderWizard();
      expect(result.current.isOpen).toBe(false);
    });

    it('keeps a second host closed after the first one closed, while the done write is still pending', () => {
      const first = renderWizard();
      expect(first.result.current.isOpen).toBe(true);
      act(() => first.result.current.close());
      workspaces.push({ id: 'w1' });
      savedStep = 'agents';
      const second = renderWizard();
      expect(second.result.current.isOpen).toBe(false);
    });

    it('stays closed once setup is done', () => {
      wizardState = 'done';
      const { result } = renderWizard();
      expect(result.current.isOpen).toBe(false);
    });

    it('stays closed while setup is paused, even with no workspace', () => {
      wizardState = 'later';
      savedStep = 'agents';
      const { result } = renderWizard();
      expect(result.current.isOpen).toBe(false);
    });

    it('stays closed before the store hydrates, even with no workspace', () => {
      hydrated = false;
      const { result } = renderWizard();
      expect(result.current.isOpen).toBe(false);
    });

    it('does not open once a workspace arrives during hydration', () => {
      hydrated = false;
      const { result, rerender } = renderWizard();
      workspaces.push({ id: 'w1' });
      hydrated = true;
      rerender();
      expect(result.current.isOpen).toBe(false);
    });

    it('opens once hydration completes on a genuine first run', () => {
      hydrated = false;
      const { result, rerender } = renderWizard();
      expect(result.current.isOpen).toBe(false);
      hydrated = true;
      rerender();
      expect(result.current.isOpen).toBe(true);
    });

    it('stays open after a workspace is created post-decision', () => {
      const { result, rerender } = renderWizard();
      workspaces.push({ id: 'w1' });
      rerender();
      expect(result.current.isOpen).toBe(true);
    });

    it('opens if the last workspace is removed after hydration (guard latches only on open)', () => {
      workspaces.push({ id: 'w1' });
      const { result, rerender } = renderWizard();
      expect(result.current.isOpen).toBe(false);
      workspaces.length = 0;
      rerender();
      expect(result.current.isOpen).toBe(true);
    });

    it('reopens on the open-wizard event even after being done', () => {
      wizardState = 'done';
      const { result } = renderWizard();
      openEvent();
      expect(result.current.isOpen).toBe(true);
    });

    it('opens through an explicit event even after a workspace exists', () => {
      workspaces.push({ id: 'w1' });
      const { result } = renderWizard();
      openEvent();
      expect(result.current.isOpen).toBe(true);
    });
  });

  describe('resume', () => {
    it('resumes at First session after relaunch', () => {
      workspaces.push({ id: 'w1' });
      currentWorkspaceId = 'w1';
      savedStep = 'first-session';
      const { result } = renderWizard();
      expect(result.current.isOpen).toBe(true);
      expect(result.current.workspaceId).toBe('w1');
    });

    it('resumes from Home, with workspaces and none open', () => {
      workspaces.push({ id: 'w1' }, { id: 'w2' });
      savedStep = 'first-session';
      const { result } = renderWizard();
      expect(result.current.isOpen).toBe(true);
    });

    it('does not open in a second window', () => {
      savedStep = 'first-session';
      const { result } = renderWizard({ isMainWindow: false });
      expect(result.current.isOpen).toBe(false);
    });

    it('ignores the open event in a second window', () => {
      const { result } = renderWizard({ isMainWindow: false });
      openEvent();
      expect(result.current.isOpen).toBe(false);
    });

    it('closes when setup is finished from elsewhere', () => {
      const { result } = renderWizard();
      wizardState = 'done';
      act(() => {
        window.dispatchEvent(new CustomEvent(PROGRESS_EVENT));
      });
      expect(result.current.isOpen).toBe(false);
    });

    it('closes on close and never reopens on its own', () => {
      const { result, rerender } = renderWizard();
      act(() => result.current.close());
      rerender();
      expect(result.current.isOpen).toBe(false);
    });
  });

  describe('workspace', () => {
    it('is null when no workspace exists', () => {
      const { result } = renderWizard();
      expect(result.current.workspaceId).toBeNull();
    });

    it('prefers the active workspace', () => {
      workspaces.push({ id: 'w1' }, { id: 'w2' });
      currentWorkspaceId = 'w2';
      const { result } = renderWizard();
      expect(result.current.workspaceId).toBe('w2');
    });

    it('comes back to the workspace that has a folder', () => {
      workspaces.push({ id: 'empty' }, { id: 'full' });
      projects = [{ workspaceId: 'full' }];
      expect(renderWizard().result.current.workspaceId).toBe('full');
      currentWorkspaceId = 'empty';
      expect(renderWizard().result.current.workspaceId).toBe('full');
    });
  });
});
