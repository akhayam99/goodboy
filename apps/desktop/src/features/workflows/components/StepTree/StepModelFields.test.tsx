// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { AgentRole, EffortLevel, ProviderId, StepSize } from '@goodboy/types';
import type { StepDraft } from '../../engine';
import { StepModelFields } from './StepModelFields';

type DraftParams = {
  readonly role: AgentRole;
  readonly size?: StepSize | null;
  readonly provider?: ProviderId | '';
  readonly model?: string;
  readonly effort?: EffortLevel | null;
};

const draftOf = ({
  role,
  size = null,
  provider = '',
  model = '',
  effort = null,
}: DraftParams): StepDraft => ({
  key: 'step-1',
  sourceStepId: null,
  libraryStepId: null,
  role,
  name: 'Rewrite the retry policy',
  prompt: 'Rewrite the ledger-core retry policy',
  expectedOutput: 'a patch',
  provider,
  model,
  effort,
  verbosity: 'normal',
  size,
});

const renderFields = (params: DraftParams) => {
  const onWeight = vi.fn();
  const onEffort = vi.fn();
  render(
    <StepModelFields
      step={draftOf(params)}
      connectedProviders={['anthropic']}
      isDisabled={false}
      onWeight={onWeight}
      onEffort={onEffort}
    />,
  );
  return { onWeight, onEffort };
};

const selectedWeight = (): string | null =>
  within(screen.getByRole('tablist', { name: 'Weight' }))
    .getAllByRole('tab')
    .find((tab) => tab.getAttribute('aria-selected') === 'true')?.textContent ?? null;

afterEach(cleanup);

describe('StepModelFields', () => {
  it('follows the role until a weight is picked, and says how heavy the role is', () => {
    renderFields({ role: 'implementer' });

    expect(selectedWeight()).toBe('Follows role');
    expect(screen.getByTestId('step-follows-role').textContent).toContain(
      'Follows the Implementer role, a standard weight.',
    );
  });

  it('writes the size of the weight you pick and nothing about a provider or a model', () => {
    const { onWeight } = renderFields({ role: 'implementer' });

    fireEvent.click(screen.getByRole('tab', { name: 'Heavy' }));
    fireEvent.click(screen.getByRole('tab', { name: 'Light' }));

    expect(onWeight.mock.calls).toEqual([['large'], ['small']]);
  });

  it('goes back to the role from a weight', () => {
    const { onWeight } = renderFields({ role: 'implementer', size: 'large' });

    expect(selectedWeight()).toBe('Heavy');
    fireEvent.click(screen.getByRole('tab', { name: 'Follows role' }));

    expect(onWeight).toHaveBeenCalledWith(null);
  });

  it('reads an old pinned model as the weight of that model', () => {
    renderFields({ role: 'implementer', provider: 'anthropic', model: 'opus-5.5' });

    expect(selectedWeight()).toBe('Heavy');
    expect(screen.getByTestId('step-weight-note').textContent).toContain('used to pin a model');
  });

  it('lets a weight win over an old pin', () => {
    renderFields({
      role: 'implementer',
      size: 'small',
      provider: 'anthropic',
      model: 'opus-5.5',
    });

    expect(selectedWeight()).toBe('Light');
    expect(screen.getByTestId('step-weight-note').textContent).not.toContain('used to pin');
  });

  it('turns an old pinned model into a written weight when you pick its weight again', () => {
    const { onWeight } = renderFields({
      role: 'implementer',
      provider: 'anthropic',
      model: 'opus-5.5',
    });

    fireEvent.click(screen.getByRole('tab', { name: 'Heavy' }));

    expect(onWeight).toHaveBeenCalledWith('large');
  });

  it('offers Default and the efforts the models of the weight offer, and writes the one you pick', () => {
    const { onEffort } = renderFields({ role: 'implementer', size: 'large' });

    const group = screen.getByRole('tablist', { name: 'Effort' });
    const labels = within(group)
      .getAllByRole('tab')
      .map((tab) => tab.textContent);
    expect(labels[0]).toBe('Default');
    expect(labels).toContain('High');
    fireEvent.click(within(group).getByRole('tab', { name: 'High' }));

    expect(onEffort).toHaveBeenCalledWith('high');
  });

  it('writes no effort when you go back to Default, and writes no range text', () => {
    const { onEffort } = renderFields({ role: 'implementer', size: 'large', effort: 'high' });

    fireEvent.click(screen.getByRole('tab', { name: 'Default' }));

    expect(onEffort).toHaveBeenCalledWith(null);
    expect(document.body.textContent).not.toMatch(/low to|to max/i);
  });

  it('keeps an effort an old step already asks even when no model of the weight lists it', () => {
    renderFields({ role: 'implementer', size: 'small', effort: 'max' });

    expect(
      within(screen.getByRole('tablist', { name: 'Effort' }))
        .getAllByRole('tab')
        .find((tab) => tab.getAttribute('aria-selected') === 'true')?.textContent,
    ).toBe('Max');
  });

  it('changes nothing while disabled', () => {
    const onWeight = vi.fn();
    render(
      <StepModelFields
        step={draftOf({ role: 'implementer' })}
        connectedProviders={['anthropic']}
        isDisabled
        onWeight={onWeight}
        onEffort={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('tab', { name: 'Heavy' }));

    expect(onWeight).not.toHaveBeenCalled();
  });
});
