import '../content/SubPage.css';
import '../home/sections/Chapter.css';
import './FeaturesPage.css';
import { Analytics } from '@vercel/analytics/react';
import { Landscape } from '../../components/Landscape';
import { StarButton } from '../../components/StarButton';
import { Statement } from '../../components/Statement';
import { LATEST_VERSION } from '../../data/latestVersion';
import { Footer } from '../home/sections/Footer';
import { Install } from '../home/sections/Install';
import { Nav } from '../home/sections/Nav';
import { useReveal } from '../../hooks/useReveal';
import { SITE } from '../../lib/site';
import { Cluster, type FeatureCluster } from './Cluster';
import { ClusterRail } from './ClusterRail';
import data from './features.data.json';

const CLUSTERS = data.clusters as readonly FeatureCluster[];
const RAIL = CLUSTERS.map((cluster) => ({ id: cluster.id, title: cluster.title }));

export const FeaturesPage = () => {
  useReveal();

  return (
    <>
      <Nav current="features" />
      <main id="main" className="featuresPage underSky">
        <Landscape time="morn" kind="band" isPriority />
        <div className="shell">
          <div className="ftIntro">
            <Statement
              headingId="features-title"
              eyebrow="All features"
              eyebrowKind="page"
              heading="Everything Goodboy does"
              lead="Nine groups, from setup to storage. Each shows the main features, with a picture."
              level={1}
            >
              <div className="ctaRow ftHeadLinks">
                <StarButton location="features" variant="touch" />
                <a className="refLink" href={SITE.docs}>
                  Full reference
                </a>
                {LATEST_VERSION === '' ? null : (
                  <a className="refLink" href={SITE.release(LATEST_VERSION)}>
                    New in {LATEST_VERSION}
                  </a>
                )}
              </div>
            </Statement>
          </div>
        </div>
        <ClusterRail items={RAIL} />
        {CLUSTERS.map((cluster) => (
          <Cluster key={cluster.id} cluster={cluster} />
        ))}
        <Install />
      </main>
      <Footer />
      <Analytics />
    </>
  );
};
