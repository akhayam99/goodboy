import { describe, expect, it, vi } from 'vitest';
import { brandId, type SessionId } from '@goodboy/types';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import type { PaletteEntry } from '../../types';
import { openEntryBeside } from './openEntryBeside';

const openSessionBeside = vi.hoisted(() => vi.fn(async () => ({ isDone: true, sentence: null })));

vi.mock('../../../../shared/navigation/openSessionBeside', () => ({ openSessionBeside }));
vi.mock('../../frecencyStorage', () => ({ recordPaletteUse: vi.fn() }));

const sessionId = brandId<SessionId>({ value: 'session-ledger-core' });

const entryOf = (target: PaletteEntry['target']): PaletteEntry => ({
  key: 'session:ledger-core',
  label: 'Ledger core',
  kind: 'session',
  group: null,
  icon: CONCEPT_ICONS.sessions,
  ...(target === undefined ? {} : { target }),
  run: () => undefined,
});

describe('Alt and Return on a palette row', () => {
  it('opens a session row beside and closes the palette', () => {
    const onClose = vi.fn();

    const isHandled = openEntryBeside({
      entry: entryOf({ kind: 'session', sessionId }),
      onClose,
    });

    expect(isHandled).toBe(true);
    expect(onClose).toHaveBeenCalledOnce();
    expect(openSessionBeside).toHaveBeenCalledWith({ sessionId });
  });

  it('leaves every other row to a plain Return', () => {
    const onClose = vi.fn();

    expect(openEntryBeside({ entry: entryOf(undefined), onClose })).toBe(false);
    expect(openEntryBeside({ entry: null, onClose })).toBe(false);
    expect(onClose).not.toHaveBeenCalled();
  });
});
