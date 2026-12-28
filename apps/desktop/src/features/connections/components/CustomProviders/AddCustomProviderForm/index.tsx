import { providerFlags, type CustomPreset } from '@goodboy/core/providers';
import { Button, EmptyLine, FormActions, Input, Notice, SearchField } from '@goodboy/ui';
import { useAppStore } from '../../../../../store';
import { openConnection } from '../../../../connections/openConnection';
import { Field } from './Field';
import { ModelRows } from './ModelRows';
import { useAddCustomProvider } from './useAddCustomProvider';

const SEARCH_FROM = 20;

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
  const isBusy = form.phase === 'testing' || form.phase === 'saving';
  const enabledCount = form.drafts.filter((draft) => draft.isEnabled).length;
  const isReady =
    form.name.trim() !== '' && form.baseUrl.trim() !== '' && form.apiKey.trim() !== '';

  return (
    <form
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
        <Field label="API key" help="Kept on this Mac. Never in logs, never in Copy details.">
          <Input
            aria-label="API key"
            type="password"
            value={form.apiKey}
            onChange={(event) => form.changeField({ field: 'apiKey', value: event.target.value })}
          />
        </Field>
      )}
      {form.phase === 'tested' || form.phase === 'saving' ? (
        <>
          <Notice
            tone="success"
            placement="inline"
            title={`Connected. ${form.drafts.length} models found.`}
            body={`${form.testedHost ?? 'The provider'} listed them. Pick the ones agents may use.`}
          />
          {form.drafts.length > SEARCH_FROM ? (
            <SearchField
              ariaLabel="Search models"
              placeholder="Search models"
              value={form.query}
              onChange={form.setQuery}
            />
          ) : null}
          <ModelRows drafts={form.visibleDrafts} onPatch={form.patchDraft} />
          {form.visibleDrafts.length === 0 && form.query !== '' ? (
            <EmptyLine>No models match your search.</EmptyLine>
          ) : null}
        </>
      ) : null}
      <FormActions error={form.error}>
        <Button variant="ghost" size="sm" onClick={onDone} disabled={isBusy}>
          Cancel
        </Button>
        {form.phase === 'tested' || form.phase === 'saving' ? (
          <Button
            size="sm"
            isBusy={form.phase === 'saving'}
            busyLabel="Saving"
            disabled={enabledCount === 0}
            onClick={() => void form.save()}
          >
            {`Add ${enabledCount} models`}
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
