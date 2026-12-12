import { KeyFooter, type KeyFooterHint } from '@goodboy/ui';
import type { PaletteEntry } from '../../types';
import { formatCombo } from '../../../../shared/keyboard/formatCombo';

type Props = {
  readonly entry: PaletteEntry | null;
  readonly isActionsLevel: boolean;
  readonly allLabel: string | null;
  readonly hasOtherModes: boolean;
};

const enterLabel = (entry: PaletteEntry): string => {
  if (entry.isBlocked === true) {
    return 'Unavailable';
  }
  if (entry.level !== undefined) {
    return 'Open';
  }
  if (
    entry.kind === 'verb' ||
    entry.kind === 'action' ||
    entry.kind === 'create' ||
    entry.kind === 'next'
  ) {
    return 'Run';
  }
  return 'Open';
};

export const PreviewHints = ({ entry, isActionsLevel, allLabel, hasOtherModes }: Props) => {
  const hints: ReadonlyArray<KeyFooterHint> = [
    ...(entry === null
      ? []
      : [{ keys: formatCombo({ combo: 'Enter' }), label: enterLabel(entry) }]),
    ...(entry?.target?.kind === 'session' && !isActionsLevel
      ? [{ keys: formatCombo({ combo: 'alt+Enter' }), label: 'Open beside' }]
      : []),
    ...(entry !== null && allLabel !== null && allLabel !== entry.label
      ? [{ keys: formatCombo({ combo: 'cmd+Enter' }), label: allLabel }]
      : []),
    ...(!isActionsLevel && entry?.target !== undefined && entry.kind !== 'verb'
      ? [{ keys: '→', label: 'All actions' }]
      : []),
    ...(isActionsLevel ? [{ keys: '←', label: 'Back' }] : []),
    ...(hasOtherModes && !isActionsLevel ? [{ keys: '⇥', label: 'Search' }] : []),
    ...(isActionsLevel ? [] : [{ keys: 'esc', label: 'Close' }]),
  ];
  return <KeyFooter hints={hints} />;
};
