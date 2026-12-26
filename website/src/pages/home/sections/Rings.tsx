import './Rings.css';
import { useIsOnScreen } from '../../../hooks/useIsOnScreen';
import { RING_PROVIDERS } from './RING_PROVIDERS';
import { RING_TOOLS } from './RING_TOOLS';
import { RingOrbit } from './RingOrbit';
import { SectionHead } from './SectionHead';
import { SITE } from '../../../lib/site';

export const Rings = () => {
  const { ref, isOnScreen } = useIsOnScreen();

  return (
    <section
      ref={ref}
      className={isOnScreen ? 'sec rings' : 'sec rings paused'}
      aria-labelledby="rings-title"
    >
      <div className="shell ringsGrid">
        <SectionHead
          headingId="rings-title"
          title="Connect the tools you work in"
          rest="and the coding agents you already pay for"
          lead="Claude Code, Codex, Cursor, Gemini and many more agents, on your own plans or on local models."
          href={`${SITE.features}#providers`}
          about="providers and tools"
        />
        <div
          className="ringStage"
          role="group"
          aria-label="The coding agents and tools Goodboy connects to"
          data-reveal=""
        >
          <RingOrbit items={RING_PROVIDERS} isInner={false} />
          <RingOrbit items={RING_TOOLS} isInner />
          <span className="ringHub">
            <img src="/home/logo-hub.svg" alt="Goodboy" width={96} height={96} />
          </span>
        </div>
      </div>
    </section>
  );
};
