'use client';
import { useCallback, useEffect, useState } from 'react';
import { buzz, post, useNow } from '@/lib/client';
import { clock, dayKey, hm, liveTotals, timer } from '@/lib/time';
import { Avatar, Confirm, Done, Icon } from './ui';

function BigButton({ tone, icon, label, hint, disabled, busy, onClick }) {
  return (
    <button className={`big-btn bb-${tone}`} disabled={disabled || busy} onClick={onClick}>
      <span className="bb-icon">{busy ? <span className="spinner sm" /> : <Icon name={icon} size={30} />}</span>
      <span className="bb-text">
        <span className="bb-label">{label}</span>
        {hint && <span className="bb-hint">{hint}</span>}
      </span>
    </button>
  );
}

export default function MePanel({ worker, status, log, settings, apply, onChange }) {
  const now = useNow();
  const [busy, setBusy] = useState(null);
  const [err, setErr] = useState('');
  const [askOut, setAskOut] = useState(false);
  const [done, setDone] = useState(null);
  const state = status?.state || 'off';
  const t = liveTotals(status, log, now);

  useEffect(() => setErr(''), [state]);
  const closeDone = useCallback(() => setDone(null), []);

  // break rules
  const maxB = settings.maxBreaks;
  const breaksLeft = maxB === null ? Infinity : Math.max(0, maxB - t.n);
  const cdLeft = Math.max(0, (status?.lastBreakEnd || 0) + settings.cooldownMin * 60000 - now);
  const canBreak = state === 'working' && breaksLeft > 0 && cdLeft <= 0;
  const breakMax = settings.breakMaxMin > 0 ? settings.breakMaxMin * 60 : 0;
  const breakOver = state === 'break' && breakMax > 0 && t.elapsed > breakMax;

  let breakHint;
  if (maxB === 0) breakHint = 'Почивките са изключени';
  else if (breaksLeft <= 0) breakHint = 'Нямаш повече почивки днес';
  else if (cdLeft > 0) breakHint = `Може след ${hm(cdLeft / 1000 + 59)}`;
  else if (maxB === null) breakHint = 'Натисни, когато излизаш в почивка';
  else breakHint = `Остават ти ${breaksLeft} ${breaksLeft === 1 ? 'почивка' : 'почивки'} днес`;

  async function act(action) {
    if (busy) return;
    buzz();
    setBusy(action);
    setErr('');
    try {
      const d = await post('/api/action', { workerId: worker.id, action });
      apply(d);
      const at = clock(d.now || Date.now());
      if (action === 'in') setDone({ title: 'Започна работа', sub: `в ${at} ч. Успешен ден!` });
      if (action === 'break')
        setDone({ title: 'Приятна почивка!', sub: breakMax ? `Имаш до ${settings.breakMaxMin} минути` : `от ${at} ч.` });
      if (action === 'resume') setDone({ title: 'Добре дошъл обратно!', sub: 'Часовникът пак върви' });
      if (action === 'out') {
        const w = d.logs?.[worker.id]?.[dayKey(d.now || Date.now())]?.w || t.w;
        setDone({ title: 'Край на работата', sub: `Днес изработи ${hm(w)}. Довиждане!` });
      }
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className={`me card state-${state}`} data-tour="me">
      <div className="me-hello">
        <Avatar id={worker.id} name={worker.name} size={52} />
        <div>
          <div className="me-hi">Здравей,</div>
          <div className="me-name">{worker.name}</div>
        </div>
      </div>

      <div className={`me-status s-${state}`} data-tour="status">
        <div className="ms-label">
          <span className="ms-dot" />
          {state === 'off' && 'Не си на работа'}
          {state === 'working' && 'Работиш'}
          {state === 'break' && 'В почивка си'}
        </div>
        {(state !== 'off' || t.w > 0) && (
          <div className={`big-timer${breakOver ? ' danger' : ''}`}>
            {state === 'break' ? timer(t.elapsed) : timer(t.w)}
          </div>
        )}
        <div className="ms-sub">
          {state === 'off' && (t.w > 0 ? 'изработено днес' : 'Натисни зеления бутон, когато започнеш')}
          {state === 'working' && 'изработено днес'}
          {state === 'break' &&
            (!breakMax
              ? 'време в почивка'
              : breakOver
              ? `Почивката е по-дълга с ${hm(t.elapsed - breakMax)}`
              : `остават ${hm(breakMax - t.elapsed + 59)} от почивката`)}
        </div>
      </div>

      <div className="me-actions" data-tour="actions">
        {state === 'off' && (
          <BigButton
            tone="green"
            icon="play"
            label="Започни работа"
            hint="Натисни, когато пристигнеш"
            busy={busy === 'in'}
            onClick={() => act('in')}
          />
        )}
        {state === 'working' && (
          <>
            <BigButton
              tone="amber"
              icon="cup"
              label="Почивка"
              hint={breakHint}
              disabled={!canBreak || !!busy}
              busy={busy === 'break'}
              onClick={() => act('break')}
            />
            <BigButton
              tone="red"
              icon="stop"
              label="Край на работата"
              hint="Натисни, когато си тръгваш"
              disabled={!!busy}
              busy={busy === 'out'}
              onClick={() => setAskOut(true)}
            />
          </>
        )}
        {state === 'break' && (
          <>
            <BigButton
              tone="green"
              icon="play"
              label="Обратно на работа"
              hint="Натисни, като се върнеш"
              busy={busy === 'resume'}
              onClick={() => act('resume')}
            />
            <BigButton
              tone="red"
              icon="stop"
              label="Край на работата"
              hint="Натисни, когато си тръгваш"
              disabled={!!busy}
              busy={busy === 'out'}
              onClick={() => setAskOut(true)}
            />
          </>
        )}
      </div>

      {err && <div className="err fade-in">{err}</div>}

      {state !== 'off' && (
        <div className="me-facts">
          <span>Започна в <b>{status?.startedAt ? clock(status.startedAt) : '—'}</b></span>
          <span>Почивки днес: <b>{t.n}{maxB === null ? '' : ` от ${maxB}`}</b></span>
        </div>
      )}

      <button className="me-switch" onClick={onChange}>
        <Icon name="user" size={18} /> Не си {worker.name.split(' ')[0]}? Смени името
      </button>

      {askOut && (
        <Confirm
          title="Приключваш ли за днес?"
          text={`Днес си работил ${hm(t.w)}.`}
          yes="Да, приключвам"
          no="Не, продължавам"
          danger
          onNo={() => setAskOut(false)}
          onYes={() => {
            setAskOut(false);
            act('out');
          }}
        />
      )}
      {done && <Done title={done.title} sub={done.sub} onClose={closeDone} />}
    </section>
  );
}
