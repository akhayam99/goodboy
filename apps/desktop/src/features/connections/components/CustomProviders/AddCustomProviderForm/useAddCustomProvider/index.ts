import { useRef, useState } from 'react';
import type { CustomPreset } from '@goodboy/core/providers';
import { useAppStore } from '../../../../../../store';
import { CHECK_BROKEN } from '../../../CHECK_BROKEN';
import { probeCustomProvider, type CustomProbeList } from '../../probeCustomProvider';
import { probeFailureMessage } from '../../probeFailureMessage';
import { publicCatalogOf } from '../../publicCatalogOf';
import { draftsFromIds, modelsOfDrafts, type DraftModel } from '../draftModels';

export type FormPhase = 'idle' | 'testing' | 'tested' | 'saving';

type Params = {
  readonly preset: CustomPreset | null;
  readonly onDone: () => void;
};

type PatchParams = {
  readonly id: string;
  readonly patch: Partial<DraftModel>;
};

type FieldParams = {
  readonly field: 'name' | 'baseUrl' | 'apiKey';
  readonly value: string;
};

export const useAddCustomProvider = ({ preset, onDone }: Params) => {
  const addCustomProvider = useAppStore((state) => state.addCustomProvider);
  const [name, setName] = useState(preset?.name ?? '');
  const [baseUrl, setBaseUrl] = useState(preset?.baseUrl ?? '');
  const [apiKey, setApiKey] = useState(preset?.keyPlaceholder ?? '');
  const [phase, setPhase] = useState<FormPhase>('idle');
  const [drafts, setDrafts] = useState<ReadonlyArray<DraftModel>>([]);
  const [query, setQuery] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [list, setList] = useState<CustomProbeList | null>(null);
  const latest = useRef(0);
  const catalog = publicCatalogOf({ baseUrl });
  const needle = query.trim().toLowerCase();
  const visibleDrafts = drafts.filter((draft) => draft.name.toLowerCase().includes(needle));

  const edit = () => {
    latest.current += 1;
    setPhase('idle');
    setList(null);
    setDrafts([]);
    setQuery('');
    setError(null);
  };

  const test = async () => {
    latest.current += 1;
    const request = latest.current;
    setPhase('testing');
    setError(null);
    const result = await probeCustomProvider({ baseUrl, apiKey, catalog }).catch(() => ({
      kind: 'broken' as const,
    }));
    if (request !== latest.current) {
      return;
    }
    if (result.kind === 'broken') {
      setDrafts([]);
      setPhase('idle');
      setError(CHECK_BROKEN);
      return;
    }
    if (result.kind !== 'ok') {
      setDrafts([]);
      setPhase('idle');
      setError(probeFailureMessage({ result }));
      return;
    }
    if (result.models.length === 0) {
      setDrafts([]);
      setPhase('idle');
      setError(`${result.host} lists no model you can add. Nothing was saved.`);
      return;
    }
    setList(result);
    setDrafts(draftsFromIds({ ids: result.models.map((model) => model.id) }));
    setPhase('tested');
  };

  const save = async () => {
    const parsed = modelsOfDrafts({ drafts: drafts.filter((draft) => draft.isEnabled) });
    if (parsed.kind === 'invalid') {
      setError(parsed.reason);
      return;
    }
    setPhase('saving');
    setError(null);
    try {
      await addCustomProvider({ name, baseUrl, apiKey, models: parsed.models });
    } catch (failure) {
      setPhase('tested');
      setError(failure instanceof Error ? failure.message : "Couldn't save the provider.");
      return;
    }
    onDone();
  };

  const patchDraft = ({ id, patch }: PatchParams) =>
    setDrafts((current) =>
      current.map((draft) => (draft.id === id ? { ...draft, ...patch } : draft)),
    );

  const turnOnAll = () =>
    setDrafts((current) => current.map((draft) => ({ ...draft, isEnabled: true })));

  const changeField = ({ field, value }: FieldParams) => {
    if (field === 'name') {
      setName(value);
      return;
    }
    if (field === 'baseUrl') {
      setBaseUrl(value);
    }
    if (field === 'apiKey') {
      setApiKey(value);
    }
    edit();
  };

  return {
    name,
    baseUrl,
    apiKey,
    phase,
    drafts,
    visibleDrafts,
    query,
    error,
    list,
    changeField,
    setQuery,
    patchDraft,
    turnOnAll,
    test,
    save,
  };
};
