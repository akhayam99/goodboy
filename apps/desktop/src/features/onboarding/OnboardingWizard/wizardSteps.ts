export const WIZARD_STEPS = ['agents', 'workspace', 'first-session'] as const;

export type WizardStepId = (typeof WIZARD_STEPS)[number];

export const WIZARD_STEP_LABEL: Readonly<Record<WizardStepId, string>> = {
  agents: 'your agent',
  workspace: 'your code',
  'first-session': 'your first task',
};

const LEGACY_WIZARD_STEPS: Readonly<Record<string, WizardStepId>> = {
  welcome: 'agents',
  tools: 'first-session',
};

const isWizardStepId = (value: string): value is WizardStepId =>
  WIZARD_STEPS.some((step) => step === value);

type SavedParams = {
  readonly raw: string | null;
};

export const savedWizardStepOf = ({ raw }: SavedParams): WizardStepId | null => {
  if (raw === null) {
    return null;
  }
  return isWizardStepId(raw) ? raw : (LEGACY_WIZARD_STEPS[raw] ?? null);
};

type CurrentParams = {
  readonly changing: WizardStepId | null;
  readonly hasAgent: boolean;
  readonly hasWorkspace: boolean;
};

export const currentStepOf = ({
  changing,
  hasAgent,
  hasWorkspace,
}: CurrentParams): WizardStepId => {
  if (changing !== null) {
    return changing;
  }
  if (!hasAgent) {
    return 'agents';
  }
  return hasWorkspace ? 'first-session' : 'workspace';
};
