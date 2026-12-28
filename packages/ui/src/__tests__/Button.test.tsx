// @vitest-environment happy-dom

import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import {
  BUTTON_SIZE_CLASSES,
  BUTTON_VARIANT_CLASSES,
  Button,
  type ButtonSize,
  type ButtonVariant,
} from '../components/Button';
import { FOCUS_RING } from '../focusRing';

const HEIGHT_BY_SIZE = { xs: 'h-6', sm: 'h-7', md: 'h-8' } as const satisfies Record<
  Exclude<ButtonSize, 'word'>,
  string
>;

const VARIANTS = [
  'primary',
  'secondary',
  'ghost',
  'danger',
  'quiet',
  'ghost-danger',
  'setting',
  'fact',
] as const satisfies ReadonlyArray<ButtonVariant>;

describe('Button', () => {
  afterEach(cleanup);

  it('draws a setting with no border at rest and the border on hover and keyboard focus', () => {
    render(
      <Button variant="setting" size="xs">
        Limit
      </Button>,
    );
    const classes = screen.getByRole('button', { name: 'Limit' }).className.split(/\s+/);

    expect(classes).toContain('border-transparent');
    expect(classes).not.toContain('border-border');
    expect(classes).toContain('hover:border-border');
    expect(classes).toContain('focus-visible:border-border');
    expect(classes).not.toContain('bg-fill');
  });

  it('draws a fact as a muted word with a dotted underline and the hover fill while open', () => {
    render(
      <Button variant="fact" size="xs" aria-expanded>
        Ask first
      </Button>,
    );
    const classes = screen.getByRole('button', { name: 'Ask first' }).className.split(/\s+/);

    expect(classes).toContain('text-muted-foreground');
    expect(classes).toContain('decoration-dotted');
    expect(classes).toContain('aria-expanded:bg-hover');
    expect(classes).toContain('border-0');
  });

  it('draws a secondary as one flat fill, with no shadow and an edge only More contrast paints', () => {
    render(
      <Button variant="secondary" size="sm">
        Copy branch
      </Button>,
    );
    const classes = screen.getByRole('button', { name: 'Copy branch' }).className.split(/\s+/);

    expect(classes).toContain('bg-button-secondary');
    expect(classes).toContain('border-button-edge');
    expect(classes.filter((name) => /^(?:shadow|material)-/.test(name))).toEqual([]);
  });

  it('draws busy as a ring on its own edge, with no dot and no spinner', () => {
    const { container } = render(<Button isBusy>Save</Button>);
    const button = screen.getByRole('button', { name: 'Save' });

    expect(button.getAttribute('aria-busy')).toBe('true');
    expect(button.classList.contains('spin-border')).toBe(true);
    expect(container.querySelector('svg')).toBeNull();
    expect(container.querySelector('.motion-safe\\:animate-soft-pulse')).toBeNull();
  });

  it('keeps the busy label instead of the children when given one', () => {
    render(
      <Button isBusy busyLabel="Saving">
        Save
      </Button>,
    );
    expect(screen.getByRole('button', { name: 'Saving' })).toBeDefined();
  });

  it('reads busy as aria-busy and aria-disabled, never as the disabled attribute', () => {
    render(<Button isBusy>Save</Button>);
    const button = screen.getByRole('button', { name: 'Save' });

    expect(button.hasAttribute('disabled')).toBe(false);
    expect(button.getAttribute('aria-disabled')).toBe('true');
  });

  it('keeps the busy aria values over the ones a caller passes', () => {
    render(
      <Button isBusy aria-disabled={false} aria-busy={false}>
        Save
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'Save' });

    expect(button.getAttribute('aria-busy')).toBe('true');
    expect(button.getAttribute('aria-disabled')).toBe('true');
  });

  it('passes the aria values of a caller through while idle', () => {
    render(<Button aria-disabled={false}>Save</Button>);

    expect(screen.getByRole('button', { name: 'Save' }).getAttribute('aria-disabled')).toBe(
      'false',
    );
  });

  it('uses the shared focus treatment', () => {
    render(<Button>Save</Button>);
    const classes = screen.getByRole('button', { name: 'Save' }).className.split(' ');
    expect(classes).toEqual(expect.arrayContaining(FOCUS_RING.split(' ')));
  });

  it('draws the hover and the focus of a flush button on one shape past its words', () => {
    render(
      <Button variant="ghost" size="xs" isFlush>
        1 agent
      </Button>,
    );
    const classes = screen.getByRole('button', { name: '1 agent' }).className.split(/\s+/);

    expect(classes).toEqual(
      expect.arrayContaining(['before:-inset-x-2', 'hover:before:bg-hover', 'hover:bg-none']),
    );
    expect(classes).toContain('focus-visible:before:ring-2');
    expect(classes).toContain('focus-visible:ring-0');
    expect(classes).not.toContain('focus-visible:ring-2');
  });

  it('draws xs, sm and md at 24, 28 and 32 and names its size', () => {
    render(
      <>
        <Button size="xs">Extra</Button>
        <Button size="sm">Small</Button>
        <Button size="md">Medium</Button>
      </>,
    );

    for (const [label, size] of [
      ['Extra', 'xs'],
      ['Small', 'sm'],
      ['Medium', 'md'],
    ] as const) {
      const button = screen.getByRole('button', { name: label });
      expect(button.getAttribute('data-size')).toBe(size);
      expect(button.className.split(' ')).toContain(HEIGHT_BY_SIZE[size]);
    }
  });

  it('defaults to sm so an unsized button sits at 28', () => {
    render(<Button>Save</Button>);
    const button = screen.getByRole('button', { name: 'Save' });

    expect(button.getAttribute('data-size')).toBe('sm');
    expect(button.className.split(' ')).toContain('h-7');
    expect(button.className.split(' ')).not.toContain('h-8');
  });

  it('spaces the icon by 4 at xs and by 8 above it', () => {
    expect(BUTTON_SIZE_CLASSES.xs.split(' ')).toContain('gap-1');
    expect(BUTTON_SIZE_CLASSES.sm.split(' ')).toContain('gap-2');
    expect(BUTTON_SIZE_CLASSES.md.split(' ')).toContain('gap-2');
  });

  it('offers exactly the ladder of variants, and the word that only a sentence uses', () => {
    expect(Object.keys(BUTTON_VARIANT_CLASSES).sort()).toEqual([...VARIANTS, 'word'].sort());
    expect(BUTTON_VARIANT_CLASSES.quiet).toContain('text-muted-foreground');
    expect(BUTTON_VARIANT_CLASSES['ghost-danger']).toContain('text-danger');
    expect(BUTTON_VARIANT_CLASSES['ghost-danger']).not.toContain('bg-danger ');
  });

  it('keeps every variant as an enabled button', () => {
    render(
      <>
        {VARIANTS.map((variant) => (
          <Button key={variant} variant={variant}>
            {variant}
          </Button>
        ))}
      </>,
    );

    for (const variant of VARIANTS) {
      expect(screen.getByRole('button', { name: variant }).hasAttribute('disabled')).toBe(false);
    }
  });

  it('shows a disabled button as the fill with the disabled label, never as half opacity', () => {
    render(
      <>
        {VARIANTS.map((variant) => (
          <Button key={variant} variant={variant} disabled>
            {variant}
          </Button>
        ))}
      </>,
    );

    for (const variant of VARIANTS) {
      const classes = screen.getByRole('button', { name: variant }).className;
      expect(classes).toContain('disabled:text-disabled-foreground');
      expect(classes).not.toContain('opacity-50');
    }
    expect(BUTTON_VARIANT_CLASSES.primary).toContain('disabled:bg-fill');
  });
});

describe('Button shape', () => {
  it('is a capsule unless the caller draws its own radius', () => {
    render(
      <>
        <Button>Plain</Button>
        <Button className="rounded-lg">Tile</Button>
      </>,
    );
    expect(screen.getByRole('button', { name: 'Plain' }).className.split(' ')).toContain(
      'rounded-full',
    );
    expect(screen.getByRole('button', { name: 'Tile' }).className.split(' ')).not.toContain(
      'rounded-full',
    );
  });
});
