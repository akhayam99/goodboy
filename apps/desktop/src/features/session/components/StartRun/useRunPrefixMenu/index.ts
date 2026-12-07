import { useCallback, useMemo, useState } from 'react';
import type { Workflow } from '@goodboy/types';
import { EMPTY_ARRAY } from '../../../../../store';
import { parseQuery } from '../../../../quick-actions/grammar';
import { buildWorkflowActions } from '../../../../quick-actions/registry';
import type { QuickActionItem } from '../../../../quick-actions/types';
import type { RunAs } from '../../../startRun/runAsOf';
import { RUN_ROUTE_COPY } from '../../../startRun/runRouteCopy';

type Params = {
  readonly text: string;
  readonly presets: ReadonlyArray<Workflow>;
  readonly setText: (text: string) => void;
  readonly onPick: (runAs: RunAs) => void;
};

const PREFIX_ONLY = /^\s*~[^\s]*$/;

export const useRunPrefixMenu = ({ text, presets, setText, onPick }: Params) => {
  const [dismissedText, setDismissedText] = useState<string | null>(null);
  const parsed = useMemo(() => parseQuery(text), [text]);
  const isPrefix = PREFIX_ONLY.test(text) && parsed.prefix?.symbol === '~';

  const pick = useCallback(
    (runAs: RunAs): void => {
      setText('');
      setDismissedText(null);
      onPick(runAs);
    },
    [onPick, setText],
  );

  const items = useMemo<ReadonlyArray<QuickActionItem>>(() => {
    if (!isPrefix) {
      return EMPTY_ARRAY;
    }
    const all = buildWorkflowActions(presets, (preset) =>
      pick({ kind: 'preset', presetId: preset.id }),
    );
    const query = parsed.query.toLowerCase();
    return query === '' ? all : all.filter((item) => item.label.toLowerCase().includes(query));
  }, [isPrefix, parsed.query, pick, presets]);

  const dismiss = useCallback(() => setDismissedText(text), [text]);
  const onSelect = useCallback((item: QuickActionItem) => item.perform(), []);

  return {
    isOpen: isPrefix && dismissedText !== text,
    items,
    emptyHint: RUN_ROUTE_COPY.runAs.emptyPresets,
    dismiss,
    onSelect,
  };
};
