import type { WorkspaceId } from '@goodboy/types';
import { PaneShell, SearchField, SkeletonRows, useEscapeLayer } from '@goodboy/ui';
import { useCallback, useMemo, useState } from 'react';
import { StudioDetail } from '../../../../shared/components/StudioShell/StudioDetail';
import { useListKeys } from '../../../../shared/hooks/useListKeys';
import { useReloadSurface } from '../../../../shared/hooks/useReloadSurface';
import { NAMES } from '../../../../shared/utils/names';
import { useAppStore } from '../../../../store';
import { PageGuideButton } from '../../../help/PageGuideButton';
import { useMailActions } from '../../hooks/useMailActions';
import { useMailAsk } from '../../hooks/useMailAsk';
import { useMailInbox } from '../../hooks/useMailInbox';
import { useMailOpening } from '../../hooks/useMailOpening';
import { useMailSelection } from '../../hooks/useMailSelection';
import { hasMailOnBoard } from '../../view/hasMailOnBoard';
import { mailBoardOf } from '../../view/mailBoardOf';
import { mailReadingLineOf } from '../../view/mailReadingLineOf';
import type { MailKnownSender, MailPileName, MailZone } from '../../view/mailViewTypes';
import { MailAccounts } from '../../connect/MailAccounts';
import { MailConnectedNote } from '../../connect/MailConnectedNote';
import { MailFirstRun } from '../../connect/MailFirstRun';
import { MailWelcome } from '../../connect/MailWelcome';
import { MailHome } from '../MailHome';
import { MailWrittenDomainsContext } from '../MailWrittenDomainsContext';
import { MailReader } from '../MailReader';
import { mailGroupsOf } from '../../view/mailGroupsOf';
import { mailHiddenGroupsOf } from '../../view/mailHiddenGroupsOf';
import { mailWrittenDomainsOf } from '../../view/mailWrittenDomainsOf';
import { MailFreshness } from './MailFreshness';
import { MailPageActions } from './MailPageActions';
import { MailProblems } from './MailProblems';
import { MailMissing } from './MailMissing';
import { MailSentMissing } from './MailSentMissing';
import { MailReading } from './MailReading';

type Props = {
  readonly workspaceId: WorkspaceId;
};

const NO_ZONES: ReadonlyArray<MailZone> = [];
const NO_SENDERS: ReadonlyMap<string, MailKnownSender> = new Map();

export const MailPage = ({ workspaceId }: Props) => {
  const read = useMailInbox({ workspaceId });
  const isOpening = useMailOpening({ workspaceId, hasMailbox: read.shownCount > 0 });
  const actions = useMailActions();
  const hides = useAppStore((state) => state.mailHides);
  const [search, setSearch] = useState<string | null>(null);
  const [openPile, setOpenPile] = useState<MailPileName | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const board = useMemo(
    () =>
      read.view === null
        ? null
        : mailBoardOf({ view: read.view, hides, search: search ?? '', now: read.now }),
    [read.view, hides, search, read.now],
  );
  const writtenDomains = useMemo(
    () => mailWrittenDomainsOf({ messages: read.messages }),
    [read.messages],
  );
  const groups = useMemo(() => (board === null ? [] : mailGroupsOf({ board })), [board]);
  const hiddenGroups = useMemo(() => mailHiddenGroupsOf({ board }), [board]);
  const selection = useMailSelection({
    groups,
    hiddenGroups,
    senders: read.view?.senders ?? NO_SENDERS,
    hides,
    now: read.now,
    onSeen: actions.seen,
  });
  const folded = read.view?.hidden.zones ?? NO_ZONES;
  useMailAsk({ workspaceId, groups, hiddenGroups, selection });

  useEscapeLayer(() => setSearch(null), search !== null && selection.entry === null);

  const onHome =
    board === null
      ? []
      : [
          ...board.you,
          ...(folded.includes('know') ? [] : board.know),
          ...(folded.includes('away')
            ? []
            : board.piles.flatMap((pile) => (pile.name === openPile ? pile.entries : []))),
        ];
  const reachable = selection.group?.entries ?? onHome;
  const entryOf = useCallback(
    (key: string) => reachable.find((entry) => entry.key === key),
    [reachable],
  );
  const moveTo = useCallback(
    (key: string) => {
      setCursor(key);
      const entry = entryOf(key);
      if (selection.entry !== null && entry !== undefined) {
        selection.open({ entry });
      }
    },
    [entryOf, selection],
  );
  const openAt = useCallback(
    (key: string) => {
      const entry = entryOf(key);
      if (entry !== undefined) {
        selection.open({ entry });
      }
    },
    [entryOf, selection],
  );
  const dismissAt = useCallback(
    (key: string) => {
      const entry = selection.entry?.key === key ? selection.entry : entryOf(key);
      if (entry !== undefined) {
        void actions.done({ entry });
      }
    },
    [entryOf, actions, selection],
  );
  const startSearch = useCallback(() => setSearch((current) => current ?? ''), []);

  useListKeys({
    keys: reachable.map((entry) => entry.key),
    selectedKey: selection.entry?.key ?? cursor,
    onSelect: moveTo,
    onActivate: openAt,
    onDismiss: dismissAt,
    onSearch: startSearch,
  });

  useReloadSurface({
    isEnabled: read.shownCount > 0,
    isMain: true,
    hasNativeView: false,
    reload: () => void read.reload(),
  });

  const isUnconnected = read.accounts !== null && read.accounts.length === 0;
  const isUnread = read.hasFailed && !read.isReading && read.messages.length === 0;
  const isLoading = !isUnread && (board === null || (read.isReading && !hasMailOnBoard({ board })));
  const isUnshown = !isUnconnected && read.accounts !== null && read.shownCount === 0;

  const toggleZone = useCallback(
    (zone: MailZone) => {
      const change = folded.includes(zone) ? actions.show : actions.hide;
      void change({ kind: 'zone', value: zone });
    },
    [folded, actions],
  );

  if (selection.entry !== null && selection.group !== null) {
    return (
      <StudioDetail>
        <MailWrittenDomainsContext.Provider value={writtenDomains}>
          <MailReader
            workspaceId={workspaceId}
            label={selection.group.label}
            entries={selection.group.entries}
            entry={selection.entry}
            messages={read.messages}
            projects={read.projects}
            isCheckAsked={selection.isChecking}
            actions={actions}
            takeAct={selection.takeAct}
            onOpen={selection.open}
            onBack={selection.close}
          />
        </MailWrittenDomainsContext.Provider>
      </StudioDetail>
    );
  }

  return (
    <StudioDetail>
      <PaneShell
        page="mail"
        title={NAMES.mail}
        badge={isLoading || read.shownCount === 0 ? null : <MailFreshness read={read} />}
        guide={<PageGuideButton />}
        actions={
          isUnconnected ? null : (
            <MailPageActions
              workspaceId={workspaceId}
              read={read}
              isSearching={search !== null}
              onToggleSearch={() => setSearch((current) => (current === null ? '' : null))}
            />
          )
        }
        {...(search !== null && {
          toolbar: (
            <SearchField
              ariaLabel="Search mail by sender or subject"
              placeholder="Sender or subject"
              value={search}
              onChange={setSearch}
              autoFocus
            />
          ),
        })}
      >
        <div data-mail-page={workspaceId} className="flex min-w-0 flex-col gap-default pb-section">
          {read.accounts === null ? <SkeletonRows label="Reading your mail" count={4} /> : null}
          {isUnconnected ? <MailFirstRun workspaceId={workspaceId} /> : null}
          {isUnshown ? (
            <>
              <p className="text-prose text-muted-foreground">
                Choose the mailboxes this workspace shows.
              </p>
              <MailAccounts workspaceId={workspaceId} />
            </>
          ) : null}
          {isUnconnected || isUnshown || read.accounts === null ? null : (
            <div className="flex min-w-0 flex-col gap-section">
              <MailConnectedNote workspaceId={workspaceId} />
              <MailWelcome workspaceId={workspaceId} />
              <div className="flex min-w-0 flex-col gap-default">
                <MailProblems
                  workspaceId={workspaceId}
                  now={read.now}
                  isReading={isOpening}
                  onRetry={read.reload}
                />
                {isLoading ? (
                  <MailReading
                    line={mailReadingLineOf({
                      addresses: read.shownAddresses,
                      isWaking: read.isWaking,
                      isBusy: read.isBusy,
                      waitMs: read.waitMs,
                    })}
                  />
                ) : null}
                {board === null || isLoading || isUnread ? null : (
                  <MailWrittenDomainsContext.Provider value={writtenDomains}>
                    <MailHome
                      board={board}
                      isReadWhole={read.isReadWhole}
                      hasMail={read.messages.length > 0}
                      folded={folded}
                      openPile={openPile}
                      cursor={cursor}
                      actions={actions}
                      onOpen={selection.open}
                      onToggleZone={toggleZone}
                      onTogglePile={(name) =>
                        setOpenPile((current) => (current === name ? null : name))
                      }
                    />
                    <MailSentMissing accountIds={read.sentMissing} />
                    <MailMissing read={read} />
                  </MailWrittenDomainsContext.Provider>
                )}
              </div>
            </div>
          )}
        </div>
      </PaneShell>
    </StudioDetail>
  );
};
