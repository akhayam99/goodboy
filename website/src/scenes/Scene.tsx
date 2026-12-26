import './scenes.css';
import type { ReactNode } from 'react';

type Props = {
  readonly label: string;
  readonly className?: string;
  readonly children: ReactNode;
};

export const Scene = ({ label, className, children }: Props) => (
  <div
    className={className === undefined ? 'scene' : `scene ${className}`}
    role="img"
    aria-label={label}
    data-nosnippet=""
    data-reveal=""
  >
    <div className="scenePanel" aria-hidden="true">
      {children}
    </div>
  </div>
);
