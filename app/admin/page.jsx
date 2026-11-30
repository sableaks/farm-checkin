'use client';
import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useFarm, useNow, useStored, post } from '@/lib/client';
import { clock, dayKey, hm, liveTotals } from '@/lib/time';
import { Avatar, Confirm, Header, HelpButton, Modal, Splash, StatusPill } from '@/components/ui';
import Summary from '@/components/Summary';
import Tour, { useTour } from '@/components/Tour';

const TABS = [
  ['live', 'Сега', 'кой работи'],
  ['people', 'Хора', 'добави / махни'],
  ['reports', 'Отчети', 'часове за месеца'],
  ['settings', 'Почивки', 'правила'],
];

export default function Admin() {
  const { data, online, apply } = useFarm();
  const [key, setKey] = useStored('farm-admin', null);
  const [authed, setAuthed] = useState(false);
  const [tab, setTab] = useState('live');
  const [reportSel, setReportSel] = useState(null);
  const [toast, setToast] = useState(null);
  const tour = useTour('farm-tour-admin-v1', authed && !!data);

  const call = useCallback(
    async (body) => {
      try {
        const d = await post('/api/admin', body, { 'x-admin-key': key || '' });
        apply(d);
        return d;
      } catch (e) {
        setToast({ t: e.message, bad: true, id: Date.now() });
        if (/парола/i.test(e.message)) {
          setAuthed(false);
          setKey(null);
        }
        throw e;
      }
    },
    [key, apply, setKey]
  );

  useEffect(() => {
    if (!key) return;
    post('/api/admin', { action: 'ping' }, { 'x-admin-key': key })
      .then((d) => {
        apply(d);
        setAuthed(true);
      })
      .catch(() => {
        setAuthed(false);
        setKey(null);
      });
  }, [key, apply, setKey]);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(id);
  }, [toast]);

  const ok = useCallback((t) => setToast({ t, bad: false, id: Date.now() }), []);
  const openReport = useCallback((id) => {
    setReportSel(id);
    setTab('reports');
    window.scrollTo({ top: 0 });
  }, []);

  const steps = useMemo(
    () => [
      {
        title: 'Добре дошъл в управлението',
        text: 'Оттук добавяш хората, виждаш кой е на работа и гледаш колко часа е изработил всеки. Ще ти покажа 4-те раздела.',
      },
      {
        target: '[data-tour="tab-live"]',
        before: () => setTab('live'),
        title: '1. Сега',
        text: 'Кой е на работа в момента и от колко часа. Ако някой забрави да натисне „Край“, можеш да му приключиш смяната оттук.',
      },
      {
        target: '[data-tour="tab-people"]',
        before: () => setTab('people'),
        title: '2. Хора',
        text: 'Тук добавяш хората, които работят при теб. Започни оттук – напиши име и натисни „Добави“.',
      },
      {
        target: '[data-tour="tab-reports"]',
        before: () => {
          setReportSel(null);
          setTab('reports');
        },
        title: '3. Отчети',
        text: 'Натисни човек и ще видиш всичко за месеца: часове, графика, ден по ден и календар, в който можеш да поправиш часове. Може и да се изтегли за Excel.',
      },
      {
        target: '[data-tour="tab-settings"]',
        before: () => setTab('settings'),
        title: '4. Почивки',
        text: 'Колко почивки на ден може да има всеки, колко да са дълги и колко време да мине между тях.',
      },
      {
        target: '[data-tour="help"]',
        before: () => setTab('live'),
        title: 'Това е!',
        text: 'Ако забравиш нещо, натисни „Помощ“ горе и ще ти покажа пак.',
      },
    ],
    []
  );

  if (!authed) return <Login onKey={setKey} hasKey={!!key} />;
  if (!data) return <Splash />;

  return (
    <main className="wrap wide">
      <Header
        online={online}
        right={
          <div className="top-right">
            <HelpButton onClick={tour.start} />
            <button className="link" onClick={() => { setKey(null); setAuthed(false); }}>Изход</button>
          </div>
        }
      />
      <nav className="tabs big">
        {TABS.map(([id, label, sub]) => (
          <button
            key={id}
            data-tour={`tab-${id}`}
            className={`tab${tab === id ? ' on' : ''}`}
            onClick={() => {
              if (id === 'reports') setReportSel(null);
              setTab(id);
            }}
          >
            <span className="tab-l">{label}</span>
            <span className="tab-s">{sub}</span>
          </button>
        ))}
      </nav>

      <div key={tab} className="fade-in">
        {tab === 'live' && <Live data={data} call={call} ok={ok} goPeople={() => setTab('people')} openReport={openReport} />}
        {tab === 'people' && <People data={data} call={call} ok={ok} />}
        {tab === 'reports' && (
          <Summary data={data} adminKey={key} sel={reportSel} onSel={setReportSel} call={call} ok={ok} />
        )}
        {tab === 'settings' && <Settings data={data} call={call} ok={ok} />}
      </div>

      <footer className="foot">
        <Link href="/">← Към страницата за работниците</Link>
      </footer>

      {toast && <div key={toast.id} className={`toast${toast.bad ? ' bad' : ''}`}>{toast.t}</div>}
      {tour.open && <Tour steps={steps} onClose={tour.close} />}
    </main>
  );
}

function Login({ onKey, hasKey }) {
  const [p, setP] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setErr('');
    try {
      await post('/api/admin', { action: 'ping' }, { 'x-admin-key': p });
      onKey(p);
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }
  if (hasKey) return <Splash />;
  return (
    <main className="wrap center">
      <form className="card login fade-in" onSubmit={submit}>
        <h2>Вход за управление</h2>
        <p className="muted">Въведи паролата и натисни „Влез“. Компютърът ще я запомни.</p>
        <input type="password" autoFocus placeholder="Парола" value={p} onChange={(e) => setP(e.target.value)} />
        <button className="btn btn-green btn-lg" disabled={busy || !p}>{busy ? '…' : 'Влез'}</button>
        {err && <div className="err">{err}</div>}
        <Link href="/" className="link mt">← Назад</Link>
      </form>
    </main>
  );
}

/* ---------------- Сега ---------------- */
function LiveKpis({ data }) {
  const now = useNow();
  const { workers, status, logs } = data;
  let teamToday = 0;
  workers.forEach((w) => (teamToday += liveTotals(status[w.id], logs[w.id], now).w));
  const working = workers.filter((w) => status[w.id]?.state === 'working').length;
  const onBreak = workers.filter((w) => status[w.id]?.state === 'break').length;
  return (
    <div className="kpis">
      <div className="kpi card"><b>{working}</b><span>на работа сега</span></div>
      <div className="kpi card"><b>{onBreak}</b><span>в почивка</span></div>
      <div className="kpi card"><b>{hm(teamToday)}</b><span>общо изработено днес</span></div>
    </div>
  );
}

function statusLine(st, t, settings) {
  const state = st?.state || 'off';
  if (state === 'working') return `Работи от ${clock(st.startedAt || st.since)} · днес ${hm(t.w)}`;
  if (state === 'break') {
    const over = settings.breakMaxMin > 0 && t.elapsed > settings.breakMaxMin * 60;
    return `В почивка от ${clock(st.since)} (${hm(t.elapsed)})${over ? ' – превишена!' : ''}`;
  }
  if (st?.lastOut && dayKey(st.lastOut) === t.today) return `Приключи в ${clock(st.lastOut)} · днес ${hm(t.w)}`;
  return 'Не е идвал днес';
}

const LiveRow = memo(function LiveRow({ w, i, st, log, settings, call, ok, openReport }) {
  const now = useNow();
  const [ask, setAsk] = useState(false);
  const state = st?.state || 'off';
  const t = liveTotals(st, log, now);
  const over = state === 'break' && settings.breakMaxMin > 0 && t.elapsed > settings.breakMaxMin * 60;
  return (
    <div className={`row card state-${state} stagger`} style={{ '--i': i }}>
      <div className="row-main static live-row">
        <Avatar id={w.id} name={w.name} />
        <div className="row-info">
          <div className="row-name">{w.name}</div>
          <div className="row-sub">
            <StatusPill state={state} />
          </div>
          <div className={`row-meta${over ? ' danger-t' : ''}`}>{statusLine(st, t, settings)}</div>
        </div>
        <div className="row-btns">
          <button className="btn btn-sm btn-ghost" onClick={() => openReport(w.id)}>Отчет</button>
          {state !== 'off' && (
            <button className="btn btn-sm btn-red-o" onClick={() => setAsk(true)}>Приключи смяната</button>
          )}
        </div>
      </div>
      {ask && (
        <Confirm
          title={`Да приключа ли смяната на ${w.name}?`}
          text="Ползвай това, ако е забравил да натисне „Край на работата“. Часовете до сега се запазват."
          yes="Да, приключи"
          no="Отказ"
          danger
          onNo={() => setAsk(false)}
          onYes={async () => {
            setAsk(false);
            await call({ action: 'forceOut', id: w.id }).catch(() => {});
            ok(`Смяната на ${w.name} е приключена`);
          }}
        />
      )}
    </div>
  );
});

function Live({ data, call, ok, goPeople, openReport }) {
  const { workers, status, logs, settings } = data;
  if (workers.length === 0) {
    return (
      <div className="card start-here">
        <h2>Започни оттук</h2>
        <p>Първо добави хората, които работят при теб. После всеки ще може да си натисне името от телефона.</p>
        <button className="btn btn-green btn-lg" onClick={goPeople}>Добави хора</button>
      </div>
    );
  }
  // working first, then break, then the rest (keeps the admin's own order inside each group)
  const rank = { working: 0, break: 1, off: 2 };
  const sorted = [...workers].sort((a, b) => rank[status[a.id]?.state || 'off'] - rank[status[b.id]?.state || 'off']);
  return (
    <section>
      <LiveKpis data={data} />
      <div className="rows">
        {sorted.map((w, i) => (
          <LiveRow
            key={w.id}
            w={w}
            i={i}
            st={status[w.id]}
            log={logs[w.id]}
            settings={settings}
            call={call}
            ok={ok}
            openReport={openReport}
          />
        ))}
      </div>
    </section>
  );
}

/* ---------------- Хора ---------------- */
function People({ data, call, ok }) {
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [rename, setRename] = useState(null); // {id, name}
  const [del, setDel] = useState(null); // worker

  async function add(e) {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    try {
      await call({ action: 'addWorker', name });
      ok(`${name.trim()} е добавен`);
      setName('');
    } catch {}
    setBusy(false);
  }

  return (
    <section>
      <form className="card add-person" onSubmit={add}>
        <h3>Добави нов човек</h3>
        <div className="add">
          <input placeholder="Име и фамилия, напр. Иван Петров" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} />
          <button className="btn btn-green btn-lg" disabled={busy || !name.trim()}>Добави</button>
        </div>
      </form>

      <div className="people-h">
        <h3>Всички хора ({data.workers.length})</h3>
        <span className="muted small">Стрелките сменят реда в списъка</span>
      </div>
      <div className="rows">
        {data.workers.length === 0 && <div className="empty card">Още няма добавени хора.</div>}
        {data.workers.map((w, i) => (
          <div key={w.id} className="row card stagger" style={{ '--i': i }}>
            <div className="row-main static person-row">
              <Avatar id={w.id} name={w.name} size={42} />
              <div className="row-info">
                <div className="row-name">{w.name}</div>
              </div>
              <div className="row-btns">
                <button className="icon-btn" disabled={i === 0} onClick={() => call({ action: 'moveWorker', id: w.id, dir: 'up' }).catch(() => {})} aria-label="Нагоре" title="Нагоре">↑</button>
                <button className="icon-btn" disabled={i === data.workers.length - 1} onClick={() => call({ action: 'moveWorker', id: w.id, dir: 'down' }).catch(() => {})} aria-label="Надолу" title="Надолу">↓</button>
                <button className="btn btn-sm btn-ghost" onClick={() => setRename({ id: w.id, name: w.name })}>Преименувай</button>
                <button className="btn btn-sm btn-red-o" onClick={() => setDel(w)}>Изтрий</button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {rename && (
        <Modal
          title="Ново име"
          onClose={() => setRename(null)}
          actions={
            <>
              <button className="btn btn-lg btn-ghost" onClick={() => setRename(null)}>Отказ</button>
              <button
                className="btn btn-lg btn-green"
                disabled={!rename.name.trim()}
                onClick={async () => {
                  const r = rename;
                  setRename(null);
                  await call({ action: 'renameWorker', id: r.id, name: r.name }).catch(() => {});
                  ok('Името е сменено');
                }}
              >
                Запази
              </button>
            </>
          }
        >
          <input
            autoFocus
            value={rename.name}
            maxLength={40}
            onChange={(e) => setRename({ ...rename, name: e.target.value })}
          />
        </Modal>
      )}
      {del && (
        <Confirm
          title={`Да изтрия ли ${del.name}?`}
          text="Ще изчезне от списъка, от отчетите и няма да може да се чеква повече."
          yes="Да, изтрий"
          no="Отказ"
          danger
          onNo={() => setDel(null)}
          onYes={async () => {
            const w = del;
            setDel(null);
            await call({ action: 'removeWorker', id: w.id }).catch(() => {});
            ok(`${w.name} е изтрит`);
          }}
        />
      )}
    </section>
  );
}

/* ---------------- Почивки ---------------- */
function Stepper({ value, onChange, min = 0, max = 999, step = 1, unit, disabled }) {
  const set = (v) => onChange(Math.min(max, Math.max(min, v)));
  return (
    <div className={`stepper${disabled ? ' dis' : ''}`}>
      <button type="button" disabled={disabled || value <= min} onClick={() => set(value - step)} aria-label="Намали">−</button>
      <span className="st-v">
        <b>{value}</b> {unit}
      </span>
      <button type="button" disabled={disabled || value >= max} onClick={() => set(value + step)} aria-label="Увеличи">+</button>
    </div>
  );
}

function Settings({ data, call, ok }) {
  const s = data.settings;
  const [f, setF] = useState({
    unlimited: s.maxBreaks === null,
    maxBreaks: s.maxBreaks ?? 2,
    cooldownMin: s.cooldownMin,
    breakMaxMin: s.breakMaxMin,
  });
  const [busy, setBusy] = useState(false);
  const dirty =
    (f.unlimited ? null : f.maxBreaks) !== s.maxBreaks || f.cooldownMin !== s.cooldownMin || f.breakMaxMin !== s.breakMaxMin;

  async function save() {
    setBusy(true);
    try {
      await call({
        action: 'settings',
        settings: { maxBreaks: f.unlimited ? null : f.maxBreaks, cooldownMin: f.cooldownMin, breakMaxMin: f.breakMaxMin },
      });
      ok('Запазено');
    } catch {}
    setBusy(false);
  }

  return (
    <section className="card pad settings">
      <h3>Правила за почивките</h3>

      <div className="setting">
        <div className="set-q">Колко почивки на ден може да вземе всеки?</div>
        <div className="set-row">
          <Stepper value={f.maxBreaks} min={0} max={10} unit={f.maxBreaks === 1 ? 'почивка' : 'почивки'} disabled={f.unlimited} onChange={(v) => setF({ ...f, maxBreaks: v })} />
          <label className="check">
            <input type="checkbox" checked={f.unlimited} onChange={(e) => setF({ ...f, unlimited: e.target.checked })} /> Без ограничение
          </label>
        </div>
      </div>

      <div className="setting">
        <div className="set-q">Колко дълга може да е една почивка?</div>
        <Stepper value={f.breakMaxMin} min={0} max={240} step={5} unit="минути" onChange={(v) => setF({ ...f, breakMaxMin: v })} />
        <div className="set-help">
          {f.breakMaxMin === 0
            ? 'Без ограничение.'
            : `Ако някой е в почивка повече от ${f.breakMaxMin} минути, таймерът му става червен.`}
        </div>
      </div>

      <div className="setting">
        <div className="set-q">Колко време да мине между две почивки?</div>
        <Stepper value={f.cooldownMin} min={0} max={480} step={15} unit="минути" onChange={(v) => setF({ ...f, cooldownMin: v })} />
        <div className="set-help">
          {f.cooldownMin === 0
            ? 'Може да излезе в нова почивка веднага.'
            : `След като се върне от почивка, следващата може след ${hm(f.cooldownMin * 60)}.`}
        </div>
      </div>

      <button className="btn btn-green btn-lg" disabled={busy || !dirty} onClick={save}>
        {busy ? '…' : dirty ? 'Запази промените' : 'Всичко е запазено'}
      </button>
    </section>
  );
}
