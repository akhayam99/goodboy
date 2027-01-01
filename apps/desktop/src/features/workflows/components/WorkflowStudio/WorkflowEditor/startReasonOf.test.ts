// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { blankStepDraft } from '../../../engine';
import { startReasonOf } from './startReasonOf';

const STEP = { ...blankStepDraft(), name: 'Trace the failing path' };
const FORM = { name: 'Trace and fix', steps: [STEP] };
const AT_REST = { form: FORM, isGenerating: false } as const;

describe('why a run of the open workflow cannot start', () => {
  it('has no reason once the workflow is saved', () => {
    expect(startReasonOf({ ...AT_REST, saveStatus: 'saved' })).toBeNull();
  });

  it('asks to wait only for what ends by itself', () => {
    expect(startReasonOf({ ...AT_REST, isGenerating: true, saveStatus: 'saved' })).toBe(
      'Wait for the steps to be drafted',
    );
    expect(startReasonOf({ ...AT_REST, saveStatus: 'saving' })).toBe(
      'Wait until the workflow is saved',
    );
  });

  it('says what is missing when waiting would never save it', () => {
    const unnamed = { ...FORM, name: '  ' };
    const openStep = { ...FORM, steps: [STEP, blankStepDraft()] };

    expect(startReasonOf({ ...AT_REST, form: unnamed, saveStatus: 'unsaved' })).toBe(
      'Name the workflow first',
    );
    expect(startReasonOf({ ...AT_REST, form: openStep, saveStatus: 'unsaved' })).toBe(
      'Name every step first',
    );
    expect(startReasonOf({ ...AT_REST, saveStatus: 'unsaved' })).toBe(
      "The last change isn't saved. Fix it first",
    );
  });
});
