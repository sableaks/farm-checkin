'use client';
import { useCallback, useMemo, useState } from 'react';
import Link from 'next/link';
import { useFarm, useStored, buzz } from '@/lib/client';
import { Avatar, Header, HelpButton, Splash } from '@/components/ui';
import MePanel from '@/components/MePanel';
import WorkerRow from '@/components/WorkerRow';
import Tour, { useTour } from '@/components/Tour';

export default function Home() {
  const { data, online, apply } = useFarm();
  const [meId, setMeId] = useStored('farm-me', null);
  const [open, setOpen] = useState(null);
  const [picking, setPicking] = useState(false);
  const toggle = useCallback((id) => setOpen((o) => (o === id ? null : id)), []);
  const tour = useTour('farm-tour-home-v1', !!data);

  const me = data?.workers.find((w) => w.id === meId);
  const showMe = me && !picking;

  const steps = useMemo(
    () => [
      {
        title: 'Добре дошъл!',
        text: 'Тук отбелязваш кога си на работа. Ще ти покажа как става – отнема половин минута.',
      },
      showMe
        ? {
            target: '[data-tour="me"] .me-hello',
            title: 'Това си ти',
            text: 'Телефонът помни името ти и няма да те пита пак. Ако не си ти, най-долу има „Смени името“.',
          }
        : {
            target: '[data-tour="pick"]',
            title: 'Първо: натисни името си',
            text: 'Намери името си в списъка и го натисни. Телефонът ще го запомни.',
          },
      {
        target: showMe ? '[data-tour="actions"]' : null,
        title: 'Когато пристигнеш',
        text: 'Натисни големия зелен бутон „Започни работа“. Часовникът започва да брои сам.',
      },
      {
        target: showMe ? '[data-tour="actions"]' : null,
        title: 'Почивка',
        text: 'Като излизаш в почивка, натисни жълтия бутон „Почивка“. Като се върнеш – „Обратно на работа“. Почивката не се брои като работа.',
      },
      {
        target: showMe ? '[data-tour="actions"]' : null,
        title: 'Когато си тръгваш',
        text: 'Натисни червения бутон „Край на работата“ и потвърди с „Да, приключвам“.',
      },
      {
        target: '[data-tour="team"]',
        title: 'Кой е на работа',
        text: 'Тук виждаш всички колеги и кой работи в момента. Натисни някое име, за да видиш календара с часовете му.',
      },
      {
        target: '[data-tour="help"]',
        title: 'Готово!',
        text: 'Ако забравиш нещо, натисни „Помощ“ горе вдясно и ще ти покажа пак.',
      },
    ],
    [showMe]
  );

  if (!data) return <Splash />;

  const { workers, status, logs, settings } = data;
  const counts = { working: 0, break: 0, off: 0 };
  workers.forEach((w) => (counts[status[w.id]?.state || 'off'] += 1));

  return (
    <main className="wrap">
      <Header online={online} right={<HelpButton onClick={tour.start} />} />

      {showMe ? (
        <MePanel
          key={me.id}
          worker={me}
          status={status[me.id]}
          log={logs[me.id]}
          settings={settings}
          apply={apply}
          onChange={() => setPicking(true)}
        />
      ) : (
        <section className="card pick fade-in" data-tour="pick">
          <h2 className="pick-t">Кой си ти?</h2>
          <p className="pick-p">Натисни името си:</p>
          {workers.length === 0 ? (
            <div className="empty">Още няма добавени хора. Шефът трябва да ги добави от „Управление“.</div>
          ) : (
            <div className="pick-grid">
              {workers.map((w) => (
                <button
                  key={w.id}
                  className={`pick-btn${w.id === meId ? ' sel' : ''}`}
                  onClick={() => {
                    buzz();
                    setMeId(w.id);
                    setPicking(false);
                  }}
                >
                  <Avatar id={w.id} name={w.name} size={44} />
                  <span>{w.name}</span>
                </button>
              ))}
            </div>
          )}
          {me && picking && (
            <button className="btn btn-lg btn-ghost mt" onClick={() => setPicking(false)}>Назад</button>
          )}
        </section>
      )}

      <section className="team" data-tour="team">
        <div className="team-h">
          <h2>Кой е на работа</h2>
          <div className="counts">
            <span className="c c-working">{counts.working} работят</span>
            {counts.break > 0 && <span className="c c-break">{counts.break} в почивка</span>}
          </div>
        </div>
        <p className="team-p">Натисни име, за да видиш календара.</p>
        <div className="rows">
          {workers.map((w, i) => (
            <div key={w.id} className="stagger" style={{ '--i': i }}>
              <WorkerRow
                worker={w}
                status={status[w.id]}
                log={logs[w.id]}
                settings={settings}
                isMe={w.id === meId}
                open={open === w.id}
                onToggle={toggle}
              />
            </div>
          ))}
        </div>
      </section>

      <footer className="foot">
        <Link href="/admin">Управление (за шефа)</Link>
        {!data.hasDb && <div className="warn">⚠ Няма свързана база данни – данните не се пазят.</div>}
      </footer>

      {tour.open && <Tour steps={steps} onClose={tour.close} />}
    </main>
  );
}
