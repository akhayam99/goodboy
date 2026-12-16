import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { ChevronRight } from '@goodboy/ui/icons';
import { allActionsEntryOf } from '../../allActionsEntryOf';
import { Divider } from '@goodboy/ui';
import { NAMES } from '../../../../shared/utils/names';
import { parseQuery } from '../../../quick-actions/grammar';
import {
  buildCommandList,
  defaultCommandKey,
  flattenRows,
  type CommandRow,
  type VoicePhraseOf,
} from '../../commandList';
import { levelListOf } from '../../levelListOf';
import { ASK_KEYS, askEntries } from '../../sources/askEntries';
import { voicePhraseEntry } from '../../sources/voicePhraseEntry';
import { isAnswerablePhrase } from '../../../voice/isAnswerablePhrase';
import { phraseKindOf } from '../../../voice/phraseKindOf';
import { voicePortsOf } from '../../../voice/voicePortsOf';
import { useAppStore } from '../../../../store';
import { readFrecency, recordPaletteUse } from '../../frecencyStorage';
import { useBrowserEntries } from '../../hooks/useBrowserEntries';
import { useCommandEntries } from '../../hooks/useCommandEntries';
import { useListboxCursor } from '../../../../shared/hooks/useListboxCursor';
import { useNeedsYouEntries } from '../../hooks/useNeedsYouEntries';
import type { SessionPalette } from '../../hooks/useSessionPalette';
import { ALL_CHOICES_ID, type ActionConfirm, type ObjectTarget } from '../../../actions/types';
import { useActionEnv } from '../../../actions/useActionEnv';
import type { PaletteModeProps } from '../../paletteModeTypes';
import { hasOwnPreviewOf, paletteBodyLayoutOf, paletteListMaxHeightOf } from './paletteBodyLayout';
import { sessionOwnFirst } from '../../sources/liveAgentEntries';
import type { PaletteEntry } from '../../types';
import { PaletteInputRow } from '../PaletteOverlay/PaletteInputRow';
import { ScopeChip } from '../PaletteOverlay/ScopeChip';
import type { CommandsLevel } from './CommandsLevel';
import { CommandsList } from './CommandsList';
import { EntryPreview } from './EntryPreview';
import { PreviewHints } from './PreviewHints';
import { sessionIdOfScope } from './sessionIdOfScope';
import { useIsScopeLoaded } from './useIsScopeLoaded';
import { useCommandVerbs } from './useCommandVerbs';
import { useScopeInfo } from './useScopeInfo';
import { VerbConfirm } from './VerbConfirm';
import { canOpenEntryActions } from './canOpenEntryActions';
import { openEntryBeside } from './openEntryBeside';

type Props = PaletteModeProps & {
  readonly palette: SessionPalette | null;
};

const NO_ASKS: ReadonlyArray<PaletteEntry> = [];

const ASK_INSTEAD_TITLE = 'Ask instead';

const SEARCH_TAB_HINT = 'Press Tab to search messages, plans and issues.';

const REGISTRY_LENS_KEYS: ReadonlySet<string> = new Set(['lens:review', 'lens:files']);

const confirmOf = (entry: PaletteEntry): ActionConfirm | null =>
  entry.confirm ?? entry.action?.confirm ?? null;

export const CommandsBody = ({
  query,
  onQueryChange,
  scope,
  onClearScope,
  onSwitchMode,
  onClose,
  modeSwitch,
  palette,
}: Props) => {
  const env = useActionEnv({ origin: 'palette' });
  const voicePorts = useMemo(() => voicePortsOf({ env }), [env]);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const listboxId = useId();
  const [frecency] = useState(readFrecency);
  const [now] = useState(() => Date.now());
  const [level, setLevel] = useState<CommandsLevel | null>(null);
  const [filter, setFilter] = useState('');
  const [confirming, setConfirming] = useState<PaletteEntry | null>(null);

  const scopeInfo = useScopeInfo(scope);
  const scopeTarget: ObjectTarget | null =
    scope === null || scope.kind === 'workspace' ? null : scope;
  const scopeSessionId = sessionIdOfScope({ scope });
  const parentTarget = useMemo<ObjectTarget | null>(
    () =>
      scopeSessionId !== null && scope?.kind !== 'session'
        ? { kind: 'session', sessionId: scopeSessionId }
        : null,
    [scope?.kind, scopeSessionId],
  );
  const entries = useCommandEntries();
  const needsYou = useNeedsYouEntries({ isScoped: scopeTarget !== null });
  const askSessionId =
    scopeTarget?.kind === 'session'
      ? scopeTarget.sessionId
      : parentTarget?.kind === 'session'
        ? parentTarget.sessionId
        : null;
  const browser = useBrowserEntries({ query, scopeSessionId: askSessionId });
  const hasWorkspace = useAppStore((state) => state.currentWorkspaceId !== null);
  const isScopeLoaded = useIsScopeLoaded({ scopeSessionId });
  const activePalette = scopeSessionId === null ? null : palette;

  const {
    scopeVerbs,
    parentVerbs,
    levelVerbs,
    levelChoices,
    liveVerbs,
    pullRequestVerbs,
    taskVerbs,
  } = useCommandVerbs({
    env,
    scopeTarget,
    scopeNoun: scopeInfo?.noun ?? '',
    parentTarget,
    level,
    palette: activePalette,
    isAgentScope: scope?.kind === 'agent',
    isPullRequestScope: scope?.kind === 'pullRequest',
  });

  const sessionList = useMemo(
    () => (scope?.kind === 'session' ? [...scopeVerbs, ...liveVerbs] : scopeVerbs),
    [scope?.kind, scopeVerbs, liveVerbs],
  );
  const parentList = useMemo(
    () => (parentTarget === null ? parentVerbs : [...parentVerbs, ...liveVerbs]),
    [parentTarget, parentVerbs, liveVerbs],
  );

  const allActions = useMemo<PaletteEntry | null>(
    () =>
      scopeSessionId === null || activePalette === null
        ? null
        : allActionsEntryOf({ sessionId: scopeSessionId }),
    [scopeSessionId, activePalette],
  );

  const extra = useMemo(() => {
    const taken = new Set([...sessionList, ...parentList].map((entry) => entry.label));
    return [
      ...(activePalette?.next ?? []),
      ...pullRequestVerbs.filter((entry) => !taken.has(entry.label)),
      ...taskVerbs.filter((entry) => !taken.has(entry.label)),
    ];
  }, [activePalette?.next, pullRequestVerbs, taskVerbs, sessionList, parentList]);

  const pool = useMemo(() => {
    const verbLabels = new Set([...sessionList, ...parentList].map((entry) => entry.label));
    const isSessionScope = scopeTarget?.kind === 'session' || parentTarget !== null;
    return [...entries, ...browser.tabs].filter(
      (entry) =>
        !(
          (entry.kind === 'action' || entry.kind === 'create' || entry.kind === 'page') &&
          verbLabels.has(entry.label)
        ) && !(isSessionScope && REGISTRY_LENS_KEYS.has(entry.key)),
    );
  }, [entries, browser.tabs, sessionList, parentList, scopeTarget, parentTarget]);

  const asks = useMemo(
    () =>
      query.trim() !== '' && parseQuery(query).prefix === null
        ? askEntries({ query, sessionId: askSessionId, leading: browser.opens, hasWorkspace })
        : NO_ASKS,
    [askSessionId, browser.opens, hasWorkspace, query],
  );

  const voicePhraseOf = useMemo<VoicePhraseOf | null>(
    () =>
      query.trim() === '' || parseQuery(query).prefix !== null
        ? null
        : ({ hasSearchResults, hasMatch }) => {
            const read = phraseKindOf({ text: query, hasSearchResults, hasMatch });
            if (read === null) {
              return null;
            }
            const isAnswerable = isAnswerablePhrase({ text: query, commands: voicePorts.commands });
            const kind = isAnswerable ? 'ask' : read.kind;
            return {
              strength: read.strength,
              kind,
              isAnswerable,
              entry: voicePhraseEntry({ phrase: query, kind, ports: voicePorts }),
            };
          },
    [query, voicePorts],
  );

  const builtSections = useMemo(
    () =>
      level === null
        ? buildCommandList({
            voicePhraseOf,
            query,
            entries: pool,
            scopeVerbs: sessionList,
            scopeTitle: scopeInfo === null ? null : `For this ${scopeInfo.noun}`,
            scopeKey: scopeInfo?.key ?? null,
            parentVerbs: parentList,
            parentTitle: parentTarget === null ? null : 'For this session',
            frecency,
            now,
            asks,
            tier: activePalette?.tier ?? null,
            isScopeSession: scope?.kind === 'session',
            allActions,
            next: activePalette?.next ?? [],
            needsYou,
            extra,
          })
        : levelListOf({
            level,
            filter,
            choices: levelChoices,
            verbs: levelVerbs,
            frecency,
            now,
          }),
    [
      level,
      query,
      pool,
      sessionList,
      parentList,
      parentTarget,
      scopeInfo,
      frecency,
      now,
      asks,
      voicePhraseOf,
      activePalette,
      scope?.kind,
      allActions,
      needsYou,
      extra,
      filter,
      levelVerbs,
      levelChoices,
    ],
  );
  const builtOrdered = useMemo(
    () =>
      sessionOwnFirst({
        scopeKind: scope?.kind ?? null,
        isIdle: level === null && query.trim() === '',
        sections: builtSections,
      }),
    [scope?.kind, level, query, builtSections],
  );
  const rows = useMemo(() => flattenRows(builtOrdered), [builtOrdered]);
  const matchText = (level === null ? query : filter).trim();
  const isNoMatch =
    matchText !== '' && isScopeLoaded && rows.every((row) => ASK_KEYS.has(row.item.key));
  const sections = useMemo(
    () =>
      isNoMatch
        ? builtOrdered.map((section, index) =>
            index === 0 && section.title === null && section.rows.length > 0
              ? { ...section, title: ASK_INSTEAD_TITLE }
              : section,
          )
        : builtOrdered,
    [isNoMatch, builtOrdered],
  );
  const listMaxHeight = useMemo(
    () =>
      isNoMatch || sections.length === 0
        ? null
        : paletteListMaxHeightOf({
            sections: sections.map((section) => ({
              hasTitle: section.title !== null,
              rowCount: section.rows.length,
            })),
          }),
    [isNoMatch, sections],
  );
  const rowKeys = useMemo(() => rows.map((row) => row.item.key), [rows]);
  const cursor = useListboxCursor({
    ids: rowKeys,
    listRef,
    listboxId,
    defaultId: level === null ? defaultCommandKey({ query, rows, askKeys: ASK_KEYS }) : null,
  });
  const { optionId, select: selectRow } = cursor;
  const selected: CommandRow | null = rows[cursor.selectedIndex] ?? null;

  useEffect(() => {
    selectRow({ id: null });
  }, [query, filter, level, selectRow]);

  useEffect(() => {
    inputRef.current?.focus();
  }, [level, confirming]);

  const subject = level?.title ?? scopeInfo?.title ?? null;
  const layout = paletteBodyLayoutOf({
    hasPreview: selected !== null && hasOwnPreviewOf({ entry: selected.item }),
  });
  const allChoice = levelChoices.find((entry) => entry.key.endsWith(`:${ALL_CHOICES_ID}`)) ?? null;

  const finish = (entry: PaletteEntry): void => {
    const at = Date.now();
    recordPaletteUse({ key: entry.key, now: at });
    if (level !== null) {
      recordPaletteUse({ key: level.key, now: at });
    }
    onClose();
    entry.run();
  };

  const openLevel = (entry: PaletteEntry): void => {
    const request = entry.level;
    if (request === undefined) {
      return;
    }
    setLevel({
      target: request.target,
      title: entry.label,
      key: entry.key,
      choicesOf: null,
      step: null,
    });
    setFilter('');
  };

  const activate = (entry: PaletteEntry): void => {
    if (entry.isBlocked === true) {
      return;
    }
    if (entry.level !== undefined) {
      openLevel(entry);
      return;
    }
    const step = entry.step?.() ?? null;
    if (step !== null) {
      setLevel({ target: null, title: entry.label, key: entry.key, choicesOf: null, step });
      setFilter('');
      return;
    }
    if (confirmOf(entry) !== null) {
      setConfirming(entry);
      return;
    }
    if (
      entry.action != null &&
      (entry.action.choices?.length ?? 0) > 0 &&
      entry.target !== undefined
    ) {
      setLevel({
        target: entry.target,
        title: entry.label,
        key: level?.key ?? scopeInfo?.key ?? entry.key,
        choicesOf: entry.action,
        step: null,
      });
      setFilter('');
      return;
    }
    finish(entry);
  };

  const openActions = (entry: PaletteEntry): void => {
    if (entry.level !== undefined) {
      openLevel(entry);
      return;
    }
    if (entry.target === undefined || entry.kind === 'verb') {
      return;
    }
    setLevel({
      target: entry.target,
      title: entry.label,
      key: entry.key,
      choicesOf: null,
      step: null,
    });
    setFilter('');
  };

  const back = (): void => {
    setLevel(null);
    setFilter('');
  };

  const altOf = (entry: PaletteEntry): PaletteEntry | null => {
    const altId = confirmOf(entry)?.altActionId;
    if (altId === undefined) {
      return null;
    }
    const verbs = level === null ? [...sessionList, ...parentList] : levelVerbs;
    return verbs.find((candidate) => candidate.action?.id === altId) ?? null;
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    const value = event.currentTarget.value;
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        cursor.move({ delta: 1 });
        return;
      case 'ArrowUp':
        event.preventDefault();
        cursor.move({ delta: -1 });
        return;
      case 'Enter':
        event.preventDefault();
        if (confirming !== null) {
          finish(confirming);
          return;
        }
        if ((event.metaKey || event.ctrlKey) && allChoice !== null) {
          finish(allChoice);
          return;
        }
        if (event.altKey && openEntryBeside({ entry: selected?.item ?? null, onClose })) {
          return;
        }
        if (selected !== null) {
          activate(selected.item);
        }
        return;
      case 'Escape':
        event.preventDefault();
        event.stopPropagation();
        if (confirming !== null) {
          setConfirming(null);
          return;
        }
        if (level !== null) {
          back();
          return;
        }
        onClose();
        return;
      case 'ArrowRight': {
        if (
          selected !== null &&
          canOpenEntryActions({ level, entry: selected.item, input: event.currentTarget })
        ) {
          event.preventDefault();
          openActions(selected.item);
        }
        return;
      }
      case 'ArrowLeft':
        if (level === null || value !== '') {
          return;
        }
        event.preventDefault();
        back();
        return;
      case 'Backspace':
        if (value !== '') {
          return;
        }
        if (level !== null) {
          event.preventDefault();
          back();
          return;
        }
        if (scope !== null) {
          event.preventDefault();
          onClearScope();
        }
        return;
      case 'Tab':
        event.preventDefault();
        if (confirming === null && level === null) {
          onSwitchMode();
        }
        return;
      default:
        return;
    }
  };

  const prefix = parseQuery(query).prefix;
  const placeholder =
    level !== null
      ? (level.step?.placeholder ?? 'Filter actions…')
      : prefix !== null
        ? `Search ${prefix.hint}…`
        : NAMES.searchOrRun;
  const chip =
    level !== null ? (
      <ScopeChip icon={ChevronRight} label={level.title} hint="← or Backspace goes back" />
    ) : scopeInfo !== null ? (
      <ScopeChip icon={scopeInfo.icon} label={scopeInfo.title} hint="Backspace removes the scope" />
    ) : null;
  const alt = confirming === null ? null : altOf(confirming);
  const pendingConfirm = confirming === null ? null : confirmOf(confirming);

  return (
    <>
      <PaletteInputRow
        inputRef={inputRef}
        value={level === null ? query : filter}
        placeholder={placeholder}
        ariaLabel={NAMES.searchOrRun}
        listboxId={listboxId}
        activeDescendant={selected === null ? undefined : optionId({ id: selected.item.key })}
        chip={chip}
        modeSwitch={modeSwitch}
        onChange={level === null ? onQueryChange : setFilter}
        onKeyDown={onKeyDown}
      />
      {confirming !== null && pendingConfirm !== null ? (
        <VerbConfirm
          entry={confirming}
          confirm={pendingConfirm}
          subject={subject}
          altLabel={alt?.label ?? null}
          onConfirm={() => finish(confirming)}
          onAlt={() => {
            if (alt !== null) {
              finish(alt);
            }
          }}
          onCancel={() => setConfirming(null)}
        />
      ) : (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex min-h-0 flex-1">
            <CommandsList
              listRef={listRef}
              listboxId={listboxId}
              maxHeight={listMaxHeight}
              sections={sections}
              selectedKey={selected?.item.key ?? null}
              isLoaded={isScopeLoaded}
              gateKey={scopeInfo?.key ?? 'workspace'}
              noMatch={
                isNoMatch
                  ? {
                      query: matchText,
                      hint:
                        level === null && prefix === null && modeSwitch !== null
                          ? SEARCH_TAB_HINT
                          : null,
                    }
                  : null
              }
              optionId={optionId}
              onSelect={selectRow}
              onRun={activate}
            />
            {selected !== null && layout.previewShown && (
              <>
                <Divider orientation="vertical" className="hidden md:block" />
                <aside
                  aria-label="Preview"
                  className="hidden w-64 shrink-0 flex-col gap-default p-default md:flex"
                >
                  <EntryPreview entry={selected.item} subject={subject} />
                </aside>
              </>
            )}
          </div>
          <PreviewHints
            entry={selected?.item ?? null}
            isActionsLevel={level !== null}
            allLabel={allChoice?.label ?? null}
            hasOtherModes={modeSwitch !== null}
          />
        </div>
      )}
    </>
  );
};
