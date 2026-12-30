import { appScrollIntoView } from '@goodboy/ui';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useListKeys } from '../../../../shared/hooks/useListKeys';
import { focusMailAsk } from '../../view/focusMailAsk';
import type { MailEntry } from '../../view/mailEntryTypes';
import type { MailActions } from '../useMailActions';
import type { MailSelection } from '../useMailSelection';
import { mailPlaceOf, type MailPlace } from './mailPlaceOf';

type Params = {
  readonly entries: ReadonlyArray<MailEntry>;
  readonly selection: MailSelection;
  readonly actions: MailActions;
  readonly onSearch: () => void;
};

type RowParams = { readonly key: string };

const showRow = ({ key }: RowParams): void =>
  appScrollIntoView({
    element: document.querySelector(`[data-mail-row="${CSS.escape(key)}"]`),
    block: 'nearest',
  });

export const useMailKeys = ({ entries, selection, actions, onSearch }: Params): string | null => {
  const [stored, setStored] = useState<MailPlace | null>(null);
  const openKey = selection.entry?.key ?? null;
  const place = mailPlaceOf({ entries, place: stored, openKey });
  if (place !== stored) {
    setStored(place);
  }
  const cursor = place?.key ?? null;
  const latest = useRef(cursor);
  latest.current = cursor;

  useEffect(() => {
    if (openKey === null && latest.current !== null) {
      showRow({ key: latest.current });
    }
  }, [openKey]);

  const isAsking = useRef(false);
  useEffect(() => {
    if (isAsking.current && openKey !== null) {
      focusMailAsk();
    }
    isAsking.current = false;
  }, [openKey]);

  const reachable = selection.group?.entries ?? entries;
  const entryOf = useCallback(
    ({ key }: RowParams) => reachable.find((entry) => entry.key === key),
    [reachable],
  );

  const moveTo = useCallback(
    (key: string) => {
      const entry = entryOf({ key });
      if (openKey !== null && entry !== undefined) {
        selection.open({ entry });
        return;
      }
      const index = entries.findIndex((candidate) => candidate.key === key);
      setStored({ key, index, isLeaving: false });
      showRow({ key });
    },
    [entryOf, entries, openKey, selection],
  );
  const openAt = useCallback(
    (key: string) => {
      const entry = entryOf({ key });
      if (entry !== undefined) {
        selection.open({ entry });
      }
    },
    [entryOf, selection],
  );
  const askAt = useCallback(
    (key: string | null) => {
      if (openKey !== null) {
        focusMailAsk();
        return;
      }
      if (key !== null) {
        isAsking.current = true;
        openAt(key);
      }
    },
    [openAt, openKey],
  );
  const dismissAt = useCallback(
    (key: string) => {
      const entry = openKey === key ? selection.entry : entryOf({ key });
      if (entry === null || entry === undefined) {
        return;
      }
      setStored((current) => (current === null ? null : { ...current, isLeaving: true }));
      void actions.done({ entry }).then((isDone) => {
        if (isDone) {
          return;
        }
        setStored((current) => (current?.key === key ? { ...current, isLeaving: false } : current));
      });
    },
    [entryOf, actions, openKey, selection],
  );

  useListKeys({
    keys: reachable.map((entry) => entry.key),
    selectedKey: cursor,
    onSelect: moveTo,
    onActivate: openAt,
    onDismiss: dismissAt,
    onAsk: askAt,
    onSearch,
  });

  return cursor;
};
