// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyDocumentMaterial, followPointer, sizeBloom } from './material';

type Reduced = { readonly isReduced: boolean };

const mockMotion = ({ isReduced }: Reduced) => {
  vi.stubGlobal('matchMedia', () => ({ matches: isReduced }));
};

type SurfaceParams = { readonly left: number; readonly top: number };

type LightParams = { readonly button: HTMLElement };

const surfaceAt = ({ left, top }: SurfaceParams) => {
  const button = document.createElement('button');
  button.className = 'material-lens';
  const label = document.createElement('span');
  button.append(label);
  document.body.append(button);
  vi.spyOn(button, 'getBoundingClientRect').mockReturnValue(new DOMRect(left, top, 120, 28));
  return { button, label };
};

const lightOf = ({ button }: LightParams) => [
  button.style.getPropertyValue('--material-x'),
  button.style.getPropertyValue('--material-y'),
];

beforeEach(() => {
  document.body.replaceChildren();
  mockMotion({ isReduced: false });
  applyDocumentMaterial({ material: 'glass' });
});

afterEach(() => {
  applyDocumentMaterial({ material: 'solid' });
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('the light that follows the pointer on glass controls', () => {
  it('lights the control under the pointer at the pointer, in its own coordinates', () => {
    const { button, label } = surfaceAt({ left: 100, top: 40 });

    followPointer({ target: label, clientX: 130, clientY: 50 });

    expect(lightOf({ button })).toEqual(['30px', '10px']);
  });

  it('moves the light to the next control and dims the one it left', () => {
    const first = surfaceAt({ left: 0, top: 0 });
    const second = surfaceAt({ left: 200, top: 0 });
    followPointer({ target: first.button, clientX: 10, clientY: 10 });

    followPointer({ target: second.button, clientX: 210, clientY: 4 });

    expect(lightOf({ button: first.button })).toEqual(['', '']);
    expect(lightOf({ button: second.button })).toEqual(['10px', '4px']);
  });

  it('dims when the pointer leaves for a plain surface', () => {
    const { button } = surfaceAt({ left: 0, top: 0 });
    followPointer({ target: button, clientX: 10, clientY: 10 });

    followPointer({ target: document.body, clientX: 400, clientY: 400 });

    expect(lightOf({ button })).toEqual(['', '']);
  });

  it('stays dark when the system asks for less motion', () => {
    mockMotion({ isReduced: true });
    const { button } = surfaceAt({ left: 0, top: 0 });

    followPointer({ target: button, clientX: 10, clientY: 10 });

    expect(lightOf({ button })).toEqual(['', '']);
  });

  it('stays dark on solid surfaces and goes dark when glass is turned off', () => {
    const { button } = surfaceAt({ left: 0, top: 0 });
    followPointer({ target: button, clientX: 10, clientY: 10 });

    applyDocumentMaterial({ material: 'solid' });
    expect(lightOf({ button })).toEqual(['', '']);

    followPointer({ target: button, clientX: 12, clientY: 12 });
    expect(lightOf({ button })).toEqual(['', '']);
  });
});

describe('the press bloom', () => {
  type WidthParams = { readonly width: number };

  const pressedAt = ({ width }: WidthParams) => {
    const row = document.createElement('button');
    row.className = 'material-lens-quiet';
    document.body.append(row);
    vi.spyOn(row, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, width, 32));
    sizeBloom({ target: row });
    return Number(row.style.getPropertyValue('--material-bloom'));
  };

  it('grows a small control by four percent', () => {
    expect(pressedAt({ width: 80 })).toBeCloseTo(1.04);
  });

  it('grows a wide row by a few pixels only, so it never spills out of its container', () => {
    const width = 1100;
    const bloom = pressedAt({ width });

    expect((bloom - 1) * width).toBeLessThanOrEqual(6);
  });
});
