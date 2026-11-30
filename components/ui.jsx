'use client';
import { memo, useEffect } from 'react';
import { createPortal } from 'react-dom';

// Overlays render straight into <body>, so a parent card's transform/overflow can't clip them
const portal = (node) => (typeof document === 'undefined' ? null : createPortal(node, document.body));
import { useMinute } from '@/lib/client';
import { clock, hueFor, initials } from '@/lib/time';

export function Avatar({ id, name, size = 44 }) {
  const h = hueFor(id);
  return (
    <span
      className="avatar"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.38,
        background: `hsl(${h} 55% 92%)`,
        color: `hsl(${h} 55% 30%)`,
      }}
      aria-hidden
    >
      {initials(name)}
    </span>
  );
}

const LABEL = { working: 'На работа', break: 'В почивка', off: 'Не е на работа' };

export function StatusPill({ state = 'off' }) {
  return (
    <span className={`pill pill-${state}`}>
      <span className="dot" />
      {LABEL[state] || LABEL.off}
    </span>
  );
}

function Clock() {
  return clock(useMinute());
}

export const Header = memo(function Header({ online, right }) {
  return (
    <header className="top">
      <div className="brand">
        <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden>
          <path d="M16 29V12" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" fill="none" />
          <path d="M16 13c0-5 3-8 8-9 0 5-3 8-8 9zM16 13c0-5-3-8-8-9 0 5 3 8 8 9z" fill="currentColor" />
          <path d="M16 21c0-4 3-6 7-7 0 4-3 6-7 7zM16 21c0-4-3-6-7-7 0 4 3 6 7 7z" fill="currentColor" opacity=".7" />
        </svg>
        <div>
          <div className="brand-t">Ферма · Смени</div>
          <div className="brand-s">
            <span className={`live ${online ? 'on' : 'off'}`} />
            {online ? 'На живо' : 'Няма връзка…'} · <Clock />
          </div>
        </div>
      </div>
      {right}
    </header>
  );
});

const ICONS = {
  play: <path d="M8 5.5v13l11-6.5z" fill="currentColor" />,
  cup: (
    <g fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 9h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z" />
      <path d="M16 10h1.5a2.5 2.5 0 0 1 0 5H16" />
      <path d="M8 3.5v2M12 3.5v2" />
    </g>
  ),
  stop: <rect x="6" y="6" width="12" height="12" rx="2.5" fill="currentColor" />,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />,
  help: (
    <g fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
      <circle cx="12" cy="12" r="9" />
      <path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.5v.4" />
      <circle cx="12" cy="17" r=".6" fill="currentColor" />
    </g>
  ),
  user: (
    <g fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
      <circle cx="12" cy="8.5" r="3.5" />
      <path d="M5 19.5c1.2-3.3 3.8-5 7-5s5.8 1.7 7 5" />
    </g>
  ),
};

export function Icon({ name, size = 24 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className="icon">
      {ICONS[name]}
    </svg>
  );
}

export function HelpButton({ onClick }) {
  return (
    <button className="help-btn" onClick={onClick} data-tour="help">
      <Icon name="help" size={20} />
      <span>Помощ</span>
    </button>
  );
}

/* A simple centered dialog. Closes on backdrop tap and Esc. */
export function Modal({ title, children, onClose, actions }) {
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose?.();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return portal(
    <div className="modal-bg" onClick={onClose}>
      <div className="modal card" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        {title && <h3 className="modal-t">{title}</h3>}
        {children}
        {actions && <div className="modal-actions">{actions}</div>}
      </div>
    </div>
  );
}

export function Confirm({ title, text, yes = 'Да', no = 'Не', danger, onYes, onNo }) {
  return (
    <Modal
      title={title}
      onClose={onNo}
      actions={
        <>
          <button className="btn btn-lg btn-ghost" onClick={onNo}>{no}</button>
          <button className={`btn btn-lg ${danger ? 'btn-red' : 'btn-green'}`} onClick={onYes} autoFocus>{yes}</button>
        </>
      }
    >
      {text && <p className="modal-p">{text}</p>}
    </Modal>
  );
}

/* Big check-mark confirmation that disappears by itself */
export function Done({ title, sub, onClose }) {
  useEffect(() => {
    const t = setTimeout(onClose, 2600);
    return () => clearTimeout(t);
  }, [onClose]);
  return portal(
    <div className="done-bg" onClick={onClose}>
      <div className="done card">
        <div className="done-check"><Icon name="check" size={44} /></div>
        <div className="done-t">{title}</div>
        {sub && <div className="done-s">{sub}</div>}
      </div>
    </div>
  );
}

export function Splash() {
  return (
    <div className="splash">
      <div className="spinner" />
    </div>
  );
}

export function evLabel(t) {
  return (
    {
      in: 'Започна работа',
      out: 'Приключи',
      aout: 'Приключен от управлението',
      bs: 'Почивка',
      be: 'Обратно на работа',
    }[t] || t
  );
}
