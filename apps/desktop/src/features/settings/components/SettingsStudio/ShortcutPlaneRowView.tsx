import { KeyHint } from '@goodboy/ui';
import {
  SHORTCUTS,
  shortcutGlyphs,
  shortcutRangeGlyphs,
} from '../../../../shared/keyboard/registry';
import { shortcutModifierGlyphs } from './shortcutModifierGlyphs';
import type { ShortcutPlaneRow } from './shortcutPlanes';

type Props = {
  readonly plane: ShortcutPlaneRow;
};

export const ShortcutPlaneRowView = ({ plane }: Props) => (
  <li className="flex flex-col gap-tight">
    <div className="flex items-baseline gap-default">
      {plane.modifiers.length > 0 ? (
        <KeyHint keys={shortcutModifierGlyphs({ modifiers: plane.modifiers })} />
      ) : (
        <span className="text-meta text-faint-foreground">A key alone</span>
      )}
      <span className="min-w-0 text-ui text-foreground">{plane.rule}</span>
    </div>
    <ul className="flex flex-wrap items-center gap-x-default gap-y-tight">
      {plane.examples.map((example) => (
        <li key={example.first} className="flex items-center gap-tight text-meta">
          <KeyHint
            keys={
              example.last === undefined
                ? shortcutGlyphs(example.first)
                : shortcutRangeGlyphs({ first: example.first, last: example.last })
            }
          />
          <span className="text-muted-foreground">
            {example.label ?? SHORTCUTS[example.first].label}
          </span>
        </li>
      ))}
    </ul>
  </li>
);
