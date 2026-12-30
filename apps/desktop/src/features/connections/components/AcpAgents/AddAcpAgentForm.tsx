import type { AcpPreset } from '@goodboy/core/providers';
import { Button, FormActions, Input, Notice } from '@goodboy/ui';
import { Field } from '../CustomProviders/AddCustomProviderForm/Field';
import { useAddAcpAgent } from './useAddAcpAgent';
import { NO_DICTATION } from '../../../../shared/dictation/NO_DICTATION';

type Props = {
  readonly preset: AcpPreset | null;
  readonly onDone: () => void;
};

export const AddAcpAgentForm = ({ preset, onDone }: Props) => {
  const form = useAddAcpAgent({ preset, onDone });
  const isBusy = form.phase === 'testing' || form.phase === 'saving';
  const isTested = form.phase === 'tested' || form.phase === 'saving';
  const isEveryToolAsked =
    preset?.isEveryToolAsked === true &&
    form.command.trim() === preset.command &&
    form.argsText.trim() === preset.argsText;
  const isReady = form.name.trim() !== '' && form.command.trim() !== '';

  return (
    <form
      aria-label={preset === null ? 'Add an agent' : `Add ${preset.name}`}
      className="flex flex-col gap-default"
      onSubmit={(event) => {
        event.preventDefault();
      }}
    >
      <Field label="Name" help="Shown on every reply this agent writes.">
        <Input
          autoFocus
          aria-label="Name"
          value={form.name}
          onChange={(event) => form.changeField({ field: 'name', value: event.target.value })}
        />
      </Field>
      <Field label="Command" help="The program that starts the agent, as you would type it.">
        <Input
          {...NO_DICTATION}
          aria-label="Command"
          value={form.command}
          onChange={(event) => form.changeField({ field: 'command', value: event.target.value })}
        />
      </Field>
      <Field label="Arguments" help="Passed after the command. Quote an argument that has spaces.">
        <Input
          {...NO_DICTATION}
          aria-label="Arguments"
          value={form.argsText}
          onChange={(event) => form.changeField({ field: 'argsText', value: event.target.value })}
        />
      </Field>
      {isTested && !isEveryToolAsked ? (
        <Notice
          tone="success"
          placement="inline"
          title="The agent answers"
          body="It asks before it changes anything. Its price is unknown."
        />
      ) : null}
      {isTested && isEveryToolAsked ? (
        <Notice
          tone="success"
          placement="inline"
          title="The agent answers"
          body="It asks before every tool: allow each, or use Full access."
        />
      ) : null}
      <FormActions error={form.error}>
        <Button variant="ghost" size="sm" onClick={onDone} disabled={isBusy}>
          Cancel
        </Button>
        {isTested ? (
          <Button
            size="sm"
            isBusy={form.phase === 'saving'}
            busyLabel="Saving"
            onClick={() => void form.save()}
          >
            Add agent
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
