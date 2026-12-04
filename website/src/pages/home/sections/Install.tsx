import './Install.css';
import { useEffect, useRef, useState } from 'react';
import { Chapter } from '../../../components/Chapter';
import { DownloadLink } from '../../../components/DownloadLink';
import { StarButton } from '../../../components/StarButton';
import { useDownloads } from '../../../hooks/useDownloads';
import { SITE } from '../../../lib/site';
import { trackAttributes } from '../../../lib/trackAttributes';

const COPIED_MS = 1500;

export const Install = () => {
  const { platform, urls, versions, primary } = useDownloads();
  const step =
    platform === 'linux' ? 'Get Goodboy for your Linux computer.' : 'Get Goodboy for your Mac.';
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
    <Chapter
      id="install"
      tone="band"
      head={{
        eyebrow: 'Install',
        eyebrowKind: 'page',
        heading: 'Get Goodboy running',
        lead: 'Three steps.',
      }}
    >
      <div className="install">
        <div className="installCta" data-reveal="">
          <div className="onlyFine">
            <DownloadLink
              packageName={primary.packageName}
              location="install"
              urls={urls}
              versions={versions}
              className="btn installMain"
            >
              {primary.label}
            </DownloadLink>
            <p className="installAlt">
              {platform === 'linux' ? (
                <>
                  Also as{' '}
                  <DownloadLink
                    packageName="deb"
                    location="install"
                    urls={urls}
                    versions={versions}
                  >
                    .deb
                  </DownloadLink>{' '}
                  and{' '}
                  <DownloadLink
                    packageName="rpm"
                    location="install"
                    urls={urls}
                    versions={versions}
                  >
                    .rpm
                  </DownloadLink>
                  .{' '}
                  <DownloadLink
                    packageName="dmg"
                    location="install"
                    urls={urls}
                    versions={versions}
                  >
                    macOS build
                  </DownloadLink>
                </>
              ) : (
                <DownloadLink
                  packageName="appimage"
                  location="install"
                  urls={urls}
                  versions={versions}
                >
                  Linux build
                </DownloadLink>
              )}
            </p>
            {platform === 'mac' ? (
              <p className="installBrew">
                <span className="installDim">or with Homebrew</span> <code>{SITE.brew}</code>{' '}
                <button
                  type="button"
                  onClick={handleCopy}
                  aria-live="polite"
                  {...trackAttributes({
                    event: 'copy_install_command',
                    params: { install_method: 'brew' },
                  })}
                >
                  {isCopied ? 'Copied' : 'Copy'}
                </button>
              </p>
            ) : null}
            <p className="installAlt">
              Not ready to install?{' '}
              <a
                href={SITE.demo}
                {...trackAttributes({ event: 'demo_click', params: { cta_location: 'install' } })}
              >
                Try the live demo
              </a>{' '}
              in your browser.
            </p>
          </div>
          <div className="onlyCoarse">
            <StarButton location="install" variant="touch" />
            <p className="installAlt">
              Goodboy runs on macOS and Linux. Star it now and find it on your computer later.
            </p>
          </div>
          <a className="installFeatures" href={SITE.features}>
            Explore the features
            <span aria-hidden="true">→</span>
          </a>
        </div>
        <ol className="installSteps" data-reveal="">
          <li>
            <b>Download</b>
            <span className="onlyFine">{step}</span>
            <span className="onlyCoarse">On your Mac or Linux computer.</span>
          </li>
          <li>
            <b>Sign in to a provider</b>
            <span>Claude, Codex, Cursor, Gemini and more. Use the plans you already pay for.</span>
          </li>
          <li>
            <b>New workspace</b>
            <span>
              Pick a repo you work on. Your first task starts from an issue or a sentence.
            </span>
          </li>
        </ol>
        <p className="installBug" data-reveal="">
          Found a bug? Report it from the app, or{' '}
          <a href={SITE.newIssue}>open an issue on GitHub</a>.
        </p>
      </div>
    </Chapter>
  );
};
