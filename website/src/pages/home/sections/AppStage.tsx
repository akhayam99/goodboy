import './AppStage.css';
import { useState } from 'react';
import { ArrowIcon } from '../../../components/ArrowIcon';
import { Capture } from '../../../components/Capture';
import { usePlayThrough } from '../../../hooks/usePlayThrough';
import { APP_SCENES } from './APP_SCENES';
import { SectionHead } from './SectionHead';

const HOLD_MS = 4200;
const STAGE_PX = 760;
const STAGE_FROM_PX = 1024;

export const AppStage = () => {
  const { ref, index, isPlaying, isManual, hasStarted, choose, hold, release } =
    usePlayThrough<HTMLDivElement>({
      count: APP_SCENES.length,
      holdMs: HOLD_MS,
      fromPx: STAGE_FROM_PX,
    });
  const [isTouched, setIsTouched] = useState(false);

  return (
    <section className="appStage" id="app" aria-labelledby="app-title">
      <div className="shell appStageShell">
        <SectionHead
          headingId="app-title"
          title="You follow the work in one window"
          rest="from the first plan to the merge"
        />
        <div
          ref={ref}
          className="appScenes"
          data-playing={isPlaying ? '' : undefined}
          onMouseEnter={hold}
          onMouseLeave={release}
        >
          {APP_SCENES.map((scene, position) => (
            <article
              key={scene.id}
              id={scene.id}
              className="appScene"
              data-active={position === index ? '' : undefined}
              data-moved={isTouched || index > 0 ? '' : undefined}
            >
              <div className="appSceneText">
                <h3>
                  <button
                    type="button"
                    aria-expanded={position === index}
                    onClick={() => {
                      setIsTouched(true);
                      choose({ position });
                    }}
                  >
                    {scene.title}
                  </button>
                </h3>
                <div className="appSceneMore">
                  <div>
                    <p>{scene.text}</p>
                    <span className="appSceneLinks">
                      <a className="appSceneLink" href={scene.href} data-see-more="">
                        Read more
                        <span className="readMoreAbout"> about {scene.title.toLowerCase()}</span>
                        <ArrowIcon />
                      </a>
                      {scene.guide === undefined ? null : (
                        <a className="sectionGuide" href={scene.guide.href}>
                          {scene.guide.label}
                        </a>
                      )}
                    </span>
                  </div>
                </div>
              </div>
              <div className="appSceneFrame">
                <Capture
                  capture={scene.capture}
                  maxPx={STAGE_PX}
                  isStill
                  isNeeded={
                    hasStarted && (isManual || position === index || position === index + 1)
                  }
                />
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
};
