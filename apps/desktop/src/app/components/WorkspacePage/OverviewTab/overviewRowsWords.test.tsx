// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { brandId, type ProjectId } from '@goodboy/types';
import { aProject } from '@goodboy/types/testing';
import { aRepoStatus } from '../../../../features/workspace/testing/aRepoStatus';
import { ProjectsCard } from './ProjectsCard';
import { ProvidersCard } from './ProvidersCard';

const LONG_DESCRIPTION =
  'Merchant notices and payout delay emails, with the full templates, the send windows and the retry rules for every region';

const LONG_NAME = 'cascadia-settlement-reconciliation-service';

const EMPTY = aProject({
  id: brandId<ProjectId>({ value: 'project-notify-relay' }),
  name: 'notify-relay',
  description: null,
});
const LONG = aProject({
  id: brandId<ProjectId>({ value: 'project-acme-notices' }),
  name: 'acme-merchant-notices',
  description: LONG_DESCRIPTION,
});
const WIDE = aProject({
  id: brandId<ProjectId>({ value: 'project-cascadia' }),
  name: LONG_NAME,
  description: 'Reconciles settlements',
});

const noop = (): void => undefined;

afterEach(cleanup);

describe('the Projects card words', () => {
  it('reads a missing description and no work as quiet facts', () => {
    render(
      <ProjectsCard
        repoStatus={aRepoStatus()}
        projects={[EMPTY]}
        work={{}}
        onOpen={noop}
        onOpenProject={noop}
      />,
    );

    expect(screen.queryByText('Add a description')).toBeNull();
    screen.getByText('No description');
    screen.getByText('No open work');
  });

  it('opens the editor from a project without a description', () => {
    const onOpenProject = vi.fn();
    render(
      <ProjectsCard
        repoStatus={aRepoStatus()}
        projects={[EMPTY]}
        work={{}}
        onOpen={noop}
        onOpenProject={onOpenProject}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Edit notify-relay' }));

    expect(onOpenProject).toHaveBeenCalledWith({ projectId: EMPTY.id });
  });

  it('prints a long description whole, wraps it in two lines and names it for assistive tech', () => {
    render(
      <ProjectsCard
        repoStatus={aRepoStatus()}
        projects={[LONG]}
        work={{}}
        onOpen={noop}
        onOpenProject={noop}
      />,
    );

    expect(screen.getByText(LONG_DESCRIPTION).hasAttribute('data-truncated-text')).toBe(true);
    screen.getByRole('button', { name: `Edit acme-merchant-notices. ${LONG_DESCRIPTION}` });
  });

  it('says how many projects have something to pull, and goes to them', () => {
    const onOpen = vi.fn();
    const { rerender } = render(
      <ProjectsCard
        repoStatus={aRepoStatus({
          behind: { behindCount: 2, name: '2 repositories behind', sentence: '' },
        })}
        projects={[EMPTY]}
        work={{}}
        onOpen={onOpen}
        onOpenProject={noop}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: '2 repositories behind' }));
    expect(onOpen).toHaveBeenCalledOnce();

    rerender(
      <ProjectsCard
        repoStatus={aRepoStatus()}
        projects={[EMPTY]}
        work={{}}
        onOpen={onOpen}
        onOpenProject={noop}
      />,
    );
    expect(screen.queryByRole('button', { name: /behind/ })).toBeNull();
  });

  it('never cuts a long name', () => {
    render(
      <ProjectsCard
        repoStatus={aRepoStatus()}
        projects={[EMPTY, WIDE]}
        work={{}}
        onOpen={noop}
        onOpenProject={noop}
      />,
    );

    expect(screen.getByText(LONG_NAME).hasAttribute('data-truncated-text')).toBe(false);
  });
});

describe('the Providers card bar', () => {
  const row = {
    provider: 'anthropic',
    label: 'Claude',
    spentUsd: 12,
    limitUsd: null,
    pctUsed: null,
    ratio: 0,
    tone: 'primary',
    resetsAtMs: null,
    role: 'Default for new work',
  } as const;

  it('draws no bar for a provider without a limit', () => {
    const { container } = render(
      <ProvidersCard rows={[row]} onOpen={noop} onOpenProvider={noop} />,
    );

    expect(container.querySelector('[style*="width"]')).toBeNull();
  });

  it('draws the bar when the provider has a limit', () => {
    const { container } = render(
      <ProvidersCard
        rows={[{ ...row, limitUsd: 40, pctUsed: 30, ratio: 0.3 }]}
        onOpen={noop}
        onOpenProvider={noop}
      />,
    );

    expect(container.querySelector('[style*="width"]')).not.toBeNull();
  });
});
