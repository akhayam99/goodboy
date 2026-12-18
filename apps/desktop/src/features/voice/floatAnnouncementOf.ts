import type { FloatView } from './floatViewOf';
import { unloadedTextOf } from './unloadedTextOf';

type Params = {
  readonly view: FloatView;
};

export const floatAnnouncementOf = ({ view }: Params): string => {
  if (view.kind === 'listening') {
    return 'Listening';
  }
  if (view.kind === 'dictating') {
    return `Dictating into ${view.name}`;
  }
  if (view.kind === 'working') {
    return 'Working';
  }
  if (view.kind === 'unloaded') {
    return unloadedTextOf({ said: view.said });
  }
  if (view.kind === 'line') {
    return view.text;
  }
  if (view.kind === 'answer') {
    return view.answer.headline;
  }
  if (view.kind === 'choice') {
    return 'Needs you: pick one of the options.';
  }
  if (view.kind !== 'plan') {
    return '';
  }
  if (view.plan.status !== 'needs') {
    return 'Working';
  }
  const pending = view.plan.steps.find((step) => step.status === 'needs')?.pending ?? null;
  if (pending === null) {
    return 'Needs you';
  }
  if (pending.kind === 'confirm') {
    return `Needs you: ${pending.text}. Enter confirms, Esc cancels.`;
  }
  return `Needs you: ${pending.question}. Press 1 to ${pending.candidates.length}, Esc cancels.`;
};
