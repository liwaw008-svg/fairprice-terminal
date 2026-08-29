'use client';

// PriceTicker: a device-pixel-ratio aware canvas that scrolls appraised
// instruments as phosphor chips across the top of the desk. Animation name:
// tickerScroll. Pauses when the tab is hidden and honors reduced motion.

import { useEffect, useRef } from 'react';
import type { Listing } from '../lib/types';
import { categoryTag, deltaBps, formatBps, groupInt, toBig } from '../lib/format';
import styles from './PriceTicker.module.css';

interface Chip {
  text: string;
  ask: number;
  mid: number;
  bps: number;
  unpriced: boolean;
}

function buildChips(listings: Listing[]): Chip[] {
  const chips: Chip[] = [];
  for (const l of listings) {
    const priced = l.appraiseState === 'appraised';
    const mid = Number(toBig(l.bandMid));
    const ask = Number(toBig(l.askUnitPrice));
    const bps = priced ? deltaBps(l.bandMid, l.askUnitPrice) : 0;
    const figure = priced ? groupInt(l.bandMid) : '----';
    chips.push({
      text: `${l.listingId}  ${categoryTag(l.category)}  ${figure}  ${
        priced ? formatBps(bps) : 'UNQTD'
      }`,
      ask,
      mid,
      bps,
      unpriced: !priced,
    });
  }
  return chips;
}

export default function PriceTicker({ listings }: { listings: Listing[] }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chipsRef = useRef<Chip[]>([]);

  useEffect(() => {
    chipsRef.current = buildChips(listings);
  }, [listings]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduce =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let raf = 0;
    let offset = 0;
    let width = 0;
    let height = 0;
    let dpr = 1;

    const css = getComputedStyle(document.documentElement);
    const phosphor = css.getPropertyValue('--phosphor').trim() || '#7fe3a3';
    const amber = css.getPropertyValue('--amber').trim() || '#e8b667';
    const down = css.getPropertyValue('--down').trim() || '#e0736a';
    const faint = css.getPropertyValue('--text-faint').trim() || '#5a6b60';

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const gap = 42;
    const speed = 0.55;

    const measureFont = '600 12px "JetBrains Mono", monospace';

    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      ctx.font = measureFont;
      ctx.textBaseline = 'middle';

      const chips = chipsRef.current;
      if (chips.length === 0) {
        ctx.fillStyle = faint;
        ctx.fillText('NO INSTRUMENTS LISTED  ::  DESK OPEN  ::  AWAITING FIRST QUOTE', 16 - (offset % 600), height / 2);
      } else {
        // Compute total run width once per frame for seamless wrap.
        let run = 0;
        const widths: number[] = [];
        for (const c of chips) {
          const w = ctx.measureText(c.text).width + gap;
          widths.push(w);
          run += w;
        }
        let x = -(offset % run);
        // Draw two passes to guarantee coverage across the viewport width.
        for (let pass = 0; pass < 2; pass += 1) {
          let cx = x + pass * run;
          for (let i = 0; i < chips.length; i += 1) {
            const c = chips[i];
            const w = widths[i];
            if (cx + w > 0 && cx < width) {
              ctx.fillStyle = c.unpriced
                ? faint
                : c.bps > 0
                ? phosphor
                : c.bps < 0
                ? down
                : amber;
              ctx.fillText(c.text, cx, height / 2);
              // separator diamond
              ctx.fillStyle = faint;
              ctx.fillText('\u25c7', cx + w - gap + 14, height / 2);
            }
            cx += w;
          }
        }
      }

      if (!reduce) offset += speed;
      raf = requestAnimationFrame(draw);
    };

    const start = () => {
      if (!raf) raf = requestAnimationFrame(draw);
    };
    const stop = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    };

    const onVisibility = () => {
      if (document.hidden) stop();
      else start();
    };

    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', onVisibility);
    start();

    return () => {
      stop();
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return (
    <div className={styles.rail} role="marquee" aria-label="Live valuation ticker">
      <span className={styles.badge}>FPX</span>
      <canvas ref={canvasRef} className={styles.canvas} />
      <span className={styles.clock} aria-hidden="true">
        LIVE
      </span>
    </div>
  );
}
