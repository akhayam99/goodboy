import { useContext, useEffect, useState, type ReactNode } from 'react';
import type { ResolvedFact } from '../../../detail-fields/factTypes';
import { RecordFrameContext } from '../RecordFrameContext';
import { RecordProperties } from '../RecordProperties';
import { X } from '@goodboy/ui/icons';
import { NAMES } from '../../../utils/names';
import {
  Button,
  ICON_SIZE,
  IconButton,
  PageHeadSlotContext,
  PageTitle,
  PaneTitleRow,
  StarToggle,
  TruncatedText,
  useInheritedPaneActions,
} from '@goodboy/ui';
import { IntegrationGlyph, type IntegrationGlyphProvider } from '../../IntegrationGlyph';
import { integrationLabel } from '../../../utils/integrationLabel';

import { RecordActions } from '../RecordActions';
import { recordHeaderOnlyOf } from './recordHeaderOnlyOf';
import { NO_RECORD_VERBS, type RecordFrame, type RecordVerbs } from '../RecordActions/types';
import { ObjectOverflowMenu } from '../../../../features/actions/components/ObjectOverflowMenu';
import { useOpenRecordMenu } from '../../../../features/actions/hooks/useOpenRecordMenu';
import type { RecordActionTarget } from '../../../../features/actions/types';

const NO_FACTS: ReadonlyArray<ResolvedFact> = [];

type ExternalRef = {
  readonly url: string;
  readonly label: string;
};

type Props = {
  readonly provider: IntegrationGlyphProvider;
  readonly identifier: string;
  readonly title: string;
  readonly state?: ReactNode;
  readonly stateWord?: string | null;
  readonly byline?: ReactNode;
  readonly facts?: ReactNode;
  readonly externalRef?: ExternalRef | null;
  readonly verbs?: RecordVerbs;
  readonly frame?: RecordFrame | null;
  readonly onRefresh?: (() => void) | null;
};

export const RecordHeader = ({
  provider,
  identifier,
  title,
  state,
  stateWord = null,
  byline,
  facts,
  externalRef = null,
  verbs = NO_RECORD_VERBS,
  frame: ownFrame = null,
  onRefresh = null,
}: Props) => {
  const sharedFrame = useContext(RecordFrameContext);
  const frame = ownFrame ?? sharedFrame;
  const [armedKey, setArmedKey] = useState<string | null>(null);
  const hostLabel = integrationLabel({ provider });
  const armed = verbs.secondary.find((verb) => verb.key === armedKey) ?? null;
  const inheritedActions = useInheritedPaneActions();
  const isPage = useContext(PageHeadSlotContext) !== null;
  const star = frame?.star ?? null;
  const onOpenFull = frame?.onOpenFull ?? null;
  const target: RecordActionTarget = {
    kind: 'record',
    facts: {
      identifier,
      title,
      url: externalRef?.url ?? '',
      providerLabel: hostLabel,
      sessionId: null,
      isStarred: null,
      onOpen: null,
      launchLabel: null,
      onLaunch: null,
      onToggleStar: null,
      onRefresh: onRefresh ?? frame?.onRefresh ?? null,
      verbs: verbs.overflow,
      sessionVerbs: frame?.sessionVerbs ?? [],
      destructive: verbs.destructive,
    },
  };
  const menu = useOpenRecordMenu({ target, anchorKey: `record-header:${identifier}` });

  useEffect(() => {
    setArmedKey(null);
  }, [identifier]);

  const starToggle =
    star === null ? null : (
      <StarToggle
        isStarred={star.isStarred}
        label={`Star ${identifier}`}
        tooltip={star.isStarred ? 'Unstar' : 'Star to keep it at the top'}
        onToggle={star.onToggle}
        className="size-6"
      />
    );
  const overflow = (
    <ObjectOverflowMenu
      target={target}
      label={`More actions for ${identifier}`}
      anchorKey={`record-header:${identifier}`}
      size="control"
      onlyOf={recordHeaderOnlyOf}
    />
  );
  return (
    <div data-slot="record-header" className="flex min-w-0 flex-col gap-2">
      {isPage ? (
        <PageTitle
          title={
            <span onContextMenu={menu.onContextMenu} className="flex min-w-0">
              <TruncatedText as="span" data-record-title="">
                {title}
              </TruncatedText>
            </span>
          }
          meta={[`${hostLabel} ${identifier}`, stateWord]
            .filter((part) => part !== null && part !== '')
            .join(' · ')}
          actions={
            <>
              {starToggle}
              {inheritedActions}
              {frame?.primary ?? null}
              {overflow}
            </>
          }
        />
      ) : (
        <>
          <div className="flex h-7 min-w-0 items-center gap-2">
            <IntegrationGlyph provider={provider} size="xs" useBrandColor />
            <span className="shrink-0 font-mono text-ui text-muted-foreground">{identifier}</span>
            {starToggle}
            {state}
            <span className="min-w-0 flex-1" />
            {inheritedActions}
            {frame?.primary ?? null}
            {onOpenFull === null ? null : (
              <Button variant="ghost" size="sm" onClick={onOpenFull}>
                {NAMES.openFullPage}
              </Button>
            )}
            {overflow}
            {frame?.onClose != null ? (
              <IconButton
                icon={X}
                variant="ghost"
                iconSize={ICON_SIZE.control}
                label={NAMES.close}
                onClick={frame.onClose}
              />
            ) : null}
          </div>
          <div onContextMenu={menu.onContextMenu} className="min-w-0">
            <PaneTitleRow isWrapping title={<span data-record-title="">{title}</span>} />
          </div>
        </>
      )}
      {byline == null ? null : (
        <div className="truncate text-ui text-faint-foreground">{byline}</div>
      )}
      <RecordFrameContext.Provider value={frame}>
        {facts ?? <RecordProperties facts={NO_FACTS} />}
      </RecordFrameContext.Provider>
      {frame?.link == null ? null : <div className="flex min-w-0">{frame.link}</div>}
      <RecordActions
        primary={null}
        secondary={verbs.secondary}
        armed={armed}
        onArm={setArmedKey}
        onDisarm={() => setArmedKey(null)}
      />
    </div>
  );
};
