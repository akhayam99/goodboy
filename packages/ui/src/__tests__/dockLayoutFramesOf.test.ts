// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import type { DockGridCell, DockGridSpec } from '../dockGridSpec';
import { dockLayoutFramesOf } from '../layoutMotion/dockLayoutFramesOf';
import { dockLayoutSignatureOf } from '../layoutMotion/dockLayoutSignatureOf';

type CellParams = {
  readonly key: string;
};

const cellOf = ({ key }: CellParams): DockGridCell => ({ key, sizing: 'side' });

const specOf = (
  columns: ReadonlyArray<ReadonlyArray<string>>,
  maximized?: string,
): DockGridSpec => ({
  columns: columns.map((column) => column.map((key) => cellOf({ key }))),
  focus: 'terminal',
  maximized,
  onFocus: () => undefined,
});

afterEach(() => {
  document.body.replaceChildren();
});

describe('dockLayoutFramesOf', () => {
  it('names the aside, the foot, the dock panes and the bottom panes', () => {
    const root = document.createElement('div');
    root.innerHTML = [
      '<div data-drawer-main></div>',
      '<aside><div data-dock-pane="terminal"></div><div data-dock-pane="browser"></div></aside>',
      '<div data-dock-foot><div data-dock-bottom-pane="monitoring"></div></div>',
    ].join('');
    document.body.append(root);

    const frames = dockLayoutFramesOf({ root });

    expect(frames.map((frame) => frame.id)).toEqual([
      'aside',
      'foot',
      'pane:terminal',
      'pane:browser',
      'bottom:monitoring',
    ]);
    const [aside, foot, pane, , bottom] = frames;
    expect(aside).toMatchObject({ isTrack: true, isAnchoredRight: true, isAnchoredBottom: false });
    expect(foot).toMatchObject({ isTrack: true, isAnchoredRight: false, isAnchoredBottom: true });
    expect(pane).toMatchObject({ isTrack: false, isAnchoredRight: true, isFlex: false });
    expect(bottom).toMatchObject({ isTrack: false, isFlex: true });
    expect(pane?.anchor).toBe(root.querySelector('aside'));
  });

  it('finds nothing in a root without a dock', () => {
    const root = document.createElement('div');

    expect(dockLayoutFramesOf({ root })).toEqual([]);
  });
});

describe('dockLayoutSignatureOf', () => {
  const base = { isDockShown: true, isDetailShown: false, mode: 'push' };

  it('changes with the structure and the maximized pane, not with a size', () => {
    const one = dockLayoutSignatureOf({ ...base, spec: specOf([['terminal']]) });
    const two = dockLayoutSignatureOf({ ...base, spec: specOf([['terminal'], ['browser']]) });
    const maximized = dockLayoutSignatureOf({
      ...base,
      spec: specOf([['terminal']], 'terminal'),
    });
    const resized = dockLayoutSignatureOf({
      ...base,
      spec: { ...specOf([['terminal']]), splits: { terminal: 0.7 } },
    });

    expect(new Set([one, two, maximized]).size).toBe(3);
    expect(resized).toBe(one);
  });

  it('changes when the dock opens or the mode changes', () => {
    const spec = specOf([['terminal']]);

    expect(dockLayoutSignatureOf({ ...base, spec })).not.toBe(
      dockLayoutSignatureOf({ ...base, spec, isDockShown: false }),
    );
    expect(dockLayoutSignatureOf({ ...base, spec })).not.toBe(
      dockLayoutSignatureOf({ ...base, spec, mode: 'overlay' }),
    );
  });
});
