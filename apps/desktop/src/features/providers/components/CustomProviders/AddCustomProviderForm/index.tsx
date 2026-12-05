import { providerFlags } from '@goodboy/core/providers';
import { Button, FormActions, Input, Notice } from '@goodboy/ui';
import { useAppStore } from '../../../../../store';
import { openConnection } from '../../../../connections/openConnection';
import { Field } from './Field';
import { ModelRows } from './ModelRows';
import { useAddCustomProvider } from './useAddCustomProvider';

type Props = {
  readonly onDone: () => void;
};

export const AddCustomProviderForm = ({ onDone }: Props) => {
  const form = useAddCustomProvider({ onDone });
  const isOpencodeMissing = useAppStore(
    (state) =>
      state.providers.find((provider) => providerFlags({ id: provider.id }).hasCustomEndpoint)
        ?.connection === 'missing',
  );
  const isBusy = form.phase === 'testing' || form.phase === 'saving';
  const enabledCount = form.drafts.filter((draft) => draft.isEnabled).length;
  const isReady =
    form.name.trim() !== '' && form.baseUrl.trim() !== '' && form.apiKey.trim() !== '';

  return (
    <form
      aria-label="Add a provider"
      className="flex max-w-xl flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
      }}
    >
      {isOpencodeMissing ? (
        <Notice
          tone="warning"
          placement="inline"
          title="opencode is not installed"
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
      <Field label="Base URL" help="https, or http on localhost only.">
        <Input
          aria-label="Base URL"
          className="font-mono"
          value={form.baseUrl}
          onChange={(event) => form.changeField({ field: 'baseUrl', value: event.target.value })}
        />
      </Field>
      <Field
        label="API key"
        help="Kept in your system keychain. Never in logs, never in Copy details."
      >
        <Input
          aria-label="API key"
          type="password"
          className="font-mono"
          value={form.apiKey}
          onChange={(event) => form.changeField({ field: 'apiKey', value: event.target.value })}
        />
      </Field>
      {form.phase === 'tested' || form.phase === 'saving' ? (
        <>
          <Notice
            tone="success"
            placement="inline"
            title={`The key works. ${form.drafts.length} models found.`}
            body={`${form.testedHost ?? 'The provider'} listed them. Pick the ones agents may use.`}
          />
          <ModelRows drafts={form.drafts} onPatch={form.patchDraft} />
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
            {form.error === null ? 'Test the key' : 'Try again'}
          </Button>
        )}
      </FormActions>
    </form>
  );
};
