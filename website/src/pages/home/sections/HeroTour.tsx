import './HeroTour.css';
import { useEffect, useState } from 'react';
import { Capture } from '../../../components/Capture';
import { usePlayThrough } from '../../../hooks/usePlayThrough';
import { APP_VIEWS } from '../../../lib/APP_VIEWS';
import { HERO_VIEW_PX } from '../../../lib/HERO_VIEW_PX';

const HOLD_MS = 3400;
const PANEL_ID = 'hero-view';

export const HeroTour = () => {
  const { ref, index, isPlaying, choose, hold, release } = usePlayThrough<HTMLDivElement>({
    count: APP_VIEWS.length,
    holdMs: HOLD_MS,
  });
  const [loaded, setLoaded] = useState<readonly number[]>([0]);

  useEffect(() => {
    const wanted = isPlaying ? [index, (index + 1) % APP_VIEWS.length] : [index];
    setLoaded((current) => {
      const missing = wanted.filter((entry) => !current.includes(entry));
      return missing.length === 0 ? current : [...current, ...missing];
    });
  }, [index, isPlaying]);

  return (
    <div
      ref={ref}
      className="heroTour"
      onMouseEnter={hold}
      onMouseLeave={release}
      data-hero-capture=""
    >
      <div className="heroTabs" role="tablist" aria-label="Pages of the app">
        {APP_VIEWS.map((view, position) => (
          <button
            key={view.id}
            type="button"
            role="tab"
            className="heroTab"
            aria-selected={position === index}
            aria-controls={PANEL_ID}
            onClick={() => choose({ position })}
          >
            {view.label}
          </button>
        ))}
      </div>
      <div className="heroViews" id={PANEL_ID} role="tabpanel" aria-label={APP_VIEWS[index]?.label}>
        {APP_VIEWS.map((view, position) =>
          loaded.includes(position) ? (
            <div
              key={view.id}
              className="heroView"
              data-active={position === index ? '' : undefined}
              aria-hidden={position !== index}
            >
              <Capture capture={view.capture} isHero={position === 0} maxPx={HERO_VIEW_PX} />
            </div>
          ) : null,
        )}
      </div>
    </div>
  );
};
