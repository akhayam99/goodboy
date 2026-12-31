// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { platform } = vi.hoisted(() => {
  const platform: { current: 'darwin' | 'linux' | 'win32' } = { current: 'darwin' };
  return { platform };
});

vi.mock('../platform', () => ({ currentPlatform: () => platform.current }));

import { eventMatches, registerShortcut } from './dispatcher';
import { letterHold } from './letterHold';
import { SHORTCUTS, type ShortcutEntry } from './registry';

const cleanups: Array<() => void> = [];

afterEach(() => {
  while (cleanups.length > 0) {
    cleanups.pop()?.();
  }
  document.body.innerHTML = '';
  letterHold.isOn = false;
  platform.current = 'darwin';
});

const bind = (id: Parameters<typeof registerShortcut>[0], handler: () => void) => {
  cleanups.push(registerShortcut(id, handler));
};

const keyEvent = (init: KeyboardEventInit): KeyboardEvent => {
  const event = new KeyboardEvent('keydown', { cancelable: true, bubbles: true, ...init });
  const altGraph = init.modifierAltGraph === true;
  Object.defineProperty(event, 'getModifierState', {
    value: (key: string) => (key === 'AltGraph' ? altGraph : false),
  });
  return event;
};

const press = (init: KeyboardEventInit): KeyboardEvent => {
  const event = keyEvent(init);
  window.dispatchEvent(event);
  return event;
};

const typeInto = ({
  target,
  init,
}: {
  readonly target: HTMLElement;
  readonly init: KeyboardEventInit;
}): KeyboardEvent => {
  const event = keyEvent(init);
  target.dispatchEvent(event);
  return event;
};

describe('shortcut dispatcher on darwin', () => {
  beforeEach(() => {
    platform.current = 'darwin';
  });

  it('fires a shifted bracket, which the character-based matcher could never see', () => {
    const onPrev = vi.fn();
    bind('session.prev', onPrev);

    press({ key: '{', code: 'BracketLeft', metaKey: true, shiftKey: true });

    expect(onPrev).toHaveBeenCalledOnce();
  });

  it('fires an option letter, which macOS composes into another character', () => {
    const onAgents = vi.fn();
    bind('session.spawned', onAgents);

    press({ key: 'å', code: 'KeyA', metaKey: true, altKey: true });

    expect(onAgents).toHaveBeenCalledOnce();
  });

  it('still fires while the caret sits in a textarea', () => {
    const onPalette = vi.fn();
    bind('palette.open', onPalette);
    const textarea = document.createElement('textarea');
    document.body.appendChild(textarea);
    textarea.focus();

    press({ key: 'k', code: 'KeyK', metaKey: true });

    expect(onPalette).toHaveBeenCalledOnce();
  });

  it('leaves an unclaimed combo to the browser instead of swallowing it', () => {
    bind('palette.open', vi.fn());

    const event = press({ key: 'k', code: 'KeyK', metaKey: true, altKey: true });

    expect(event.defaultPrevented).toBe(false);
  });

  it('does not confuse two combos that differ only by a modifier', () => {
    const onResolve = vi.fn();
    const onReload = vi.fn();
    bind('lens.review', onResolve);
    bind('view.reload', onReload);

    press({ key: 'r', code: 'KeyR', metaKey: true });

    expect(onReload).toHaveBeenCalledOnce();
    expect(onResolve).not.toHaveBeenCalled();
  });

  it('stops listening for a shortcut once its owner unmounts', () => {
    const onPalette = vi.fn();
    const off = registerShortcut('palette.open', onPalette);
    off();

    press({ key: 'k', code: 'KeyK', metaKey: true });

    expect(onPalette).not.toHaveBeenCalled();
  });

  it('matches on the physical code and every modifier', () => {
    const entry = SHORTCUTS['palette.open'];
    expect(
      eventMatches({ event: new KeyboardEvent('keydown', { code: 'KeyK', metaKey: true }), entry }),
    ).toBe(true);
    expect(
      eventMatches({
        event: new KeyboardEvent('keydown', { code: 'KeyK', metaKey: true, shiftKey: true }),
        entry,
      }),
    ).toBe(false);
  });

  it('ignores the ctrl spelling of a combo, which belongs to the terminal here', () => {
    const onPalette = vi.fn();
    bind('palette.open', onPalette);

    press({ key: 'k', code: 'KeyK', ctrlKey: true });

    expect(onPalette).not.toHaveBeenCalled();
  });
});

describe('shortcut dispatcher off darwin', () => {
  beforeEach(() => {
    platform.current = 'linux';
  });

  it('fires the command plane on ctrl, which is the only modifier the platform sends', () => {
    const onPalette = vi.fn();
    bind('palette.open', onPalette);

    press({ key: 'k', code: 'KeyK', ctrlKey: true });

    expect(onPalette).toHaveBeenCalledOnce();
  });

  it('never fires on the command key, which no keyboard here carries', () => {
    const onPalette = vi.fn();
    bind('palette.open', onPalette);

    press({ key: 'k', code: 'KeyK', metaKey: true });

    expect(onPalette).not.toHaveBeenCalled();
  });

  it('keeps the session and lens planes on their own modifiers', () => {
    const onPrev = vi.fn();
    const onAgents = vi.fn();
    bind('session.prev', onPrev);
    bind('session.spawned', onAgents);

    press({ key: '{', code: 'BracketLeft', ctrlKey: true, shiftKey: true });
    press({ key: 'A', code: 'KeyA', ctrlKey: true, shiftKey: true, altKey: true });

    expect(onPrev).toHaveBeenCalledOnce();
    expect(onAgents).toHaveBeenCalledOnce();
  });

  it('still separates two combos that differ only by a modifier', () => {
    const onResolve = vi.fn();
    const onReload = vi.fn();
    bind('lens.review', onResolve);
    bind('view.reload', onReload);

    press({ key: 'r', code: 'KeyR', ctrlKey: true });

    expect(onReload).toHaveBeenCalledOnce();
    expect(onResolve).not.toHaveBeenCalled();
  });

  it('resolves every registry combo to ctrl and never to the command key', () => {
    for (const entry of Object.values(SHORTCUTS)) {
      const combo: string = 'offMacCombo' in entry ? entry.offMacCombo : entry.combo;
      if (!combo.includes('cmd') && !combo.includes('ctrl')) {
        continue;
      }
      const code = combo.split('+').at(-1) ?? '';
      const shiftKey = combo.includes('shift');
      const altKey = combo.includes('alt');
      expect(
        eventMatches({
          event: new KeyboardEvent('keydown', { code, ctrlKey: true, shiftKey, altKey }),
          entry,
        }),
        `${combo} does not resolve to ctrl`,
      ).toBe(true);
      expect(
        eventMatches({
          event: new KeyboardEvent('keydown', { code, metaKey: true, shiftKey, altKey }),
          entry,
        }),
        `${combo} still answers to the command key`,
      ).toBe(false);
    }
  });

  it('resolves a combo without the command key to the bare keys, never to ctrl', () => {
    for (const entry of Object.values(SHORTCUTS)) {
      const shaped: ShortcutEntry = entry;
      const combo: string = shaped.offMacCombo ?? shaped.combo;
      if (combo.includes('cmd') || combo.includes('ctrl')) {
        continue;
      }
      const code = combo.split('+').at(-1) ?? '';
      const shiftKey = combo.includes('shift');
      const altKey = combo.includes('alt');
      expect(
        eventMatches({ event: new KeyboardEvent('keydown', { code, shiftKey, altKey }), entry }),
      ).toBe(true);
      expect(
        eventMatches({
          event: new KeyboardEvent('keydown', { code, ctrlKey: true, shiftKey, altKey }),
          entry,
        }),
      ).toBe(false);
    }
  });
});

describe('typing wins over the lens plane off darwin', () => {
  beforeEach(() => {
    platform.current = 'win32';
  });

  it('lets an AltGr character through instead of opening a lens', () => {
    const onReview = vi.fn();
    bind('lens.review', onReview);

    const event = press({
      key: '@',
      code: 'KeyR',
      ctrlKey: true,
      altKey: true,
      modifierAltGraph: true,
    });

    expect(onReview).not.toHaveBeenCalled();
    expect(event.defaultPrevented).toBe(false);
  });

  it('ignores a ctrl and alt combo typed into a textarea', () => {
    const onDecisions = vi.fn();
    bind('lens.context', onDecisions);
    const textarea = document.createElement('textarea');
    document.body.appendChild(textarea);
    textarea.focus();

    const event = typeInto({
      target: textarea,
      init: { key: '€', code: 'KeyC', ctrlKey: true, altKey: true },
    });

    expect(onDecisions).not.toHaveBeenCalled();
    expect(event.defaultPrevented).toBe(false);
  });

  it('still fires the lens combo outside an editable field', () => {
    const onAgents = vi.fn();
    bind('session.spawned', onAgents);

    press({ key: 'A', code: 'KeyA', ctrlKey: true, shiftKey: true, altKey: true });

    expect(onAgents).toHaveBeenCalledOnce();
  });

  it('leaves a bare Ctrl+Alt chord to the desktop', () => {
    const onAgents = vi.fn();
    bind('session.spawned', onAgents);

    press({ key: 'a', code: 'KeyA', ctrlKey: true, altKey: true });

    expect(onAgents).not.toHaveBeenCalled();
  });

  it('keeps the darwin option plane working inside a textarea', () => {
    platform.current = 'darwin';
    const onAgents = vi.fn();
    bind('session.spawned', onAgents);
    const textarea = document.createElement('textarea');
    document.body.appendChild(textarea);
    textarea.focus();

    typeInto({ target: textarea, init: { key: 'å', code: 'KeyA', metaKey: true, altKey: true } });

    expect(onAgents).toHaveBeenCalledOnce();
  });
});

describe('shortcut dispatcher with a bare key', () => {
  beforeEach(() => {
    platform.current = 'darwin';
  });

  const focusInto = (tag: string): HTMLElement => {
    const element = document.createElement(tag);
    document.body.appendChild(element);
    element.focus();
    return element;
  };

  it('fires a bare key and hands the event to the handler', () => {
    const onJump = vi.fn();
    bind('diff.fileDown', onJump);

    const event = press({ key: 'j', code: 'KeyJ' });

    expect(onJump).toHaveBeenCalledWith(event);
    expect(event.defaultPrevented).toBe(true);
  });

  it('never fires a bare key with a modifier held', () => {
    const onJump = vi.fn();
    bind('diff.fileDown', onJump);

    press({ key: 'j', code: 'KeyJ', shiftKey: true });
    press({ key: 'j', code: 'KeyJ', metaKey: true });

    expect(onJump).not.toHaveBeenCalled();
  });

  it.each(['input', 'textarea', 'select'])('leaves a bare key to a focused %s', (tag) => {
    const onJump = vi.fn();
    bind('diff.fileDown', onJump);
    const field = focusInto(tag);

    const event = typeInto({ target: field, init: { key: 'j', code: 'KeyJ' } });

    expect(onJump).not.toHaveBeenCalled();
    expect(event.defaultPrevented).toBe(false);
  });

  it('leaves a bare key to the terminal', () => {
    const onJump = vi.fn();
    bind('diff.fileDown', onJump);
    const terminal = document.createElement('div');
    terminal.className = 'xterm';
    const surface = document.createElement('textarea');
    terminal.appendChild(surface);
    document.body.appendChild(terminal);
    surface.focus();

    const event = press({ key: 'j', code: 'KeyJ' });

    expect(onJump).not.toHaveBeenCalled();
    expect(event.defaultPrevented).toBe(false);
  });

  it('leaves a bare key alone while a modal dialog is open', () => {
    const onJump = vi.fn();
    bind('diff.fileDown', onJump);
    const dialog = document.createElement('div');
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    document.body.appendChild(dialog);

    press({ key: 'j', code: 'KeyJ' });

    expect(onJump).not.toHaveBeenCalled();
  });

  it('gives Enter to the voice card before the page row registered under it', () => {
    const onRow = vi.fn();
    const onConfirm = vi.fn();
    bind('list.open', onRow);
    bind('voice.confirmStep', onConfirm);

    press({ key: 'Enter', code: 'Enter' });

    expect(onConfirm).toHaveBeenCalledOnce();
    expect(onRow).not.toHaveBeenCalled();
  });

  it('rests the letters after a half typed word, never Enter, Escape or a digit', () => {
    const onJump = vi.fn();
    const onOthers = vi.fn();
    bind('diff.fileDown', onJump);
    bind('voice.confirmStep', onOthers);
    bind('voice.pickFirst', onOthers);
    bind('overlay.close', onOthers);
    letterHold.isOn = true;

    press({ key: 'j', code: 'KeyJ' });
    press({ key: 'Enter', code: 'Enter' });
    press({ key: '1', code: 'Digit1' });
    press({ key: 'Escape', code: 'Escape' });

    expect(onJump).not.toHaveBeenCalled();
    expect(onOthers).toHaveBeenCalledTimes(3);
  });

  it('leaves a bare key that a handler below already claimed', () => {
    const onJump = vi.fn();
    bind('diff.fileDown', onJump);
    const button = focusInto('button');
    button.addEventListener('keydown', (event) => event.preventDefault());

    typeInto({ target: button, init: { key: 'j', code: 'KeyJ' } });

    expect(onJump).not.toHaveBeenCalled();
  });

  it('still fires a modified combo inside a field', () => {
    const onPalette = vi.fn();
    bind('palette.open', onPalette);
    const field = focusInto('input');

    typeInto({ target: field, init: { key: 'k', code: 'KeyK', metaKey: true } });

    expect(onPalette).toHaveBeenCalledOnce();
  });
});

describe('shortcut dispatcher with a handler that can decline', () => {
  beforeEach(() => {
    platform.current = 'darwin';
  });

  it('leaves the key to the browser when the handler declines', () => {
    const handler = vi.fn(() => false);
    cleanups.push(registerShortcut('selection.all', handler, { canDecline: true }));

    const event = press({ code: 'KeyA', metaKey: true });

    expect(handler).toHaveBeenCalledTimes(1);
    expect(event.defaultPrevented).toBe(false);
  });

  it('claims the key once the handler takes it', () => {
    cleanups.push(registerShortcut('selection.all', () => true, { canDecline: true }));

    const event = press({ code: 'KeyA', metaKey: true });

    expect(event.defaultPrevented).toBe(true);
  });

  it('lets a text field keep select all, which the registry marks as the field own', () => {
    const handler = vi.fn(() => true);
    cleanups.push(registerShortcut('selection.all', handler, { canDecline: true }));
    const field = document.createElement('textarea');
    document.body.append(field);

    const event = typeInto({ target: field, init: { code: 'KeyA', metaKey: true } });

    expect(handler).not.toHaveBeenCalled();
    expect(event.defaultPrevented).toBe(false);
  });

  it('still claims first for a handler that never declines', () => {
    const handler = vi.fn();
    cleanups.push(registerShortcut('palette.open', handler));

    const event = press({ code: 'KeyK', metaKey: true });

    expect(handler).toHaveBeenCalledTimes(1);
    expect(event.defaultPrevented).toBe(true);
  });
});

describe('contextual history undo', () => {
  it('takes precedence over app undo and releases the chord when the page closes', () => {
    const app = vi.fn();
    const history = vi.fn();
    bind('app.undo', app);
    const release = registerShortcut('history.undo', history);
    press({ code: 'KeyZ', metaKey: true });
    expect(history).toHaveBeenCalledTimes(1);
    expect(app).not.toHaveBeenCalled();
    release();
    press({ code: 'KeyZ', metaKey: true });
    expect(app).toHaveBeenCalledTimes(1);
  });
});

describe('shortcut dispatcher with a shortcut matched on its typed character', () => {
  beforeEach(() => {
    platform.current = 'darwin';
  });

  it('fires help on the question mark of a US layout', () => {
    const onHelp = vi.fn();
    bind('help.toggle', onHelp);

    press({ key: '?', code: 'Slash', shiftKey: true });

    expect(onHelp).toHaveBeenCalledOnce();
  });

  it('fires help on the question mark of an ISO layout, which sits on another key', () => {
    const onHelp = vi.fn();
    bind('help.toggle', onHelp);

    press({ key: '?', code: 'Minus', shiftKey: true });

    expect(onHelp).toHaveBeenCalledOnce();
  });

  it('does not fire help on a key that types another character', () => {
    const onHelp = vi.fn();
    bind('help.toggle', onHelp);

    press({ key: '_', code: 'Slash', shiftKey: true });
    press({ key: '/', code: 'Slash' });

    expect(onHelp).not.toHaveBeenCalled();
  });

  it('still yields to a text field', () => {
    const onHelp = vi.fn();
    bind('help.toggle', onHelp);
    const input = document.createElement('input');
    document.body.appendChild(input);
    input.focus();

    typeInto({ target: input, init: { key: '?', code: 'Minus', shiftKey: true } });

    expect(onHelp).not.toHaveBeenCalled();
  });

  it('falls back to the physical code when the layout reports no character', () => {
    const onHelp = vi.fn();
    bind('help.toggle', onHelp);

    press({ key: 'Unidentified', code: 'Slash', shiftKey: true });

    expect(onHelp).toHaveBeenCalledOnce();
  });

  it('does not fire help with the command key held', () => {
    const onHelp = vi.fn();
    bind('help.toggle', onHelp);

    press({ key: '?', code: 'Slash', shiftKey: true, metaKey: true });

    expect(onHelp).not.toHaveBeenCalled();
  });
});
