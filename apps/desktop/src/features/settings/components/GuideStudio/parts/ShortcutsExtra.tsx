import { KeyHint } from '@goodboy/ui';
import {
  SHORTCUTS,
  shortcutGlyphs,
  type ShortcutId,
} from '../../../../../shared/keyboard/registry';
import { Block } from './Block';

const GUIDE_SHORTCUTS: ReadonlyArray<ShortcutId> = [
  'palette.open',
  'session.new',
  'session.board',
  'workspace.switcher',
  'nav.back',
  'nav.forward',
  'innerColumn.toggle',
  'settings.open',
  'settings.shortcuts',
];

type Props = Record<never, never>;

export const ShortcutsExtra = ({}: Props) => (
  <Block title="First keys to learn">
    <ul className="flex flex-col gap-tight">
      {GUIDE_SHORTCUTS.map((id) => (
        <li key={id} className="flex items-center justify-between gap-tight">
          <span className="text-ui text-foreground">{SHORTCUTS[id].label}</span>
          <KeyHint keys={shortcutGlyphs(id)} />
        </li>
      ))}
    </ul>
  </Block>
);
