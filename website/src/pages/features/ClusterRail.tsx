import './ClusterRail.css';
import { useEffect, useRef, useState } from 'react';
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
  const markRef = usePushedNav();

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
    const list = listRef.current;
    if (list === null) {
      return;
    }
    const place = () => {
      const chip = list.querySelector<HTMLElement>('[aria-current="true"]');
      if (chip === null) {
        return;
      }
      list.style.setProperty('--chip-left', `${chip.offsetLeft}px`);
      list.style.setProperty('--chip-width', `${chip.offsetWidth}px`);
      list.scrollTo({ left: chip.offsetLeft - (list.clientWidth - chip.offsetWidth) / 2 });
    };
    place();
    if (typeof ResizeObserver === 'undefined') {
      return;
    }
    const observer = new ResizeObserver(place);
    observer.observe(list);
    return () => observer.disconnect();
  }, [activeId]);

  return (
    <>
      <div ref={markRef} aria-hidden="true" />
      <nav className="ftRail" aria-label="Feature groups">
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
    </>
  );
};
