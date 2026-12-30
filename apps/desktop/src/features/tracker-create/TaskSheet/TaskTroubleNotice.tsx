import { useId } from 'react';
import type { WorkspaceId } from '@goodboy/types';
import { Button, FieldError, Notice } from '@goodboy/ui';
import { requestOpenLink } from '../../../shared/lib/requestOpenLink';
import { AccessNotice } from '../../connect/AccessNotice';
import type { TaskSheetState } from '../hooks/useTaskSheet';
import { TASK_HOST_COPY } from '../TASK_HOST_COPY';
import { taskPageOf } from '../taskPageOf';

type Props = {
  readonly sheet: TaskSheetState;
  readonly workspaceId: WorkspaceId;
};

const LISTED = new Intl.ListFormat('en', { style: 'long', type: 'conjunction' });

export const TaskTroubleNotice = ({ sheet, workspaceId }: Props) => {
  const errorId = useId();
  const { trouble, where, stop } = sheet;
  const { host, place } = where;
  const needs = where.kind.value?.needs ?? [];

  if (trouble !== null && trouble.result.kind === 'unsure') {
    const { label } = TASK_HOST_COPY[trouble.host.id];
    const url = taskPageOf({ host: trouble.host, placeId: trouble.place.id });
    return (
      <Notice
        tone="warning"
        placement="inline"
        role="status"
        title={`${label} may have created this task`}
        body={`Look in ${label} before you create it again.`}
        actions={
          <Button variant="secondary" size="sm" onClick={() => requestOpenLink({ url })}>
            {`Open ${label}`}
          </Button>
        }
      />
    );
  }
  if (stop === 'needs' && host !== null && place !== null) {
    const { label } = TASK_HOST_COPY[host.id];
    const url = taskPageOf({ host, placeId: place.id });
    return (
      <Notice
        tone="warning"
        placement="inline"
        role="status"
        title={`${place.name} needs ${LISTED.format(needs)}`}
        body={`Create this one in ${label}.`}
        actions={
          <Button variant="secondary" size="sm" onClick={() => requestOpenLink({ url })}>
            {`Open ${label}`}
          </Button>
        }
      />
    );
  }
  if (trouble === null || trouble.host.id !== host?.id) {
    return null;
  }
  if (trouble.result.kind === 'key') {
    const { label } = TASK_HOST_COPY[trouble.host.id];
    const { isReadOnly } = trouble.result;
    return (
      <AccessNotice
        workspaceId={workspaceId}
        tool={trouble.host.id}
        need="write"
        title={isReadOnly ? `This ${label} key can only read` : `${label} refused your key`}
        body="Nothing was created."
        openLabel={`Connect ${label}`}
        onDone={sheet.forgetTrouble}
      />
    );
  }
  return trouble.result.kind === 'refused' ? (
    <FieldError id={errorId} error={trouble.result.message} />
  ) : null;
};
