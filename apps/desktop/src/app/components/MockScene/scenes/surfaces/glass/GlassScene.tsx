import { useEffect } from 'react';
import { Notice } from '@goodboy/ui';
import { applyDocumentMaterial, type Material } from '../../../../../../shared/lib/material';
import { applyDocumentTheme, type Theme } from '../../../../../../shared/lib/theme';
import { BoardShellScene } from '../../BoardShellScene';

type Props = {
  readonly theme: Theme;
  readonly material: Material;
};

export const GlassScene = ({ theme, material }: Props) => {
  useEffect(() => {
    applyDocumentTheme({ theme });
    applyDocumentMaterial({ material });
    return () => applyDocumentMaterial({ material: 'solid' });
  }, [theme, material]);

  return (
    <>
      <BoardShellScene />
      <div className="fixed right-6 bottom-14 z-toast w-80">
        <Notice
          tone="success"
          placement="floating"
          title="Merged payments-api #418"
          body="ledger-core picks it up on the next run."
        />
      </div>
    </>
  );
};

export const GLASS_SCENES = {
  'glass-solid-dark': () => <GlassScene theme="dark" material="solid" />,
  'glass-on-dark': () => <GlassScene theme="dark" material="glass" />,
  'glass-solid-light': () => <GlassScene theme="light" material="solid" />,
  'glass-on-light': () => <GlassScene theme="light" material="glass" />,
};
