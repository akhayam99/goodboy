import { useId } from 'react';
import { Button, FormActions, SegmentedTabs } from '@goodboy/ui';
import type { Project } from '@goodboy/types';
import { openLink } from '../../open/openLink';
import { useShowToast } from '../../../shared/components/Toast/useShowToast';
import { GithubFields } from './GithubFields';
import { LabeledInput } from './LabeledInput';
import { PublishFailureNotice } from './PublishFailureNotice';
import { PublishPlanBody } from './PublishPlanBody';
import { repositoryPageOf } from './repositoryPageOf';
import { usePublishForm } from './usePublishForm';

type PublishedParams = {
  readonly remoteUrl: string;
};

type Props = {
  readonly project: Project;
  readonly onPublished: () => void;
  readonly onCancel: () => void;
};

const WHERE_OPTIONS = [
  { value: 'github', label: 'Create on GitHub' },
  { value: 'address', label: 'Use an existing repository' },
] as const;

export const PublishPanel = ({ project, onPublished, onCancel }: Props) => {
  const headingId = useId();
  const showToast = useShowToast();
  const form = usePublishForm({
    project,
    onPublished: ({ remoteUrl }: PublishedParams) => {
      const page = repositoryPageOf({ remoteUrl });
      showToast({
        kind: 'success',
        title: `${project.name} is published.`,
        message: 'New sessions work on their own branch.',
        ...(page !== null && {
          action: { label: page.label, onClick: () => openLink({ url: page.url }) },
        }),
      });
      onPublished();
    },
  });
  const { fields, isBusy, isOnline, publish } = form;
  const isLocked = isBusy || isOnline;

  return (
    <section
      aria-labelledby={headingId}
      aria-busy={isBusy}
      className="flex min-w-0 flex-col gap-default rounded-lg bg-muted p-default"
    >
      <h3 id={headingId} className="truncate text-heading text-foreground">
        Publish {project.name}
      </h3>
      <SegmentedTabs
        size="sm"
        ariaLabel="Where to publish"
        options={WHERE_OPTIONS.map((option) => ({ ...option, disabled: isLocked }))}
        value={form.where}
        onChange={(where) => form.pickWhere({ where })}
        fill
      />
      {form.where === 'github' ? (
        <GithubFields
          name={fields.repoName}
          nameProblem={form.nameProblem}
          visibility={fields.visibility}
          isDisabled={isLocked}
          onName={({ name }) => form.patch({ patch: { repoName: name } })}
          onVisibility={({ visibility }) => form.patch({ patch: { visibility } })}
        />
      ) : (
        <LabeledInput
          label="Repository address"
          value={fields.address}
          isDisabled={isLocked}
          placeholder="https://github.com/you/harborline.git"
          hint="Any HTTPS or SSH address of an empty repository."
          onChange={({ value }) => form.patch({ patch: { address: value } })}
        />
      )}
      <PublishPlanBody project={project} form={form} />
      {form.failure === null ? null : (
        <PublishFailureNotice
          failure={form.failure}
          hasCreated={form.hasCreated}
          name={project.name}
          isBusy={isBusy}
          onRetry={form.retry}
        />
      )}
      <FormActions reason={form.gap}>
        <Button type="button" variant="ghost" disabled={isBusy} onClick={onCancel}>
          Cancel
        </Button>
        {publish === null ? null : (
          <Button type="button" isBusy={isBusy} onClick={publish}>
            Publish
          </Button>
        )}
      </FormActions>
    </section>
  );
};
