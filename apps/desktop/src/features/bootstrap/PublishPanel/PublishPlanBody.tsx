import { useState } from 'react';
import { Button, Notice, SkeletonText } from '@goodboy/ui';
import type { Project } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { pluralize } from '../../../shared/utils/pluralize';
import { HistorySecrets } from './HistorySecrets';
import { LabeledInput } from './LabeledInput';
import { publishChangeLineOf } from './publishChangeLineOf';
import { PublishFileList } from './PublishFileList';
import { REPOSITORY_CREATED } from './repositoryCreated';
import type { PublishForm } from './usePublishForm';

type Props = {
  readonly project: Project;
  readonly form: PublishForm;
};

export const PublishPlanBody = ({ project, form }: Props) => {
  const commitCount = useAppStore((state) => state.folderGit[project.id]?.commitCount ?? 0);
  const { plan, files, fields, isBusy, isOnline } = form;
  const [isReading, setIsReading] = useState(false);
  const read = async (): Promise<void> => {
    setIsReading(true);
    try {
      await plan.reload();
    } finally {
      setIsReading(false);
    }
  };
  if (plan.error !== null) {
    return (
      <Notice
        tone="danger"
        placement="inline"
        role="alert"
        title={plan.error}
        actions={
          <Button
            type="button"
            variant="secondary"
            size="sm"
            isBusy={isReading}
            onClick={() => void read()}
          >
            Retry
          </Button>
        }
      />
    );
  }
  if (plan.plan === null || files === null) {
    return plan.isSlow && commitCount > 0 ? (
      <p role="status" className="text-meta text-muted-foreground">
        Checking {pluralize(commitCount, 'commit')}
      </p>
    ) : (
      <SkeletonText lines={2} label={`Reading ${project.name}`} />
    );
  }
  if (files.count === 0) {
    return <p className="text-meta text-muted-foreground">There are no files to publish yet.</p>;
  }
  return (
    <>
      {form.changed === null ? null : (
        <Notice
          tone="info"
          placement="inline"
          role="status"
          title={publishChangeLineOf({ changed: form.changed, name: project.name })}
          body={form.hasCreated ? REPOSITORY_CREATED : null}
        />
      )}
      <HistorySecrets
        rootPath={project.rootPath}
        looked={form.looked}
        isDisabled={isBusy || isOnline}
        isChecking={isReading}
        onCheck={() => void read()}
      />
      <PublishFileList
        key={form.changed === null ? 'shown' : plan.plan.listId}
        plan={plan.plan}
        files={files}
        included={form.included}
        leftOut={form.leftOut}
        isDisabled={isBusy || isOnline}
        isInitiallyOpen={form.changed !== null}
        onToggle={form.toggle}
      />
      {plan.plan.author.isFallback ? (
        <div className="flex flex-wrap gap-default">
          <LabeledInput
            label="Your name"
            value={fields.authorName}
            isDisabled={isBusy || isOnline}
            onChange={({ value }) => form.patch({ patch: { authorName: value } })}
          />
          <LabeledInput
            label="Your email"
            value={fields.authorEmail}
            isDisabled={isBusy || isOnline}
            onChange={({ value }) => form.patch({ patch: { authorEmail: value } })}
          />
        </div>
      ) : null}
    </>
  );
};
