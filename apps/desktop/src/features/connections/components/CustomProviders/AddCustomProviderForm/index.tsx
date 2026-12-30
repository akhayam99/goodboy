import { providerFlags, type CustomPreset } from '@goodboy/core/providers';
import { Button, EmptyLine, FormActions, Input, Notice, SearchField } from '@goodboy/ui';
import { pluralize } from '../../../../../shared/utils/pluralize';
import { useAppStore } from '../../../../../store';
import { openConnection } from '../../../../connections/openConnection';
import { probeNoticeOf } from '../probeNoticeOf';
import { Field } from './Field';
import { ModelRows } from './ModelRows';
import { useAddCustomProvider } from './useAddCustomProvider';
import { computerWord } from '../../../../../shared/platform/computerWord';
import { NO_DICTATION } from '../../../../../shared/dictation/NO_DICTATION';

const LONG_LIST = 20;

type Props = {
  readonly preset: CustomPreset | null;
  readonly onDone: () => void;
};

export const AddCustomProviderForm = ({ preset, onDone }: Props) => {
  const form = useAddCustomProvider({ preset, onDone });
  const isOpencodeMissing = useAppStore(
    (state) =>
      state.providers.find((provider) => providerFlags({ id: provider.id }).hasCustomEndpoint)
        ?.connection === 'missing',
  );
  const isKeyless = preset !== null && preset.keyPlaceholder !== null;
  const notice = form.list === null ? null : probeNoticeOf({ list: form.list, isKeyless });
  const isSaving = form.phase === 'saving';
  const isBusy = form.phase === 'testing' || isSaving;
  const enabledCount = form.drafts.filter((draft) => draft.isEnabled).length;
  const isLong = form.drafts.length > LONG_LIST;
  const canTurnOnAll = form.drafts.length > 1 && !isLong;
  const isReady =
    form.name.trim() !== '' && form.baseUrl.trim() !== '' && form.apiKey.trim() !== '';

  return (
    <form
      {...NO_DICTATION}
      aria-label={preset === null ? 'Add a provider' : `Add ${preset.name}`}
      className="flex flex-col gap-default"
      onSubmit={(event) => {
        event.preventDefault();
      }}
    >
      {isOpencodeMissing ? (
        <Notice
          tone="warning"
          placement="inline"
          title="opencode isn't installed"
          body="A provider you add runs through opencode."
          actions={
            <Button
              size="sm"
              variant="secondary"
              onClick={() =>
                openConnection({
                  focus: { kind: 'provider', provider: 'opencode', action: 'install' },
                })
              }
            >
              Install
            </Button>
          }
        />
      ) : null}
      <fieldset disabled={isSaving} className="flex min-w-0 flex-col gap-default">
        <Field label="Name" help="Shown on every reply this provider writes.">
          <Input
            autoFocus
            aria-label="Name"
            value={form.name}
            onChange={(event) => form.changeField({ field: 'name', value: event.target.value })}
          />
        </Field>
        <Field label="Base URL" help="Use https, or http on localhost only.">
          <Input
            aria-label="Base URL"
            value={form.baseUrl}
            onChange={(event) => form.changeField({ field: 'baseUrl', value: event.target.value })}
          />
        </Field>
        {isKeyless ? null : (
          <Field
            label="API key"
            help={`Kept on this ${computerWord()}. Never in logs, never in Copy details.`}
          >
            <Input
              aria-label="API key"
              type="password"
              value={form.apiKey}
              onChange={(event) => form.changeField({ field: 'apiKey', value: event.target.value })}
            />
          </Field>
        )}
        {notice !== null ? (
          <>
            <Notice
              tone={notice.tone}
              placement="inline"
              title={notice.title}
              body={notice.body}
              actions={
                canTurnOnAll ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={enabledCount === form.drafts.length}
                    onClick={form.turnOnAll}
                  >
                    Turn on all
                  </Button>
                ) : undefined
              }
            />
            {isLong ? (
              <SearchField
                ariaLabel="Search models"
                placeholder="Search models"
                value={form.query}
                onChange={form.setQuery}
              />
            ) : null}
            <ModelRows key={form.query} drafts={form.visibleDrafts} onPatch={form.patchDraft} />
            {form.visibleDrafts.length === 0 && form.query !== '' ? (
              <EmptyLine>No models match your search.</EmptyLine>
            ) : null}
          </>
        ) : null}
      </fieldset>
      <FormActions error={form.error}>
        <Button variant="ghost" size="sm" onClick={onDone} disabled={isBusy}>
          Cancel
        </Button>
        {form.phase === 'tested' || isSaving ? (
          <Button
            size="sm"
            isBusy={isSaving}
            busyLabel="Saving"
            disabled={enabledCount === 0}
            onClick={() => void form.save()}
          >
            {`Add ${pluralize(enabledCount, 'model')}`}
          </Button>
        ) : (
          <Button
            size="sm"
            isBusy={form.phase === 'testing'}
            busyLabel="Testing"
            disabled={!isReady}
            onClick={() => void form.test()}
          >
            {form.error === null ? 'Check connection' : 'Retry'}
          </Button>
        )}
      </FormActions>
    </form>
  );
};
