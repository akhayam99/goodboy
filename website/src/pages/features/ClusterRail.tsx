import './ClusterRail.css';
import { useEffect, useRef, useState } from 'react';
import { DogMascot } from '../../components/DogMascot';
import { NavDownload } from '../../components/NavDownload';
import { usePushedNav } from '../../hooks/usePushedNav';

type RailItem = {
  readonly id: string;
  readonly title: string;
};

type Props = {
  readonly items: readonly RailItem[];
};

export const ClusterRail = ({ items }: Props) => {
  const [activeId, setActiveId] = useState<string>(items[0]?.id ?? '');
  const listRef = useRef<HTMLUListElement>(null);
  const { markRef, isStuck } = usePushedNav();

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') {
      return;
    }
    const visible = new Set<string>();
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) {
            visible.delete(entry.target.id);
            return;
          }
          visible.add(entry.target.id);
        });
        const first = items.find((item) => visible.has(item.id));
        if (first !== undefined) {
          setActiveId(first.id);
        }
      },
      { rootMargin: '-25% 0px -65% 0px' },
    );
    items.forEach((item) => {
      const node = document.getElementById(item.id);
      if (node !== null) {
        observer.observe(node);
      }
    });
    return () => observer.disconnect();
  }, [items]);

  useEffect(() => {
    const rail = listRef.current;
    const chip = rail?.querySelector<HTMLElement>('[aria-current="true"]');
    if (rail === null || chip === null || chip === undefined) {
      return;
    }
    if (rail.scrollWidth <= rail.clientWidth) {
      return;
    }
    const left = chip.offsetLeft - (rail.clientWidth - chip.offsetWidth) / 2;
    rail.scrollTo({ left, behavior: 'auto' });
  }, [activeId]);

  return (
    <>
      <div ref={markRef} aria-hidden="true" />
      <div className="ftRail" data-stuck={isStuck ? '' : undefined}>
        <a className="ftRailHome" href="/" aria-label="Goodboy home" inert={!isStuck}>
          <DogMascot size={24} color="#fff" />
        </a>
        <nav className="ftRailNav" aria-label="Feature groups">
          <ul className="ftRailList" ref={listRef}>
            {items.map((item) => (
              <li key={item.id}>
                <a
                  className="ftRailLink"
                  href={`#${item.id}`}
                  aria-current={item.id === activeId ? 'true' : undefined}
                >
                  {item.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <NavDownload isHidden={!isStuck} />
      </div>
    </>
  );
};
