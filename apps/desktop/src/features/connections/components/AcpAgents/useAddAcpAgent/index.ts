import { useRef, useState } from 'react';
import { checkAcpCommand, type AcpPreset } from '@goodboy/core/providers';
import { useAppStore } from '../../../../../store';
import { CHECK_BROKEN } from '../../CHECK_BROKEN';
import { acpProbeMessage } from '../acpProbeMessage';
import { probeAcpAgent } from '../probeAcpAgent';

export type FormPhase = 'idle' | 'testing' | 'tested' | 'saving';

type Params = {
  readonly preset: AcpPreset | null;
  readonly onDone: () => void;
};

type FieldParams = {
  readonly field: 'name' | 'command' | 'argsText';
  readonly value: string;
};

export const useAddAcpAgent = ({ preset, onDone }: Params) => {
  const addAcpAgent = useAppStore((state) => state.addAcpAgent);
  const [name, setName] = useState(preset?.name ?? '');
  const [command, setCommand] = useState(preset?.command ?? '');
  const [argsText, setArgsText] = useState(preset?.argsText ?? '');
  const [phase, setPhase] = useState<FormPhase>('idle');
  const [error, setError] = useState<string | null>(null);
  const latest = useRef(0);

  const test = async () => {
    const checked = checkAcpCommand({ command, argsText });
    if (checked.kind === 'invalid') {
      setError(checked.reason);
      return;
    }
    latest.current += 1;
    const request = latest.current;
    setPhase('testing');
    setError(null);
    const result = await probeAcpAgent({ command: checked.command, args: checked.args }).catch(
      () => ({ kind: 'broken' as const }),
    );
    if (request !== latest.current) {
      return;
    }
    if (result.kind === 'broken') {
      setPhase('idle');
      setError(CHECK_BROKEN);
      return;
    }
    if (result.kind !== 'ok') {
      setPhase('idle');
      setError(acpProbeMessage({ result, preset }));
      return;
    }
    setPhase('tested');
  };

  const save = async () => {
    setPhase('saving');
    setError(null);
    try {
      await addAcpAgent({ name, command, argsText });
    } catch (failure) {
      setPhase('tested');
      setError(failure instanceof Error ? failure.message : "Couldn't save the agent.");
      return;
    }
    onDone();
  };

  const changeField = ({ field, value }: FieldParams) => {
    if (field === 'name') {
      setName(value);
      return;
    }
    if (field === 'command') {
      setCommand(value);
    }
    if (field === 'argsText') {
      setArgsText(value);
    }
    latest.current += 1;
    setPhase('idle');
    setError(null);
  };

  return { name, command, argsText, phase, error, changeField, test, save };
};
