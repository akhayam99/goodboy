import type { AcpPreset } from '@goodboy/core/providers';
import { isWindows } from '../../../../shared/platform/isWindows';
import { computerWord } from '../../../../shared/platform/computerWord';
import { asSentence } from '../../../../shared/utils/asSentence';
import type { AcpProbeResult } from './probeAcpAgent';

type Params = {
  readonly result: Exclude<AcpProbeResult, { readonly kind: 'ok' }>;
  readonly preset: AcpPreset | null;
};

type PresetParams = {
  readonly preset: AcpPreset;
};

const installStepOf = ({ preset }: PresetParams): string => {
  if (!isWindows()) {
    return preset.installCommand === null
      ? 'Install it, then try again.'
      : `Install it with ${preset.installCommand}, then try again.`;
  }
  return preset.windowsInstallCommand === null
    ? "Install it from its maker's site, then try again."
    : `In PowerShell run ${preset.windowsInstallCommand}, then try again.`;
};

const signInStepOf = ({ preset }: PresetParams): string =>
  preset.signInStep === null
    ? 'Sign in in a terminal, then try again.'
    : `Run ${preset.signInStep}, then try again.`;

type UnsureParams = {
  readonly preset: AcpPreset | null;
  readonly otherwise: string;
};

const unsureStepOf = ({ preset, otherwise }: UnsureParams): string =>
  preset === null || preset.signInStep === null
    ? otherwise
    : ` If you haven't signed in, run ${preset.signInStep}, then try again.`;

export const acpProbeMessage = ({ result, preset }: Params): string => {
  switch (result.kind) {
    case 'notFound':
      return preset === null
        ? `That command wasn't found on this ${computerWord()}. Nothing was saved.`
        : `${preset.name} isn't installed on this ${computerWord()}. ${installStepOf({ preset })} Nothing was saved.`;
    case 'notAcp':
      return "It started, but it doesn't speak the Agent Client Protocol. Nothing was saved.";
    case 'noAnswer':
      return `It started, but it didn't answer in time.${unsureStepOf({ preset, otherwise: ' Check the command, then try again.' })} Nothing was saved.`;
    case 'neverAsks':
      return "It never asks before it changes something, so a level can't hold it. Nothing was saved.";
    case 'authRequired':
      return preset === null
        ? `It needs you to sign in first: ${asSentence({ text: result.message })} Nothing was saved.`
        : `${preset.name} needs you to sign in first. ${signInStepOf({ preset })} Nothing was saved.`;
    case 'failed':
      return `It failed to start a session: ${asSentence({ text: result.message })}${unsureStepOf({ preset, otherwise: '' })} Nothing was saved.`;
    default: {
      const exhaustive: never = result;
      return exhaustive;
    }
  }
};
