import { Fragment } from 'react';
import { ArrowUpRight, Ellipsis } from '@goodboy/ui/icons';
import {
  AnchoredPopover,
  Button,
  EmptyLine,
  ICON_SIZE,
  IconButton,
  Notice,
  useDropdown,
} from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { openModelsSettings } from '../../../settings/openModelsSettings';
import { ContextUpdateGlyph } from './ContextUpdateGlyph';
import {
  roundChanges,
  roundModel,
  roundTrigger,
  roundUsage,
  type ContextUpdatePhase,
} from './contextUpdateCopy';
import type { ContextUpdate } from './useContextUpdate';

type Props = {
  readonly sessionId: SessionId;
  readonly update: ContextUpdate;
};

const BUTTON_LABEL: Readonly<Record<ContextUpdatePhase, string>> = {
  idle: 'Update now',
  queued: 'Queued',
  running: 'Updating…',
  done: 'Updated',
  failed: 'Retry',
};

const TERM = 'text-meta text-faint-foreground';
const VALUE = 'flex min-w-0 flex-wrap items-center gap-x-tight gap-y-1 text-meta text-foreground';

export const ContextUpdateMenu = ({ sessionId, update }: Props) => {
  const { phase, age, hint, error, round, canUpdate } = update;
  const openContextDrawer = useAppStore((state) => state.openContextDrawer);
  const dropdown = useDropdown({ width: 'w-90', expectedHeight: 240 });
  const changes = round === null ? [] : roundChanges({ round });

  return (
    <AnchoredPopover
      dropdown={dropdown}
      role="dialog"
      ariaLabel="Context updates"
      bodyClassName="flex flex-col gap-default p-default"
      trigger={
        <IconButton
          icon={Ellipsis}
          label="Context updates"
          aria-haspopup="dialog"
          aria-expanded={dropdown.open}
          onClick={dropdown.toggle}
        />
      }
    >
      {phase === 'failed' ? (
        <Notice
          tone="danger"
          placement="inline"
          title="Couldn't update"
          body={age === null ? null : `Agents keep working with the context from ${age}.`}
          detail={error}
        />
      ) : null}
      <dl className="grid items-baseline grid-cols-[88px_minmax(0,1fr)] gap-x-default gap-y-tight">
        <dt className={TERM}>Last update</dt>
        <dd aria-label="Last update" className={VALUE}>
          <span>{age ?? 'Not yet'}</span>
          {round === null ? null : (
            <span className="text-muted-foreground">{`· ${roundTrigger({ round })}`}</span>
          )}
        </dd>
        <dt className={TERM}>Model</dt>
        <dd aria-label="Model" className={VALUE}>
          <span>{round === null ? 'Set in Models' : roundModel({ round })}</span>
          <Button
            variant="quiet"
            size="xs"
            onClick={() => {
              dropdown.close();
              openModelsSettings({ section: 'summarizer' });
            }}
            className="px-0 hover:bg-transparent"
          >
            Change model
            <ArrowUpRight size={ICON_SIZE.row} aria-hidden />
          </Button>
        </dd>
        {round === null ? null : (
          <>
            <dt className={TERM}>Used</dt>
            <dd aria-label="Used" className={VALUE}>
              {roundUsage({ round })}
            </dd>
            <dt className={TERM}>Changed</dt>
            <dd aria-label="Changed" className={VALUE}>
              {changes.length === 0 ? (
                <EmptyLine className="text-muted-foreground">Nothing changed</EmptyLine>
              ) : (
                <span className="min-w-0">
                  {changes.map((change, index) => (
                    <Fragment key={change.label}>
                      {index > 0 ? ', ' : null}
                      <Button
                        variant="quiet"
                        size="xs"
                        isFlush
                        onClick={() => {
                          dropdown.close();
                          openContextDrawer({ sessionId, section: change.section });
                        }}
                      >
                        {change.label}
                      </Button>
                    </Fragment>
                  ))}
                </span>
              )}
            </dd>
          </>
        )}
      </dl>
      <div className="flex flex-wrap items-center gap-tight">
        <Button variant="primary" size="sm" disabled={!canUpdate} onClick={update.update}>
          <ContextUpdateGlyph phase={phase} placement="button" />
          {BUTTON_LABEL[phase]}
        </Button>
        {hint === '' ? null : <span className="text-meta text-muted-foreground">{hint}</span>}
      </div>
    </AnchoredPopover>
  );
};
