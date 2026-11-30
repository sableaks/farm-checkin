'use client';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

/* Shows the tour automatically once per device (per key); `start` replays it. */
export function useTour(key, ready) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!ready) return;
    let seen = true;
    try {
      seen = !!localStorage.getItem(key);
    } catch {}
    if (seen) return;
    const t = setTimeout(() => setOpen(true), 700);
    return () => clearTimeout(t);
  }, [key, ready]);
  const start = useCallback(() => setOpen(true), []);
  const close = useCallback(() => {
    setOpen(false);
    try {
      localStorage.setItem(key, '1');
    } catch {}
  }, [key]);
  return { open, start, close };
}

const find = (sel) => {
  if (!sel) return null;
  for (const s of [].concat(sel)) {
    const el = document.querySelector(s);
    if (el && el.getClientRects().length) return el;
  }
  return null;
};

/*
 * steps: [{ target?: selector | selector[], title, text, before?: () => void }]
 * A dimmed screen with a "spotlight" hole around the target and a card with
 * Back / Next and an always-visible "Пропусни" (skip) button.
 */
export default function Tour({ steps, onClose }) {
  const [i, setI] = useState(0);
  const [rect, setRect] = useState(null);
  const [vw, setVw] = useState({ w: 1024, h: 768 });
  const cardRef = useRef(null);
  const step = steps[Math.min(i, steps.length - 1)];
  const last = i >= steps.length - 1;

  const measure = useCallback(() => {
    setVw({ w: window.innerWidth, h: window.innerHeight });
    const el = find(step.target);
    if (!el) return setRect(null);
    const r = el.getBoundingClientRect();
    setRect({ x: r.left, y: r.top, w: r.width, h: r.height });
  }, [step]);

  useLayoutEffect(() => {
    step.before?.();
    let raf;
    const t0 = setTimeout(() => {
      const el = find(step.target);
      if (el) {
        // bring it into view inside sideways-scrolling bars (e.g. tabs on a phone)
        el.scrollIntoView({ block: 'nearest', inline: 'center' });
        const r = el.getBoundingClientRect();
        // keep room for the card: aim the target a bit above center
        const goal = window.innerHeight * 0.36 - Math.min(r.height, window.innerHeight * 0.5) / 2;
        window.scrollBy({ top: r.top - goal, behavior: 'smooth' });
      }
      measure();
    }, 60);
    const t1 = setTimeout(measure, 450);
    const t2 = setTimeout(measure, 900);
    const on = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(measure);
    };
    window.addEventListener('resize', on);
    window.addEventListener('scroll', on, true);
    return () => {
      clearTimeout(t0);
      clearTimeout(t1);
      clearTimeout(t2);
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', on);
      window.removeEventListener('scroll', on, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i]);

  useEffect(() => {
    const k = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight' || e.key === 'Enter') last ? onClose() : setI((x) => x + 1);
      if (e.key === 'ArrowLeft') setI((x) => Math.max(0, x - 1));
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [last, onClose]);

  useEffect(() => {
    cardRef.current?.querySelector('.tour-next')?.focus({ preventScroll: true });
  }, [i]);

  // card placement
  const pad = 8;
  const mobile = vw.w < 640;
  let cardStyle;
  let cls = 'tour-card card';
  if (!rect) {
    cls += ' center';
  } else if (mobile) {
    const below = rect.y + rect.h / 2 < vw.h / 2;
    cls += below ? ' dock-bottom' : ' dock-top';
  } else {
    const cardW = 380;
    const left = Math.min(Math.max(16, rect.x + rect.w / 2 - cardW / 2), vw.w - cardW - 16);
    const spaceBelow = vw.h - (rect.y + rect.h + pad);
    if (spaceBelow > 250) cardStyle = { left, top: rect.y + rect.h + pad + 12 };
    else if (rect.y - pad > 250) cardStyle = { left, bottom: vw.h - rect.y + pad + 12 };
    else cls += ' dock-bottom';
  }

  return createPortal(
    <div className="tour" role="dialog" aria-modal="true" aria-label="Обиколка на сайта">
      <div className="tour-block" />
      {rect ? (
        <div
          className="tour-spot"
          style={{
            transform: `translate(${rect.x - pad}px, ${rect.y - pad}px)`,
            width: rect.w + pad * 2,
            height: rect.h + pad * 2,
          }}
        />
      ) : (
        <div className="tour-dim" />
      )}
      <div className={cls} style={cardStyle} ref={cardRef} key={i}>
        <div className="tour-top">
          <span className="tour-count">Стъпка {i + 1} от {steps.length}</span>
          <button className="tour-skip" onClick={onClose}>Пропусни ✕</button>
        </div>
        <h3 className="tour-t">{step.title}</h3>
        <p className="tour-p">{step.text}</p>
        <div className="tour-foot">
          <div className="tour-dots" aria-hidden>
            {steps.map((_, j) => (
              <span key={j} className={j === i ? 'on' : ''} />
            ))}
          </div>
          <div className="tour-btns">
            {i > 0 && (
              <button className="btn btn-ghost" onClick={() => setI(i - 1)}>Назад</button>
            )}
            <button className="btn btn-green tour-next" onClick={() => (last ? onClose() : setI(i + 1))}>
              {last ? 'Разбрах!' : 'Напред →'}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
