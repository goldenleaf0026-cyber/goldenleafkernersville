'use client';

import {
  createContext,
  useContext,
  useEffect,
  useId,
  useState,
  type ReactNode,
} from 'react';
import { Pause, Play, Rocket } from 'lucide-react';
import { Sky } from './new-year-sky';

// One switch for both storefront and product pages.
const NEW_YEAR_ENABLED = true;
// Kernersville observes Eastern Standard Time (UTC-5) at midnight on Jan 1.
const midnight = Date.parse('2027-01-01T00:00:00-05:00');
const localClock = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York',
  hourCycle: 'h23',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});
const Theme = createContext({ paused: true, after: false });
type Part =
  | 'header'
  | 'hero'
  | 'year'
  | 'clock'
  | 'balloons'
  | 'ribbon'
  | 'skyline'
  | 'footer';

export function Celebration({ children }: { children: ReactNode }) {
  if (!NEW_YEAR_ENABLED) return <>{children}</>;
  return <ActiveTheme>{children}</ActiveTheme>;
}

function ActiveTheme({ children }: { children: ReactNode }) {
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(true);
  const [after, setAfter] = useState(false);
  const [celebrating, setCelebrating] = useState(false);
  const [launch, setLaunch] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const stop = paused || reduced;
  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    const updateMotion = () => setReduced(media.matches);
    const scroll = () => setScrolled(window.scrollY > 280);
    let timer: number;
    // Re-read the absolute time after sleep or background throttling.
    function check() {
      clearTimeout(timer);
      const delta = Date.now() - midnight;
      setAfter(delta >= 0);
      setCelebrating(delta >= 0 && delta < 12000);
      if (delta < 12000)
        timer = window.setTimeout(
          check,
          Math.min(60000, delta < 0 ? -delta : 12000 - delta),
        );
    }
    updateMotion();
    scroll();
    check();
    media.addEventListener('change', updateMotion);
    window.addEventListener('scroll', scroll, { passive: true });
    document.addEventListener('visibilitychange', check);
    window.addEventListener('pageshow', check);
    return () => {
      clearTimeout(timer);
      media.removeEventListener('change', updateMotion);
      window.removeEventListener('scroll', scroll);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('pageshow', check);
    };
  }, []);
  function back() {
    if (!stop) setLaunch(true);
    window.scrollTo({ top: 0, behavior: stop ? 'instant' : 'smooth' });
    document
      .querySelector<HTMLElement>('.market-brand,.detail-brand-link')
      ?.focus({ preventScroll: true });
  }
  return (
    <Theme.Provider value={{ paused: stop, after }}>
      <div
        className="gl-new-year"
        data-stopped={stop}
        data-midnight={celebrating && !stop}
      >
        {children}
        <Sky mode="dust" paused={stop} celebrating={celebrating && !stop} />
        {!reduced && (
          <button
            type="button"
            className="ny-pause"
            onClick={() => setPaused((v) => !v)}
            aria-label={
              paused
                ? 'Resume New Year animations'
                : 'Pause New Year animations'
            }
          >
            {paused ? <Play size={15} /> : <Pause size={15} />}
          </button>
        )}
        {(scrolled || launch) && (
          <button
            type="button"
            className={'nyrocket' + (launch ? ' launched' : '')}
            onAnimationEnd={() => setLaunch(false)}
            aria-label="Back to top"
            onClick={back}
          >
            <Rocket size={22} style={{ transform: 'rotate(-45deg)' }} />
          </button>
        )}
      </div>
    </Theme.Provider>
  );
}

function useNow() {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    let timer: number;
    function tick() {
      clearTimeout(timer);
      const current = Date.now();
      setNow(current);
      if (!document.hidden)
        timer = window.setTimeout(tick, 1000 - (current % 1000));
    }
    tick();
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);
  return now;
}

function Countdown() {
  const now = useNow();
  const seconds = Math.max(0, Math.ceil((midnight - (now ?? midnight)) / 1000));
  const values = [
    Math.floor(seconds / 86400),
    Math.floor(seconds / 3600) % 24,
    Math.floor(seconds / 60) % 60,
    seconds % 60,
  ];
  return (
    <div
      className="nytimer"
      role="timer"
      aria-label="Countdown to January 1, 2027 in Kernersville, North Carolina"
      title="Midnight in Kernersville, NC · Eastern Time"
    >
      {['Days', 'Hours', 'Mins', 'Secs'].map((label, i) => (
        <div key={label}>
          {now === null ? '– –' : String(values[i]).padStart(2, '0')}
          <small>{label}</small>
        </div>
      ))}
    </div>
  );
}

function Dial() {
  const now = useNow();
  const id = useId();
  const gold = 'url(#' + id + ')';
  const [hour, minute, second] =
    now === null ? [0, 0, 0] : localClock.format(now).split(':').map(Number);
  return (
    <svg className="dial" viewBox="-100 -100 200 200" aria-hidden="true">
      <defs>
        <linearGradient id={id} x2="1" y2="1">
          <stop stopColor="#966023" />
          <stop offset=".3" stopColor="#ffecb2" />
          <stop offset=".55" stopColor="#cf9234" />
          <stop offset=".84" stopColor="#fff0b2" />
          <stop offset="1" stopColor="#a46824" />
        </linearGradient>
      </defs>
      <circle r="95" fill="#13110d" stroke={gold} strokeWidth="5" />
      <g fill="none" stroke={gold}>
        <circle r="89" />
        <circle r="53" opacity=".6" />
        <circle r="49" opacity=".3" />
      </g>
      {Array.from({ length: 60 }, (_, i) => (
        <path
          key={i}
          d={'M0 -86v' + (i % 5 ? 4 : 9)}
          transform={'rotate(' + i * 6 + ')'}
          stroke="#efd092"
          strokeWidth={i % 5 ? 0.8 : 2}
        />
      ))}
      {'XII I II III IV V VI VII VIII IX X XI'.split(' ').map((n, i) => (
        <text
          key={n}
          x={(66 * Math.sin((i * Math.PI) / 6)).toFixed(2)}
          y={(5 - 66 * Math.cos((i * Math.PI) / 6)).toFixed(2)}
          textAnchor="middle"
          fontFamily="serif"
          fontSize="14"
          fill="#ffe4a4"
        >
          {n}
        </text>
      ))}
      <path
        fill={gold}
        d="M0 9L-4 -32 0-50 4-32Z"
        transform={'rotate(' + (hour * 30 + minute / 2) + ')'}
      />
      <path
        fill={gold}
        d="M0 9L-3-48 0-72 3-48Z"
        transform={'rotate(' + (minute * 6 + second / 10) + ')'}
      />
      <path
        stroke="#ffe2a2"
        d="M0 11V-74"
        transform={'rotate(' + second * 6 + ')'}
      />
      <circle r="5" fill="#fff0bf" />
      <text x="0" y="32" fontSize="14" fill="#fac979" textAnchor="middle">
        ✦
      </text>
    </svg>
  );
}

function Ribbons() {
  const id = useId();
  return (
    <div className="ribbon" aria-hidden="true">
      <svg viewBox="0 0 1000 120" preserveAspectRatio="none">
        <defs>
          <linearGradient id={id}>
            <stop stopColor="#814020" />
            <stop offset=".24" stopColor="#fff0b0" />
            <stop offset=".43" stopColor="#a76623" />
            <stop offset=".55" stopColor="#fff1b0" />
            <stop offset=".68" stopColor="#cc862d" />
            <stop offset=".85" stopColor="#fff0af" />
            <stop offset="1" stopColor="#744423" />
          </linearGradient>
        </defs>
        {Array.from({ length: 9 }, (_, i) => (
          <path
            key={i}
            d={`M-5 ${40 + i * 6}Q160 ${130 - i * 9} 365 ${63 + i * 2}T705 ${55 + i * 4}T1010 ${33 - i * 2}`}
            stroke={'url(#' + id + ')'}
            fill="none"
            opacity={i === 2 ? 1 : 0.44}
            strokeWidth={i === 2 ? 3 : 1}
          />
        ))}
        {[240, 520, 814].map((x, i) => (
          <g key={x} transform={`translate(${x},${40 + i * 14})`}>
            <g className="ny-star" style={{ animationDelay: -i * 1.6 + 's' }}>
              <path d="M-164 21L0-2 0 1Z" fill={'url(#' + id + ')'} />
              <path d="M0-19L4-3 25 0 4 3 0 19-4 3-25 0-4-3Z" fill="#fff4c7" />
            </g>
          </g>
        ))}
      </svg>
    </div>
  );
}

export function NewYear({ part }: { part: Part }) {
  const { paused, after } = useContext(Theme);
  if (!NEW_YEAR_ENABLED) return null;
  switch (part) {
    case 'header':
      return <Sky mode="header" paused={paused} />;
    case 'hero':
      return (
        <section
          aria-label="New Year in Kernersville"
          className={'ny' + (after ? ' after' : '')}
        >
          <Sky mode={after ? 'city' : 'party'} paused={paused} />
          {!after && <Dial />}
          <div className="nycopy">
            <div className={after ? 'nytitle' : 'nylab'}>
              {after ? 'Happy New Year' : 'Countdown to'}
            </div>
            <div className="nyyear">2027</div>
            {!after && <Countdown />}
          </div>
        </section>
      );
    case 'year':
      return (
        <div aria-hidden="true" className="foil">
          <Sky mode="party" paused={paused} />
          <b>2027</b>
        </div>
      );
    case 'clock':
      return (
        <div className="clockzone">
          <Sky mode="clock" paused={paused} />
          <Dial />
          <div>
            <div className="nylab">2027</div>
            <div className="nytitle">
              {after ? 'Happy New Year' : 'Countdown to midnight'}
            </div>
            <small>Kernersville · Eastern Time</small>
          </div>
        </div>
      );
    case 'balloons':
      return (
        <div className="balltrim" aria-hidden="true">
          <Sky mode="balloons" paused={paused} />
          <div className="nylab">2 0 2 7</div>
        </div>
      );
    case 'ribbon':
      return <Ribbons />;
    case 'skyline':
      return (
        <div className="skyline">
          <Sky mode="city" paused={paused} />
          <div className="nytitle">Kernersville, NC</div>
        </div>
      );
    case 'footer':
      return (
        <div className="party">
          <Sky mode="city" paused={paused} />
          <div>
            <div className="nytitle">Happy New Year</div>
            <div className="nyyear">2027</div>
            <small>From all of us at Golden Leaf</small>
          </div>
        </div>
      );
  }
}

// The store's copyright year also changes at local midnight, even for overseas visitors.
const storeYear = new Intl.DateTimeFormat('en-US', {
  year: 'numeric',
  timeZone: 'America/New_York',
});

export function StoreYear() {
  const now = useNow();
  return now === null ? null : storeYear.format(now);
}
