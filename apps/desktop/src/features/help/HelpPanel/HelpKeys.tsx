import { KeyHint } from '@goodboy/ui';
import { SHORTCUTS, shortcutGlyphs, type ShortcutId } from '../../../shared/keyboard/registry';
import { HelpSection } from './HelpSection';

type Props = {
  readonly ids: ReadonlyArray<ShortcutId>;
};

export const HelpKeys = ({ ids }: Props) => (
  <HelpSection title="Keys on this page">
    {ids.map((id) => (
      <li key={id} className="flex items-center justify-between gap-default px-2 py-1">
        <span className="min-w-0 truncate text-ui text-foreground">{SHORTCUTS[id].label}</span>
        <KeyHint keys={shortcutGlyphs(id)} />
      </li>
    ))}
  </HelpSection>
);
