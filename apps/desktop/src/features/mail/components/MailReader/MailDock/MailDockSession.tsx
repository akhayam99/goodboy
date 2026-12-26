import { Button, Checkbox, Input } from '@goodboy/ui';
import type { MailDockState, MailSessionForm } from '../../../hooks/useMailDock/mailDockTypes';
import { MailDockFrame } from './MailDockFrame';

type Props = {
  readonly state: MailDockState;
  readonly form: MailSessionForm;
};

export const MailDockSession = ({ state: dock, form }: Props) => (
  <MailDockFrame error={dock.error}>
    <label className="flex min-w-0 flex-col gap-1">
      <span className="text-meta text-muted-foreground">Goal of the session</span>
      <Input
        size="md"
        autoFocus
        value={form.goal}
        placeholder="What should the session do?"
        onChange={(event) => dock.setSession({ ...form, goal: event.target.value })}
      />
    </label>
    <div className="flex min-w-0 items-center justify-end gap-tight">
      <span className="flex min-w-0 flex-1">
        <Checkbox
          label="Add the text of the mail"
          checked={form.isQuoted}
          onChange={(isQuoted) => dock.setSession({ ...form, isQuoted })}
        />
      </span>
      <Button variant="ghost" onClick={() => dock.setSession(null)}>
        Cancel
      </Button>
      <Button
        isBusy={dock.busy === 'session'}
        busyLabel="Starting"
        disabled={form.goal.trim() === ''}
        onClick={() => void dock.startSession()}
      >
        Start session
      </Button>
    </div>
  </MailDockFrame>
);
