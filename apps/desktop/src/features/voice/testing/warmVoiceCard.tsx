import { Suspense } from 'react';
import { expect } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import { LazyCardKeys } from '../components/VoiceCard/LazyCardKeys';
import { LazyVoiceCard } from '../components/VoiceCard/LazyVoiceCard';

export const warmVoiceCard = async (): Promise<void> => {
  const { container, unmount } = render(
    <Suspense fallback={<span data-warming="" />}>
      <LazyCardKeys view={{ kind: 'none' }} />
      <LazyVoiceCard view={{ kind: 'none' }} onClose={() => undefined} onOpen={() => undefined} />
    </Suspense>,
  );
  await waitFor(() => expect(container.querySelector('[data-warming]')).toBeNull(), {
    timeout: 20_000,
  });
  unmount();
};
