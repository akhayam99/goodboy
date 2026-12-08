import { fireEvent, screen } from '@testing-library/react';

type NameParams = {
  readonly name: string;
};

export const workflowControlOf = ({ name }: NameParams): HTMLElement | null =>
  screen.queryByRole('button', { name: `Workflow ${name}` });

export const hasWorkflowControl = (): boolean =>
  screen.queryAllByRole('button').some((button) => {
    const label = button.getAttribute('aria-label') ?? '';
    return label.startsWith('Workflow ') && button.hasAttribute('data-composer-setting');
  });

export const takeWorkflowOf = ({ name }: NameParams): void => {
  fireEvent.click(screen.getByRole('button', { name: 'Add to message' }));
  fireEvent.click(screen.getByRole('menuitem', { name: /^Use a workflow/ }));
  fireEvent.click(screen.getByRole('menuitemradio', { name }));
};

export const openWorkflowControlOf = ({ name }: NameParams): void => {
  const control = workflowControlOf({ name });
  if (control === null) {
    throw new Error(`Expected the workflow control for ${name}`);
  }
  fireEvent.click(control);
};

export const removeWorkflowOf = ({ name }: NameParams): void => {
  const control = workflowControlOf({ name });
  if (control === null) {
    throw new Error(`Expected the workflow control for ${name}`);
  }
  fireEvent.click(control);
  fireEvent.click(screen.getByRole('button', { name: 'Remove the workflow' }));
};
