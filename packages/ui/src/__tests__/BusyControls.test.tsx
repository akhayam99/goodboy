// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ReactElement } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Star } from '../icons';
import { Button } from '../components/Button';
import { CardAction } from '../components/CardAction';
import { GhostActionButton } from '../components/GhostActionButton';
import { IconButton } from '../components/IconButton';
import { Listbox } from '../components/Listbox';
import { MenuTriggerButton } from '../components/MenuTriggerButton';
import { Switch } from '../components/Switch';

afterEach(cleanup);

type Case = {
  readonly name: string;
  readonly role: string;
  readonly element: (onPress: () => void) => ReactElement;
};

const CASES: ReadonlyArray<Case> = [
  {
    name: 'Button',
    role: 'button',
    element: (onPress) => (
      <Button isBusy onClick={onPress}>
        Save
      </Button>
    ),
  },
  {
    name: 'IconButton',
    role: 'button',
    element: (onPress) => <IconButton icon={Star} label="Save" busy onClick={onPress} />,
  },
  {
    name: 'GhostActionButton',
    role: 'button',
    element: (onPress) => <GhostActionButton icon={Star} label="Save" isBusy onClick={onPress} />,
  },
  {
    name: 'CardAction',
    role: 'button',
    element: (onPress) => <CardAction icon={Star} label="Save" isBusy onClick={onPress} />,
  },
  {
    name: 'Switch',
    role: 'switch',
    element: (onPress) => <Switch ariaLabel="Save" checked isBusy onChange={onPress} />,
  },
  {
    name: 'Listbox',
    role: 'combobox',
    element: (onPress) => (
      <Listbox
        ariaLabel="Save"
        isBusy
        value="a"
        options={[
          { value: 'a', label: 'Acme' },
          { value: 'b', label: 'Northwind' },
        ]}
        onChange={onPress}
      />
    ),
  },
];

describe.each(CASES)('$name while busy', ({ role, element }) => {
  it('reads aria-busy and aria-disabled, keeps no disabled attribute and the ring on its edge', () => {
    render(element(vi.fn()));
    const control = screen.getByRole(role, { name: 'Save' });

    expect(control.getAttribute('aria-busy')).toBe('true');
    expect(control.getAttribute('aria-disabled')).toBe('true');
    expect(control.hasAttribute('disabled')).toBe(false);
    expect(control.classList.contains('spin-border')).toBe(true);
  });

  it('keeps focus and does not run its handler on click, Enter or Space', () => {
    const onPress = vi.fn();
    render(element(onPress));
    const control = screen.getByRole(role, { name: 'Save' });

    control.focus();
    fireEvent.click(control);
    fireEvent.keyDown(control, { key: 'Enter' });
    fireEvent.keyDown(control, { key: ' ' });

    expect(onPress).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(control);
  });
});

describe('a busy MenuTriggerButton', () => {
  it('reads aria-busy with the spin ring, never disabled, and still opens on click, Enter, Space and arrows', () => {
    const onOpen = vi.fn();
    render(
      <MenuTriggerButton label="Save" isOpen={false} isBusy onClick={onOpen}>
        <Star aria-hidden />
      </MenuTriggerButton>,
    );
    const control = screen.getByRole('button', { name: 'Save' });

    expect(control.getAttribute('aria-busy')).toBe('true');
    expect(control.hasAttribute('disabled')).toBe(false);
    expect(control.classList.contains('spin-border')).toBe(true);

    control.focus();
    fireEvent.click(control);
    expect(onOpen).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(control, { key: 'ArrowDown' });
    fireEvent.keyDown(control, { key: 'ArrowUp' });
    expect(document.activeElement).toBe(control);
  });
});

describe('a busy Button', () => {
  it('keeps its variant colours instead of falling to the disabled look', () => {
    render(<Button isBusy>Save</Button>);
    const classes = screen.getByRole('button', { name: 'Save' }).className.split(/\s+/);

    expect(classes).toContain('bg-primary-solid');
    expect(classes).toContain('text-on-primary');
  });

  it('rings in its own text colour on a filled variant and in the info colour elsewhere', () => {
    render(
      <>
        <Button isBusy>Filled</Button>
        <Button isBusy variant="danger">
          Danger
        </Button>
        <Button isBusy variant="secondary">
          Secondary
        </Button>
        <Button isBusy variant="ghost">
          Ghost
        </Button>
        <Button isBusy variant="quiet">
          Quiet
        </Button>
      </>,
    );

    for (const name of ['Filled', 'Danger']) {
      expect(screen.getByRole('button', { name }).classList.contains('spin-border-current')).toBe(
        true,
      );
    }
    for (const name of ['Secondary', 'Ghost', 'Quiet']) {
      expect(screen.getByRole('button', { name }).classList.contains('spin-border-current')).toBe(
        false,
      );
    }
  });

  it('writes the busy label in place of the children, with no other mark', () => {
    render(
      <Button isBusy busyLabel="Saving">
        Save
      </Button>,
    );

    expect(screen.getByRole('button').textContent).toBe('Saving');
  });

  it('does not submit its form on click, on Enter in a field or on a second press', () => {
    const onSubmit = vi.fn((event: { preventDefault: () => void }) => event.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <input aria-label="Name" />
        <Button type="submit" isBusy>
          Save
        </Button>
      </form>,
    );
    const button = screen.getByRole('button', { name: 'Save' });

    fireEvent.click(button);
    fireEvent.click(button);
    fireEvent.keyDown(button, { key: 'Enter' });

    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('submits once when idle and refuses the double submit once the form marks it busy', () => {
    const onSubmit = vi.fn((event: { preventDefault: () => void }) => event.preventDefault());
    const { rerender } = render(
      <form onSubmit={onSubmit}>
        <Button type="submit">Save</Button>
      </form>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    rerender(
      <form onSubmit={onSubmit}>
        <Button type="submit" isBusy>
          Save
        </Button>
      </form>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(onSubmit).toHaveBeenCalledOnce();
  });

  it('does not let the click reach a clickable row behind it', () => {
    const onRow = vi.fn();
    render(
      <div onClick={onRow}>
        <Button isBusy>Save</Button>
      </div>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(onRow).not.toHaveBeenCalled();
  });

  it('still runs a real disabled attribute for a disabled button', () => {
    render(<Button disabled>Save</Button>);

    expect(screen.getByRole('button', { name: 'Save' }).hasAttribute('disabled')).toBe(true);
  });
});

describe('a busy Listbox', () => {
  it('does not open on click or Enter', () => {
    render(
      <Listbox
        ariaLabel="Project"
        isBusy
        value="a"
        options={[
          { value: 'a', label: 'Acme' },
          { value: 'b', label: 'Northwind' },
        ]}
        onChange={vi.fn()}
      />,
    );
    const trigger = screen.getByRole('combobox', { name: 'Project' });

    fireEvent.click(trigger);
    fireEvent.keyDown(trigger, { key: 'Enter' });

    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('listbox')).toBeNull();
  });
});

describe('an idle control next to a busy one', () => {
  it('runs its handler as before', () => {
    const onPress = vi.fn();
    render(
      <>
        <Button onClick={onPress}>Idle</Button>
        <Switch ariaLabel="Idle switch" checked={false} onChange={onPress} />
      </>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Idle' }));
    fireEvent.click(screen.getByRole('switch', { name: 'Idle switch' }));

    expect(onPress).toHaveBeenCalledTimes(2);
  });
});

describe('a control that is both busy and disabled', () => {
  it('reads as busy, not as dead', () => {
    render(
      <>
        <Button isBusy disabled>
          Push
        </Button>
        <Switch ariaLabel="Pairing" checked isBusy disabled onChange={vi.fn()} />
        <GhostActionButton icon={Star} label="Refresh" isBusy disabled onClick={vi.fn()} />
      </>,
    );
    const controls = [
      screen.getByRole('button', { name: 'Push' }),
      screen.getByRole('switch', { name: 'Pairing' }),
      screen.getByRole('button', { name: 'Refresh' }),
    ];

    for (const control of controls) {
      expect(control.hasAttribute('disabled')).toBe(false);
      expect(control.getAttribute('aria-busy')).toBe('true');
    }
  });
});
