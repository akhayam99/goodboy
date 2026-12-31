// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { Project, ProjectId, WorkspaceId } from '@goodboy/types';
import { ScriptEditor } from './index';

const project = ({ id, name }: { readonly id: string; readonly name: string }) =>
  ({
    id: id as ProjectId,
    workspaceId: 'workspace-northwind' as WorkspaceId,
    name,
    kind: 'repo',
    rootPath: `/repos/${id}`,
  }) as unknown as Project;

const LEDGER = project({ id: 'ledger', name: 'ledger-core' });
const RELAY = project({ id: 'relay', name: 'notify-relay' });

type RenderParams = {
  readonly projects: ReadonlyArray<Project>;
  readonly onSave?: () => void;
  readonly onCancel?: () => void;
};

const renderEditor = ({ projects, onSave = vi.fn(), onCancel = vi.fn() }: RenderParams) =>
  render(
    <ScriptEditor
      label="New script"
      name="Replay dead letters"
      body="pnpm --filter notify-relay exec node ./tools/replay.mjs"
      projects={projects}
      projectId={LEDGER.id}
      error={null}
      isSaving={false}
      onNameChange={vi.fn()}
      onBodyChange={vi.fn()}
      onProjectChange={vi.fn()}
      onSave={onSave}
      onCancel={onCancel}
    />,
  );

afterEach(cleanup);

describe('ScriptEditor', () => {
  it('suggests a bash script, and on Windows lines that every shell runs', () => {
    renderEditor({ projects: [LEDGER] });
    const body = () => screen.getByRole('textbox', { name: 'Script body' });
    expect(body().getAttribute('placeholder')).toContain('#!/usr/bin/env bash');

    cleanup();
    vi.stubGlobal('navigator', { userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' });
    renderEditor({ projects: [LEDGER] });
    expect(body().getAttribute('placeholder')).toBe('pnpm install\npnpm test');
    vi.unstubAllGlobals();
  });

  it('names the only project instead of offering a select', () => {
    renderEditor({ projects: [LEDGER] });

    expect(screen.getByText('ledger-core')).toBeDefined();
    expect(screen.queryByRole('combobox', { name: 'Script folder' })).toBeNull();
    expect(screen.getByText('Runs in any branch of ledger-core.')).toBeDefined();
  });

  it('lets the project change when the workspace has more than one', () => {
    renderEditor({ projects: [LEDGER, RELAY] });

    expect(screen.getByRole('combobox', { name: 'Script folder' })).toBeDefined();
  });

  it('saves with the modifier and Enter, and cancels with Escape', () => {
    const onSave = vi.fn();
    const onCancel = vi.fn();
    renderEditor({ projects: [LEDGER], onSave, onCancel });

    const body = screen.getByRole('textbox', { name: 'Script body' });
    fireEvent.keyDown(body, { key: 'Enter', metaKey: true });
    fireEvent.keyDown(body, { key: 'Escape' });

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('ends with cancel and save inline, and both buttons still work', () => {
    const onSave = vi.fn();
    const onCancel = vi.fn();
    const { container } = renderEditor({ projects: [LEDGER], onSave, onCancel });

    const save = screen.getByRole('button', { name: 'Save' });
    const cancel = screen.getByRole('button', { name: 'Cancel' });
    expect(save.closest('[data-slot="form-actions"]')).not.toBeNull();
    expect(cancel.parentElement).toBe(save.parentElement);
    expect(container.querySelector('footer')).toBeNull();
    fireEvent.click(save);
    fireEvent.click(cancel);
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
