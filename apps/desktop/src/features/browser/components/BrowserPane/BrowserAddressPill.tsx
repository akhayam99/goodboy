import { Button, Input, Tooltip, cn, tintClasses } from '@goodboy/ui';
import type { CommandField } from '../../hooks/useCommandField';
import { addressPartsOf } from '../../addressPartsOf';
import type { BrowserPaneModel } from '../../types';
import { BrowserFavicon } from './BrowserFavicon';
import { BrowserMoreMenu } from './BrowserMoreMenu';
import { NO_DICTATION } from '../../../../shared/dictation/NO_DICTATION';

const DANGER_BORDER = tintClasses('danger').border;

const ACTIVE_SLOT = 'flex min-w-40 shrink grow basis-auto';

const PILL_CHROME = 'h-7 rounded-md border border-button-edge bg-button-secondary';

type Props = {
  readonly model: BrowserPaneModel;
  readonly field: CommandField;
  readonly isNarrow?: boolean;
};

export const BrowserAddressPill = ({ model, field, isNarrow = false }: Props) => {
  const { host, path } = addressPartsOf({ url: model.address });
  const hasError = model.error !== null;
  const isEmpty = model.address === '';
  const isPathShown = path !== '' && !isNarrow;
  const title = model.shown === null ? '' : model.titleOf({ tab: model.shown.tab });
  const name = title === '' || title === host ? host : `${title}, ${host}`;

  if (!field.isFieldShown) {
    return (
      <div
        data-browser-pill=""
        className={cn(
          ACTIVE_SLOT,
          PILL_CHROME,
          'items-center gap-0.5 pr-0.5',
          hasError && DANGER_BORDER,
        )}
      >
        <Tooltip
          content="Edit address"
          shortcut="browser.address"
          side="top"
          anchorClassName="flex h-full min-w-0 flex-1"
        >
          <Button
            ref={field.pillRef}
            variant="ghost"
            aria-label={isEmpty ? 'Edit address' : `Edit address, ${name}`}
            onClick={field.edit}
            className="h-full w-full min-w-0 justify-start rounded-md px-2 text-left font-normal"
          >
            <BrowserFavicon url={model.address} isPin={model.shown?.isPin === true} />
            {isEmpty ? (
              <span className="min-w-0 truncate text-ui text-muted-foreground">
                Type an address or search your tabs
              </span>
            ) : (
              <span className="min-w-0 truncate text-ui">
                <span data-browser-host="" className="text-foreground">
                  {host}
                </span>
                {isPathShown ? (
                  <span data-browser-path="" className="text-muted-foreground">
                    {path}
                  </span>
                ) : null}
              </span>
            )}
          </Button>
        </Tooltip>
        {model.visit === null ? null : (
          <span
            data-browser-owner=""
            className="max-w-[45%] shrink-[2] truncate rounded-full bg-fill px-2 text-meta text-muted-foreground"
          >
            {`from ${model.visit.ownerTitle}`}
          </span>
        )}
        {model.shown === null ? null : <BrowserMoreMenu model={model} />}
      </div>
    );
  }

  return (
    <form
      className={ACTIVE_SLOT}
      onSubmit={(event) => {
        event.preventDefault();
        void field.submit();
      }}
    >
      <Input
        {...NO_DICTATION}
        ref={field.fieldRef}
        role="combobox"
        aria-label="Address or search"
        aria-expanded={field.isOpen}
        aria-controls={field.isOpen ? field.listId : undefined}
        aria-activedescendant={field.activeId ?? undefined}
        aria-autocomplete="list"
        aria-keyshortcuts={
          field.isListing && field.query.trim() === ''
            ? 'ArrowLeft ArrowRight Shift+Delete'
            : 'Shift+Delete'
        }
        placeholder="Address, open tab, or visited page"
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        value={field.value}
        onChange={(event) => field.type({ text: event.target.value })}
        onKeyDown={(event) => field.keysRef.current?.(event)}
        onFocus={(event) => {
          event.currentTarget.select();
          field.setFocused({ isFocused: true });
        }}
        onBlur={() => field.setFocused({ isFocused: false })}
        className={cn('text-code', hasError && DANGER_BORDER)}
      />
    </form>
  );
};
