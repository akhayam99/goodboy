import './Install.css';
import './SectionHead.css';
import { useEffect, useRef, useState } from 'react';
import { DownloadLink } from '../../../components/DownloadLink';
import { StarButton } from '../../../components/StarButton';
import { useDownloads } from '../../../hooks/useDownloads';
import { SITE } from '../../../lib/site';
import { trackAttributes } from '../../../lib/trackAttributes';

const COPIED_MS = 1600;

export const Install = () => {
  const { platform, urls, versions, primary } = useDownloads();
  const [isCopied, setIsCopied] = useState(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timeoutRef.current !== null) {
        clearTimeout(timeoutRef.current);
      }
    },
    [],
  );

  const handleCopy = () => {
    if (typeof navigator === 'undefined' || navigator.clipboard === undefined) {
      return;
    }
    navigator.clipboard
      .writeText(SITE.brew)
      .then(() => {
        setIsCopied(true);
        if (timeoutRef.current !== null) {
          clearTimeout(timeoutRef.current);
        }
        timeoutRef.current = setTimeout(() => setIsCopied(false), COPIED_MS);
      })
      .catch(() => setIsCopied(false));
  };

  return (
    <section className="install" id="install" aria-labelledby="install-title">
      <div className="shell installShell">
        <div className="installHead">
          <h2 id="install-title" className="sectionTitle" data-reveal="">
            Try it on your next task
          </h2>
          <p className="homeLead" data-reveal="">
            Goodboy is a free agentic development environment for macOS and Linux. Sign in with the
            plans you already pay for.
          </p>
        </div>
        <div className="ctaRow onlyFine installCtas" data-reveal="">
          <DownloadLink
            packageName={primary.packageName}
            location="install"
            urls={urls}
            versions={versions}
            className="btn"
          >
            {primary.label}
          </DownloadLink>
          <a
            className="btn ghost"
            href={SITE.demo}
            {...trackAttributes({ event: 'demo_click', params: { cta_location: 'install' } })}
          >
            Try the live demo
          </a>
        </div>
        <div className="ctaRow onlyCoarse installCtas" data-reveal="">
          <a
            className="btn"
            href={SITE.demo}
            {...trackAttributes({ event: 'demo_click', params: { cta_location: 'install' } })}
          >
            Try the live demo
          </a>
          <StarButton location="install" variant="short" />
        </div>
        <div className="installMore onlyFine" data-reveal="">
          {platform === 'mac' ? (
            <div className="installBrew">
              <span className="installPrompt" aria-hidden="true">
                $
              </span>
              <code>{SITE.brew}</code>
              <button
                type="button"
                className={isCopied ? 'installCopy done' : 'installCopy'}
                aria-label={isCopied ? 'Copied' : 'Copy the install command'}
                aria-live="polite"
                onClick={handleCopy}
                {...trackAttributes({
                  event: 'copy_install_command',
                  params: { install_method: 'brew' },
                })}
              >
                {isCopied ? (
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 16 16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M3.5 8.5l3 3 6-7" />
                  </svg>
                ) : (
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 16 16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <rect x="5.5" y="5.5" width="8" height="8" rx="1.8" />
                    <path d="M10.5 3.2A1.7 1.7 0 0 0 9 2.5H4.3A1.8 1.8 0 0 0 2.5 4.3V9a1.7 1.7 0 0 0 .7 1.5" />
                  </svg>
                )}
              </button>
            </div>
          ) : null}
          <p className="installOther">
            {platform === 'linux' ? (
              <>
                <DownloadLink packageName="deb" location="install" urls={urls} versions={versions}>
                  .deb
                </DownloadLink>
                <DownloadLink packageName="rpm" location="install" urls={urls} versions={versions}>
                  .rpm
                </DownloadLink>
                <DownloadLink packageName="dmg" location="install" urls={urls} versions={versions}>
                  macOS
                </DownloadLink>
              </>
            ) : (
              <DownloadLink
                packageName="appimage"
                location="install"
                urls={urls}
                versions={versions}
              >
                Download for Linux
              </DownloadLink>
            )}
          </p>
        </div>
      </div>
    </section>
  );
};
