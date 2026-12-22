// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { Listbox } from '.';
import type { ListboxOption } from '.';
import { filterOptions } from './filterOptions';

afterEach(cleanup);

const THEMES: ReadonlyArray<ListboxOption<string>> = [
  { value: 'system', label: 'Match system' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

const BRANCHES: ReadonlyArray<ListboxOption<string>> = [
  'main',
  'develop',
  'fix/retry-backoff',
  'fix/relay-metrics',
  'fix/reconciliation-dates',
  'feat/ledger-export',
  'feat/notify-digest',
  'chore/deps',
  'docs/readme',
].map((name) => ({ value: name, label: name, isCode: true }));

type SingleHarnessProps = {
  readonly options: ReadonlyArray<ListboxOption<string>>;
  readonly initial: string | null;
  readonly onChange?: (value: string) => void;
};

const SingleHarness = ({ options, initial, onChange }: SingleHarnessProps) => {
  const [value, setValue] = useState<string | null>(initial);
  return (
    <Listbox
      ariaLabel="Theme"
      options={options}
      value={value}
      onChange={(next) => {
        setValue(next);
        onChange?.(next);
      }}
    />
  );
};

const MultipleHarness = () => {
  const [value, setValue] = useState<ReadonlyArray<string>>(['ledger-core']);
  return (
    <Listbox
      multiple
      ariaLabel="Projects"
      options={['ledger-core', 'notify-relay', 'payments-api'].map((name) => ({
        value: name,
        label: name,
      }))}
      value={value}
      onChange={setValue}
    />
  );
};

const trigger = () => screen.getByRole('combobox', { name: 'Theme' });

describe('Listbox', () => {
  it('describes the trigger with its error and marks it invalid only while one is named', () => {
    const { rerender } = render(
      <Listbox
        ariaLabel="Theme"
        errorId="theme-error"
        options={THEMES}
        value="system"
        onChange={vi.fn()}
      />,
    );
    expect(trigger().getAttribute('aria-describedby')).toBe('theme-error');
    expect(trigger().getAttribute('aria-invalid')).toBe('true');

    rerender(<Listbox ariaLabel="Theme" options={THEMES} value="system" onChange={vi.fn()} />);
    expect(trigger().getAttribute('aria-describedby')).toBeNull();
    expect(trigger().getAttribute('aria-invalid')).toBeNull();
  });

  it('follows the select-only combobox pattern', () => {
    render(<SingleHarness options={THEMES} initial="dark" />);

    expect(trigger().getAttribute('aria-haspopup')).toBe('listbox');
    expect(trigger().getAttribute('aria-expanded')).toBe('false');
    expect(trigger().textContent).toContain('Dark');

    fireEvent.click(trigger());

    const list = screen.getByRole('listbox', { name: 'Theme' });
    expect(trigger().getAttribute('aria-expanded')).toBe('true');
    expect(trigger().getAttribute('aria-controls')).toBe(list.id);
    const dark = within(list).getByRole('option', { name: 'Dark' });
    expect(dark.getAttribute('aria-selected')).toBe('true');
    expect(trigger().getAttribute('aria-activedescendant')).toBe(dark.id);
  });

  it('marks the current value with a check, never a primary tint', () => {
    render(<SingleHarness options={THEMES} initial="dark" />);
    fireEvent.click(trigger());

    const dark = screen.getByRole('option', { name: 'Dark' });
    expect(dark.querySelector('svg')).not.toBeNull();
    expect(dark.className).not.toContain('primary');
    expect(dark.className).toContain('bg-selected');
    expect(screen.getByRole('option', { name: 'Light' }).querySelector('svg')).toBeNull();
  });

  it('opens on ArrowDown, moves the cursor and chooses on Enter', () => {
    const onChange = vi.fn();
    render(<SingleHarness options={THEMES} initial="system" onChange={onChange} />);

    fireEvent.keyDown(trigger(), { key: 'ArrowDown' });
    expect(screen.getByRole('listbox')).toBeDefined();
    fireEvent.keyDown(trigger(), { key: 'ArrowDown' });
    fireEvent.keyDown(trigger(), { key: 'Enter' });

    expect(onChange).toHaveBeenCalledWith('light');
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(document.activeElement).toBe(trigger());
  });

  it('jumps with Home and End and closes on Escape', () => {
    const onChange = vi.fn();
    render(<SingleHarness options={THEMES} initial="light" onChange={onChange} />);

    fireEvent.keyDown(trigger(), { key: 'Enter' });
    fireEvent.keyDown(trigger(), { key: 'End' });
    expect(trigger().getAttribute('aria-activedescendant')).toBe(
      screen.getByRole('option', { name: 'Dark' }).id,
    );
    fireEvent.keyDown(trigger(), { key: 'Home' });
    expect(trigger().getAttribute('aria-activedescendant')).toBe(
      screen.getByRole('option', { name: 'Match system' }).id,
    );
    fireEvent.keyDown(trigger(), { key: 'Escape' });

    expect(screen.queryByRole('listbox')).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('moves the cursor by typeahead', () => {
    const onChange = vi.fn();
    render(<SingleHarness options={THEMES} initial="system" onChange={onChange} />);

    fireEvent.keyDown(trigger(), { key: 'Enter' });
    fireEvent.keyDown(trigger(), { key: 'd' });
    fireEvent.keyDown(trigger(), { key: 'Enter' });

    expect(onChange).toHaveBeenCalledWith('dark');
  });

  it('skips a blocked option and says why on the row', () => {
    const onChange = vi.fn();
    render(
      <SingleHarness
        options={[
          { value: 'implementer', label: 'Implementer' },
          { value: 'resolver', label: 'Resolver', disabledReason: 'Needs a pull request' },
          { value: 'tester', label: 'Tester' },
        ]}
        initial="implementer"
        onChange={onChange}
      />,
    );

    fireEvent.click(trigger());
    const resolver = screen.getByRole('option', { name: /Resolver/ });
    expect(resolver.getAttribute('aria-disabled')).toBe('true');
    expect(resolver.textContent).toContain('Needs a pull request');

    fireEvent.click(resolver);
    expect(onChange).not.toHaveBeenCalled();

    fireEvent.keyDown(trigger(), { key: 'ArrowDown' });
    fireEvent.keyDown(trigger(), { key: 'Enter' });
    expect(onChange).toHaveBeenCalledWith('tester');
  });

  it('shows a search field above eight options, the matches alone and an empty sentence', () => {
    const { rerender } = render(<SingleHarness options={THEMES} initial="system" />);
    fireEvent.click(trigger());
    expect(screen.queryByRole('combobox', { name: 'Search' })).toBeNull();
    fireEvent.keyDown(trigger(), { key: 'Escape' });

    rerender(<SingleHarness options={BRANCHES} initial="main" />);
    fireEvent.click(trigger());
    const search = screen.getByRole('combobox', { name: 'Search' });
    expect(document.activeElement).toBe(search);

    fireEvent.change(search, { target: { value: 'fix/re' } });
    expect(screen.getAllByRole('option')).toHaveLength(3);
    expect(screen.queryByText(/\d+ of \d+/)).toBeNull();
    expect(screen.getAllByRole('option')[0]?.querySelector('[data-match]')?.textContent).toBe(
      'fix/re',
    );

    fireEvent.change(search, { target: { value: 'relx' } });
    expect(screen.getByText('No option matches "relx"')).toBeDefined();
  });

  it('keeps group headings while searching unless the caller flattens them', () => {
    const grouped: ReadonlyArray<ListboxOption<string>> = BRANCHES.map((option, index) => ({
      ...option,
      group: index < 2 ? 'Long lived' : 'Topic',
    }));
    const Harness = ({ shouldFlatten }: { readonly shouldFlatten: boolean }) => (
      <Listbox
        ariaLabel="Theme"
        options={grouped}
        value="main"
        shouldFlattenOnSearch={shouldFlatten}
        onChange={vi.fn()}
      />
    );
    const { rerender } = render(<Harness shouldFlatten={false} />);
    fireEvent.click(trigger());
    fireEvent.change(screen.getByRole('combobox', { name: 'Search' }), {
      target: { value: 'fix' },
    });
    expect(screen.getByText('Topic')).toBeDefined();
    fireEvent.keyDown(trigger(), { key: 'Escape' });

    rerender(<Harness shouldFlatten />);
    fireEvent.click(trigger());
    expect(screen.getByText('Long lived')).toBeDefined();
    fireEvent.change(screen.getByRole('combobox', { name: 'Search' }), {
      target: { value: 'fix' },
    });
    expect(screen.queryByText('Topic')).toBeNull();
    expect(screen.getAllByRole('option')).toHaveLength(3);
  });

  it('keeps the search field flush: a divider below and no focus outline of its own', () => {
    render(<SingleHarness options={BRANCHES} initial="main" />);
    fireEvent.click(trigger());
    const search = screen.getByRole('combobox', { name: 'Search' });
    expect(search.className).toContain('focus-visible:outline-none!');
    expect(search.parentElement?.className).toContain('border-b');
    expect(search.className).not.toContain('border');
  });

  it('pins the search above the one scroller, which holds every option', () => {
    render(<SingleHarness options={BRANCHES} initial="main" />);
    fireEvent.click(trigger());
    const popup = screen.getByRole('listbox').closest('[data-dropdown-portal] > div');
    const scrollers = popup?.querySelectorAll('.mask-fade-y') ?? [];
    const search = screen.getByRole('combobox', { name: 'Search' });

    expect(scrollers).toHaveLength(1);
    expect(scrollers[0]?.contains(search)).toBe(false);
    expect(popup?.firstElementChild?.contains(search)).toBe(true);
    expect(document.activeElement).toBe(search);
    screen.getAllByRole('option').forEach((option) => {
      expect(scrollers[0]?.contains(option)).toBe(true);
    });
  });

  it('ties the popup width to the trigger when asked, and keeps the viewport gap', () => {
    render(
      <Listbox
        ariaLabel="Theme"
        options={THEMES}
        value="system"
        popupWidth="trigger"
        onChange={vi.fn()}
      />,
    );
    fireEvent.click(trigger());
    const popup = screen.getByRole('listbox').closest('[data-dropdown-portal] > div');
    expect(popup?.className).not.toContain('w-max');
    expect(popup instanceof HTMLElement ? popup.style.width : '').not.toBe('');
    expect(popup instanceof HTMLElement ? popup.style.left : '').toBe('12px');
  });

  it('caps the popup at 360px, or at the width the caller asks for', () => {
    const popupOf = () => screen.getByRole('listbox').closest('[data-dropdown-portal] > div');
    render(<Listbox ariaLabel="Theme" options={THEMES} value="system" onChange={vi.fn()} />);
    fireEvent.click(trigger());
    expect(popupOf()?.getAttribute('style')).toContain('max-width: 360px');
    cleanup();

    render(
      <Listbox
        ariaLabel="Theme"
        options={THEMES}
        value="system"
        maxPopupWidth={480}
        onChange={vi.fn()}
      />,
    );
    fireEvent.click(trigger());
    expect(popupOf()?.getAttribute('style')).toContain('max-width: 480px');
  });

  it('cuts a long label at the end only, in the row and the trigger', () => {
    const name = 'ak/eng-1200-retry-header-for-notify-relay-slot';
    const options: ReadonlyArray<ListboxOption<string>> = [
      { value: name, label: name, isCode: true },
      { value: 'main', label: 'main', isCode: true },
    ];
    render(<SingleHarness options={options} initial={name} />);

    expect(trigger().querySelector('[data-slot="label-tail"]')).toBeNull();
    expect(trigger().querySelector('.truncate')?.textContent).toBe(name);

    fireEvent.click(trigger());
    const row = screen.getByRole('option', { name });
    expect(row.querySelector('[data-slot="label-tail"]')).toBeNull();
    expect(row.querySelector('.truncate')?.textContent).toBe(name);
  });

  it('offers to create the typed value when nothing matches exactly', () => {
    const onCreate = vi.fn();
    render(
      <Listbox
        ariaLabel="Branch"
        noun="branch"
        searchable
        options={BRANCHES}
        value="main"
        onChange={vi.fn()}
        create={{ label: (query) => `Use ${query}`, onCreate }}
      />,
    );

    fireEvent.click(screen.getByRole('combobox', { name: 'Branch' }));
    const search = screen.getByRole('combobox', { name: 'Search' });
    fireEvent.change(search, { target: { value: '  topic/new  ' } });

    expect(screen.getByText('No branch matches "topic/new"')).toBeDefined();
    fireEvent.keyDown(search, { key: 'Enter' });
    expect(onCreate).toHaveBeenCalledWith('topic/new');
  });

  it('says its own sentence when nothing matches or nothing exists', () => {
    const { rerender } = render(
      <Listbox
        ariaLabel="Session"
        searchable
        options={THEMES}
        value={null}
        onChange={vi.fn()}
        noMatchLabel="No sessions match"
      />,
    );
    fireEvent.click(screen.getByRole('combobox', { name: 'Session' }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Search' }), {
      target: { value: 'zzz' },
    });
    expect(screen.getByText('No sessions match')).toBeDefined();
    fireEvent.keyDown(screen.getByRole('combobox', { name: 'Search' }), { key: 'Escape' });

    rerender(
      <Listbox
        ariaLabel="Session"
        searchable
        options={[]}
        value={null}
        onChange={vi.fn()}
        emptyLabel="No sessions yet in this workspace"
      />,
    );
    fireEvent.click(screen.getByRole('combobox', { name: 'Session' }));
    expect(screen.getByText('No sessions yet in this workspace')).toBeDefined();
  });

  it('shows the row icon beside the checkbox when several values can be picked', () => {
    render(
      <Listbox
        multiple
        ariaLabel="Projects"
        options={[
          { value: 'ledger-core', label: 'ledger-core', leading: <i data-testid="icon" /> },
        ]}
        value={[]}
        onChange={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('combobox', { name: 'Projects' }));
    expect(within(screen.getByRole('option')).getByTestId('icon')).toBeDefined();
  });

  it('toggles several values and stays open', () => {
    render(<MultipleHarness />);

    fireEvent.click(screen.getByRole('combobox', { name: 'Projects' }));
    const list = screen.getByRole('listbox', { name: 'Projects' });
    expect(list.getAttribute('aria-multiselectable')).toBe('true');

    fireEvent.click(within(list).getByRole('option', { name: 'notify-relay' }));
    expect(screen.getByRole('listbox')).toBeDefined();
    const foot = () => screen.getByRole('button', { name: 'Clear' }).previousElementSibling;
    expect(foot()?.textContent).toBe('2 selected');

    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(foot()?.textContent).toBe('');
    expect(
      within(list)
        .getAllByRole('option')
        .every((option) => option.getAttribute('aria-selected') === 'false'),
    ).toBe(true);
  });

  it('keeps a disabled trigger closed', () => {
    render(
      <Listbox
        ariaLabel="Theme"
        options={THEMES}
        value="system"
        onChange={vi.fn()}
        disabled
        disabledReason="Follows the workspace"
      />,
    );

    fireEvent.click(trigger());
    expect(screen.queryByRole('listbox')).toBeNull();
    expect((trigger() as HTMLButtonElement).disabled).toBe(true);
  });
});

describe('Listbox star', () => {
  type StarredHarnessProps = {
    readonly onToggle: (value: string) => void;
    readonly onChange: (values: ReadonlyArray<string>) => void;
  };

  const StarredHarness = ({ onToggle, onChange }: StarredHarnessProps) => (
    <Listbox
      multiple
      searchable
      ariaLabel="Projects"
      searchLabel="Search projects"
      options={[
        { name: 'ledger-core', isStarred: true },
        { name: 'notify-relay', isStarred: false },
      ].map(({ name, isStarred }) => ({
        value: name,
        label: name,
        star: {
          isStarred,
          label: `${isStarred ? 'Unstar' : 'Star'} ${name}`,
          tooltip: 'Starred projects stay on top',
          onToggle: () => onToggle(name),
        },
      }))}
      value={[]}
      onChange={onChange}
    />
  );

  it('toggles the star without picking the row', () => {
    const onToggle = vi.fn();
    const onChange = vi.fn();
    render(<StarredHarness onToggle={onToggle} onChange={onChange} />);

    fireEvent.click(screen.getByRole('combobox', { name: 'Projects' }));
    fireEvent.click(screen.getByRole('button', { name: 'Star notify-relay' }));

    expect(onToggle).toHaveBeenCalledWith('notify-relay');
    expect(onChange).not.toHaveBeenCalled();
    expect(
      screen.getByRole('button', { name: 'Unstar ledger-core' }).getAttribute('aria-pressed'),
    ).toBe('true');
  });

  it('stars the active row with Cmd+S or Ctrl+S from the search field', () => {
    const onToggle = vi.fn();
    render(<StarredHarness onToggle={onToggle} onChange={vi.fn()} />);

    fireEvent.click(screen.getByRole('combobox', { name: 'Projects' }));
    const search = screen.getByRole('combobox', { name: 'Search projects' });
    fireEvent.keyDown(search, { key: 's', code: 'KeyS', metaKey: true });
    fireEvent.keyDown(search, { key: 'ArrowDown', code: 'ArrowDown' });
    fireEvent.keyDown(search, { key: 's', code: 'KeyS', ctrlKey: true });

    expect(onToggle.mock.calls).toEqual([['ledger-core'], ['notify-relay']]);
  });

  type ReorderHarnessProps = {
    readonly onChange: (value: string) => void;
  };

  const ReorderHarness = ({ onChange }: ReorderHarnessProps) => {
    const [starred, setStarred] = useState<ReadonlyArray<string>>(['ledger-core']);
    const names = ['ledger-core', 'notify-relay', 'payments-api'];
    const ordered = [
      ...names.filter((name) => starred.includes(name)),
      ...names.filter((name) => !starred.includes(name)),
    ];
    return (
      <Listbox
        searchable
        ariaLabel="Projects"
        searchLabel="Search projects"
        options={ordered.map((name) => ({
          value: name,
          label: name,
          star: {
            isStarred: starred.includes(name),
            label: `${starred.includes(name) ? 'Unstar' : 'Star'} ${name}`,
            tooltip: 'Starred projects stay on top',
            onToggle: () =>
              setStarred((current) =>
                current.includes(name)
                  ? current.filter((entry) => entry !== name)
                  : [...current, name],
              ),
          },
        }))}
        value={null}
        onChange={onChange}
      />
    );
  };

  it('keeps the cursor on the row it starred when the row moves into Starred', () => {
    const onChange = vi.fn();
    render(<ReorderHarness onChange={onChange} />);

    fireEvent.click(screen.getByRole('combobox', { name: 'Projects' }));
    const search = screen.getByRole('combobox', { name: 'Search projects' });
    fireEvent.keyDown(search, { key: 'ArrowDown', code: 'ArrowDown' });
    fireEvent.keyDown(search, { key: 'ArrowDown', code: 'ArrowDown' });
    fireEvent.keyDown(search, { key: 's', code: 'KeyS', metaKey: true });
    fireEvent.keyDown(search, { key: 'Enter', code: 'Enter' });

    expect(onChange).toHaveBeenCalledWith('payments-api');
  });

  it('closes an open popup and returns focus to the trigger when it becomes busy', () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <Listbox ariaLabel="Theme" options={THEMES} value="light" onChange={onChange} />,
    );
    fireEvent.click(screen.getByRole('combobox', { name: 'Theme' }));
    expect(screen.queryByRole('listbox')).not.toBeNull();

    rerender(
      <Listbox ariaLabel="Theme" options={THEMES} value="light" isBusy onChange={onChange} />,
    );

    expect(screen.queryByRole('listbox')).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('combobox', { name: 'Theme' }));
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('filterOptions', () => {
  it('matches a subsequence when no substring matches', () => {
    const [first] = filterOptions({ options: BRANCHES, query: 'frb' });
    expect(first?.option.value).toBe('fix/retry-backoff');
    expect(first?.match).toEqual([0, 4, 10]);
  });
});
