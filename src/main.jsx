import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';

/* ------------------------------------------------------------------
   Invitation details (as printed on the card)
   ------------------------------------------------------------------ */

const receptionOnly = window.location.pathname.replace(/\/+$/, '') === '/r'
  || new URLSearchParams(window.location.search).get('reception_only') === 'true';

const pvgMap = 'https://www.google.com/maps/search/?api=1&query=PVG+Hall+Podanur+Road+Coimbatore';
const mccMap = 'https://www.google.com/maps/search/?api=1&query=MCC+Marriage+Hall+Vettuvankeni+Chennai';

// `id` values match the RSVP Sheet columns used by netlify/functions/submit-rsvp.js
const EVENTS = [
  {
    id: 'mehandi', title: 'Mehendi on the', name: 'Mehendi',
    day: 'Saturday', date: '2', month: 'January 2027', time: 'At 7:00 pm',
    venue: 'PVG Hall, Podanur Road, Coimbatore', map: pvgMap,
    start: '2027-01-02T19:00:00+05:30', end: '2027-01-02T22:00:00+05:30'
  },
  {
    id: 'wedding', title: 'Nikah on the', name: 'Nikah',
    day: 'Sunday', date: '3', month: 'January 2027', time: 'At 11:00 am',
    venue: 'PVG Hall, Podanur Road, Coimbatore', map: pvgMap,
    start: '2027-01-03T11:00:00+05:30', end: '2027-01-03T13:30:00+05:30'
  },
  {
    id: 'reception', title: 'Wedding reception banquet', name: 'Reception',
    day: 'Wednesday', date: '6', month: 'January 2027', time: 'At 5:00 pm',
    venue: 'MCC Marriage Hall, Vettuvankeni, Chennai', map: mccMap,
    start: '2027-01-06T17:00:00+05:30', end: '2027-01-06T21:00:00+05:30'
  }
];
const invitedEvents = receptionOnly ? EVENTS.filter(event => event.id === 'reception') : EVENTS;
const countdownEvent = EVENTS.find(event => event.id === (receptionOnly ? 'reception' : 'wedding'));
const lastEvent = EVENTS[EVENTS.length - 1];

const ATTENDANCE = ['Delighted to attend', 'Sorry to miss it', 'Still making plans'];
const RSVP_BY = receptionOnly ? '1 January 2027' : '29 December 2026';
const MAX_PARTY = 20;

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/* ------------------------------------------------------------------
   Small helpers
   ------------------------------------------------------------------ */

const toUtcStamp = (iso) => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const icsEscape = (text) => text.replace(/([,;\\])/g, '\\$1');
const CAL_NOTE = 'Insha Allah. With fondest affection from Dr. Sibi Mishal & Sano Sophia.';

function addToCalendar(event) {
  const title = event.name + ' · Sona & Naufal';
  const apple = /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent);
  if (!apple) {
    const url = 'https://calendar.google.com/calendar/render?action=TEMPLATE'
      + '&text=' + encodeURIComponent(title)
      + '&dates=' + toUtcStamp(event.start) + '/' + toUtcStamp(event.end)
      + '&details=' + encodeURIComponent(CAL_NOTE)
      + '&location=' + encodeURIComponent(event.venue)
      + '&ctz=Asia/Kolkata';
    window.open(url, '_blank', 'noopener');
    return;
  }
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Sona & Naufal//E-Invite//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    'UID:' + event.id + '-sona-naufal-2027@invite',
    'DTSTAMP:' + toUtcStamp(new Date().toISOString()),
    'DTSTART:' + toUtcStamp(event.start),
    'DTEND:' + toUtcStamp(event.end),
    'SUMMARY:' + icsEscape(title),
    'LOCATION:' + icsEscape(event.venue),
    'DESCRIPTION:' + icsEscape(CAL_NOTE),
    'BEGIN:VALARM', 'TRIGGER:-PT3H', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsEscape(title), 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR'
  ].join('\r\n');
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = event.id + '-sona-naufal.ics';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

const Icon = ({ children }) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>;
const PinIcon = () => <Icon><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></Icon>;
const CalendarIcon = () => <Icon><rect x="3.5" y="5" width="17" height="15.5" rx="2" /><path d="M3.5 9.5h17M8 3v4M16 3v4" /></Icon>;
const ShareIcon = () => <Icon><path d="M12 15V3M7.5 7.5 12 3l4.5 4.5" /><path d="M5 12v7.5A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5V12" /></Icon>;
const LetterIcon = () => <Icon><rect x="3" y="5.5" width="18" height="13" rx="1.5" /><path d="m3.5 6.5 8.5 6.5 8.5-6.5" /></Icon>;

const FloraLeft = () => <div className="flora-l" aria-hidden="true" />;
const FloraRight = () => <div className="flora-r" aria-hidden="true" />;

// Faint, single-tone florals behind the content sections.
const Watermark = ({ kind, place }) => <div className={'watermark watermark-' + kind + ' wm-' + place} aria-hidden="true" />;

function WithRule({ children = 'with' }) {
  return <span className="with">{children}</span>;
}

/* ------------------------------------------------------------------
   Envelope intro: tap the monogram seal to open
   ------------------------------------------------------------------ */

function Envelope({ onRevealed, onDone }) {
  const [opening, setOpening] = useState(false);
  const [gone, setGone] = useState(false);
  const [sceneStyle, setSceneStyle] = useState(undefined);
  const sceneRef = useRef(null);
  const cardRef = useRef(null);
  const sealRef = useRef(null);
  const timers = useRef([]);

  useEffect(() => {
    sealRef.current?.focus({ preventScroll: true });
    return () => timers.current.forEach(clearTimeout);
  }, []);

  const later = (fn, ms) => timers.current.push(setTimeout(fn, ms));

  const zoomIntoCard = () => {
    const card = cardRef.current.getBoundingClientRect();
    const scene = sceneRef.current.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const scale = Math.max(vw / card.width, vh / card.height) * 1.04;
    const cx = card.left + card.width / 2;
    const cy = card.top + card.height / 2;
    setSceneStyle({
      transformOrigin: (cx - scene.left) + 'px ' + (cy - scene.top) + 'px',
      transform: 'translate(' + (vw / 2 - cx) + 'px,' + (vh / 2 - cy) + 'px) scale(' + scale + ')'
    });
    setGone(true);
    later(onRevealed, 450);
    later(onDone, 1400);
  };

  const open = () => {
    if (opening || gone) return;
    if (reducedMotion()) {
      setGone(true);
      onRevealed();
      later(onDone, 1400);
      return;
    }
    setOpening(true);
    later(zoomIntoCard, 2150);
  };

  return <div className={'intro-stage' + (opening ? ' opening' : '') + (gone ? ' gone' : '')} role="dialog" aria-label="Wedding invitation envelope">
    <FloraLeft />
    <FloraRight />

    <div className="intro-top">
      <p className="script">You are invited</p>
      <p className="caps">{receptionOnly ? 'to the wedding reception of Sona & Naufal' : 'to the wedding of Sona & Naufal'}</p>
    </div>

    <div className="scene" ref={sceneRef} style={sceneStyle}>
      <div className="env">
        <div className="env-shadow" />
        <div className="env-back" />

        <div className="env-card" ref={cardRef} aria-hidden="true">
          <FloraLeft />
          <FloraRight />
          <div className="mini">
            <span className="name script">Sona</span>
            <WithRule />
            <span className="name script">Naufal</span>
            <p className="caps">January 2027</p>
          </div>
        </div>

        <svg className="env-front" viewBox="0 0 500 700" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id="g-side" x1="0" x2="1"><stop offset="0" stopColor="#a3ad77" /><stop offset="1" stopColor="#b2ba88" /></linearGradient>
            <linearGradient id="g-side-r" x1="1" x2="0"><stop offset="0" stopColor="#9ea872" /><stop offset="1" stopColor="#afb784" /></linearGradient>
            <linearGradient id="g-bottom" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#aab37f" /><stop offset="1" stopColor="#bcc394" /></linearGradient>
            <filter id="grain" x="0" y="0" width="100%" height="100%">
              <feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="3" seed="4" result="n" />
              <feColorMatrix in="n" values="0 0 0 0 .3  0 0 0 0 .32  0 0 0 0 .15  0 0 0 .13 0" />
              <feComposite in2="SourceGraphic" operator="in" />
            </filter>
          </defs>
          <path d="M0 0 L262 384 L0 700 Z" fill="url(#g-side)" />
          <path d="M500 0 L238 384 L500 700 Z" fill="url(#g-side-r)" />
          <path d="M0 700 Q14 520 250 352 Q486 520 500 700 Z" fill="url(#g-bottom)" />
          <path d="M0 700 Q14 520 250 352 Q486 520 500 700" fill="none" stroke="rgba(70,70,20,.18)" strokeWidth="5" />
          <path d="M2 698 Q16 522 250 355 Q484 522 498 698" fill="none" stroke="#c8ad6e" strokeWidth="1.4" />
          <path d="M0 0 L262 384 L0 700 Z M500 0 L238 384 L500 700 Z M0 700 Q14 520 250 352 Q486 520 500 700 Z" fill="#fff" filter="url(#grain)" />
        </svg>

        <div className="env-flap">
          <svg className="flap-out" viewBox="0 0 500 392" preserveAspectRatio="none" aria-hidden="true">
            <defs>
              <linearGradient id="g-flap" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#a6af7a" /><stop offset="1" stopColor="#b9c08f" /></linearGradient>
            </defs>
            <path d="M0 0 H500 L268 380 Q250 398 232 380 Z" fill="url(#g-flap)" />
            <path d="M3 2 L233 378 Q250 395 267 378 L497 2" fill="none" stroke="#c8ad6e" strokeWidth="1.4" />
            <path d="M0 0 H500 L268 380 Q250 398 232 380 Z" fill="#fff" filter="url(#grain)" />
          </svg>
          <svg className="flap-in" viewBox="0 0 500 392" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 0 H500 L268 380 Q250 398 232 380 Z" fill="#efe1c3" />
            <path d="M22 12 H478 L262 362 Q250 374 238 362 Z" fill="none" stroke="#b39a62" strokeWidth="1.4" />
            <path d="M34 20 H466 L259 350 Q250 360 241 350 Z" fill="none" stroke="#b39a62" strokeOpacity=".5" strokeWidth="1" />
          </svg>
        </div>

        <button className="seal" ref={sealRef} type="button" onClick={open} aria-label="Open the invitation">
          <span className="pulse" aria-hidden="true" />
        </button>
      </div>
    </div>

    <p className="intro-hint caps">Tap the seal to open</p>
  </div>;
}

/* ------------------------------------------------------------------
   Invitation sections
   ------------------------------------------------------------------ */

function Hero() {
  return <header className="hero" id="home">
    <FloraLeft />
    <FloraRight />

    <p className="bismillah caps reveal">In the name of Allah, the Most Beneficent and the Most Merciful</p>

    <div className="hero-names">
      <p className="kicker reveal d1">{receptionOnly ? 'The wedding reception of' : 'The wedding of'}</p>
      <h1 className="script">
        <span className="name script reveal d1">Sona</span>
        <span className="reveal d2"><WithRule /></span>
        <span className="name script reveal d3">Naufal</span>
      </h1>
      <div className="hero-dates reveal d4">
        <p className="caps">{receptionOnly ? '6 January 2027' : <>2 · 3 · 6 &nbsp;January 2027</>}</p>
        <p className="place">{receptionOnly ? 'Chennai' : 'Coimbatore & Chennai'}</p>
      </div>
    </div>

    <a className="scroll-cue caps reveal d4" href="#invite" aria-label="Continue to the invitation">
      Open invitation
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
    </a>
  </header>;
}

function Invitation() {
  return <section className="invite" id="invite">
    <Watermark kind="bird" place="invite" />
    <h2 className="script parents reveal">Dr Raja Mohammed &amp;<br />Mrs Rajula Raja</h2>
    <p className="lede reveal">
      Cordially invite and seek the honour of your gracious presence along with your family and friends on the occasion of the {receptionOnly ? 'wedding reception' : 'wedding'} of our beloved daughter
    </p>
    <div className="couple reveal">
      <span className="name script">Sona</span>
      <WithRule />
      <span className="name script">Naufal</span>
    </div>
    <p className="son-of reveal">Son of Mr Shahul HSM &amp; Mrs&nbsp;Saleeka&nbsp;Shahul</p>
  </section>;
}

function EventItem({ event }) {
  return <article className="event reveal">
    <h3>{event.title}</h3>
    <div className="when">
      <span className="day caps">{event.day}</span>
      <span className="num">{event.date}</span>
      <span className="month caps">{event.month}</span>
    </div>
    <p className="time">{event.time}</p>
    <p className="venue">{event.venue}</p>
    <div className="actions">
      <a className="btn" target="_blank" rel="noopener noreferrer" href={event.map}><PinIcon />Directions</a>
      <button className="btn" type="button" onClick={() => addToCalendar(event)}><CalendarIcon />Save the date</button>
    </div>
  </article>;
}

function Events() {
  return <section className="events" id="events" aria-label="Wedding events">
    <Watermark kind="sprig" place="events-l" />
    <Watermark kind="bird" place="events-r" />
    <hr className="rule event-sep reveal" />
    <p className="script insha reveal">Insha Allah</p>
    {invitedEvents.map((event, index) => <React.Fragment key={event.id}>
      {index > 0 && <hr className="rule event-sep reveal" />}
      <EventItem event={event} />
    </React.Fragment>)}
    <hr className="rule event-sep reveal" />
  </section>;
}

function Countdown() {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const target = new Date(countdownEvent.start).getTime();
  const diff = target - now;
  if (diff <= 0) {
    return <section className="countdown reveal" id="countdown">
      <p className="script">{now < new Date(lastEvent.end).getTime() ? 'The celebrations have begun' : 'Alhamdulillah'}</p>
    </section>;
  }
  const seconds = Math.floor(diff / 1000);
  const pad = (n) => String(n).padStart(2, '0');
  const units = [
    ['Days', Math.floor(seconds / 86400)],
    ['Hours', pad(Math.floor(seconds % 86400 / 3600))],
    ['Minutes', pad(Math.floor(seconds % 3600 / 60))],
    ['Seconds', pad(seconds % 60)]
  ];
  return <section className="countdown reveal" id="countdown">
    <p className="script">Counting the days to the {countdownEvent.name}</p>
    <div className="ticks">
      {units.map(([label, value]) => <div className="tick" key={label}><b>{value}</b><span>{label}</span></div>)}
    </div>
  </section>;
}

/* ------------------------------------------------------------------
   RSVP (same payload and endpoint as v2: /api/submit-rsvp)
   ------------------------------------------------------------------ */

const blankForm = {
  fullName: '', mobile: '', guestCount: 1, vegCount: 1, nonVegCount: 0, dietaryDetails: '',
  events: { mehandi: '', wedding: '', reception: '' }
};

function Stepper({ id, value, min, max, onChange, label }) {
  return <div className="stepper">
    <button type="button" onClick={() => onChange(value - 1)} disabled={value <= min} aria-label={'Fewer ' + label} aria-controls={id}>−</button>
    <output id={id} aria-live="polite" aria-label={label}>{value}</output>
    <button type="button" onClick={() => onChange(value + 1)} disabled={value >= max} aria-label={'More ' + label} aria-controls={id}>+</button>
  </div>;
}

function RSVP() {
  const [form, setForm] = useState(blankForm);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);
  const [wasUpdated, setWasUpdated] = useState(false);
  const sectionRef = useRef(null);

  const update = (key, value) => setForm(current => ({ ...current, [key]: value }));
  const updateEvent = (key, value) => setForm(current => ({ ...current, events: { ...current.events, [key]: value } }));

  // Meal counts are linked so they always add up to the party size.
  const setParty = (count) => setForm(current => {
    const guestCount = Math.min(MAX_PARTY, Math.max(1, count));
    const nonVegCount = Math.min(current.nonVegCount, guestCount);
    return { ...current, guestCount, nonVegCount, vegCount: guestCount - nonVegCount };
  });
  const setVeg = (count) => setForm(current => {
    const vegCount = Math.min(current.guestCount, Math.max(0, count));
    return { ...current, vegCount, nonVegCount: current.guestCount - vegCount };
  });
  const setNonVeg = (count) => setForm(current => {
    const nonVegCount = Math.min(current.guestCount, Math.max(0, count));
    return { ...current, nonVegCount, vegCount: current.guestCount - nonVegCount };
  });

  const submit = async (event) => {
    event.preventDefault();
    if (!invitedEvents.every(item => form.events[item.id])) {
      setMessage(receptionOnly ? 'Please let us know if you can join us for the reception.' : 'Please choose an option for each celebration.');
      document.getElementById('rsvp-events')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    setSending(true);
    setMessage('');
    try {
      const response = await fetch('/api/submit-rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: form.fullName.trim(),
          mobile: form.mobile.trim(),
          guestCount: form.guestCount,
          vegCount: form.vegCount,
          nonVegCount: form.nonVegCount,
          dietaryDetails: form.dietaryDetails.trim(),
          receptionOnly,
          events: Object.fromEntries(invitedEvents.map(item => [item.id, form.events[item.id]]))
        })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Your RSVP could not be sent. Please try again.');
      setWasUpdated(Boolean(result.updated));
      setSent(true);
      sectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (error) {
      setMessage(error.message || 'Your RSVP could not be sent. Please try again.');
    } finally {
      setSending(false);
    }
  };

  const reset = () => { setSent(false); setWasUpdated(false); setForm(blankForm); setMessage(''); };
  const firstName = form.fullName.trim().split(/\s+/)[0];

  return <section className="rsvp" id="rsvp" ref={sectionRef} aria-labelledby="rsvp-title">
    <Watermark kind="bird" place="rsvp-l" />
    <Watermark kind="sprig" place="rsvp-r" />
    <hr className="rule reveal" style={{ width: '70%', marginBottom: 26 }} />
    <p className="caps rsvp-kicker reveal">A place at our celebration</p>
    <h2 className="script rsvp-title reveal" id="rsvp-title">Kindly respond</h2>
    <p className="rsvp-intro reveal">
      {receptionOnly
        ? 'We would be delighted to know if you can join us for the reception.'
        : 'We would be delighted to know which celebrations you can share with us.'}
    </p>
    <p className="rsvp-deadline caps reveal">Please reply by {RSVP_BY}</p>

    {sent ? <div className="rsvp-success" role="status">
      <p className="script">Thank you{firstName ? ', ' + firstName : ''}</p>
      <p>{wasUpdated ? 'Your reply has been updated.' : 'Your reply has been received.'} We look forward to celebrating with you, Insha Allah.</p>
      <button type="button" className="btn" onClick={reset}>Send another reply</button>
    </div> :

    <form className="rsvp-form reveal" onSubmit={submit} noValidate={false}>
      <label className="field">
        <span className="field-label">Full name</span>
        <input name="fullName" autoComplete="name" required value={form.fullName} onChange={e => update('fullName', e.target.value)} />
      </label>
      <label className="field">
        <span className="field-label">Mobile number</span>
        <input name="mobile" type="tel" inputMode="tel" autoComplete="tel" required placeholder="+91" value={form.mobile} onChange={e => update('mobile', e.target.value)} />
      </label>

      <fieldset className="group">
        <legend className="group-title"><span>Your party</span></legend>
        <div className="stepper-row">
          <span className="stepper-label">Guests <small>including you</small></span>
          <Stepper id="party-size" label="guests" value={form.guestCount} min={1} max={MAX_PARTY} onChange={setParty} />
        </div>
        <div className="stepper-row">
          <span className="stepper-label">Vegetarian</span>
          <Stepper id="veg-count" label="vegetarian meals" value={form.vegCount} min={0} max={form.guestCount} onChange={setVeg} />
        </div>
        <div className="stepper-row">
          <span className="stepper-label">Non-vegetarian</span>
          <Stepper id="nonveg-count" label="non-vegetarian meals" value={form.nonVegCount} min={0} max={form.guestCount} onChange={setNonVeg} />
        </div>
        <p className="group-note">Meals always add up to your party of {form.guestCount}.</p>
        <label className="field field-area">
          <span className="field-label">Dietary specifics <small>(optional)</small></span>
          <textarea name="dietaryDetails" rows={3} maxLength={500} placeholder="Allergies, ingredients to avoid, or other meal requests" value={form.dietaryDetails} onChange={e => update('dietaryDetails', e.target.value)} />
        </label>
      </fieldset>

      <div className="group" id="rsvp-events">
        <p className="group-title"><span>{receptionOnly ? 'Will you join us?' : 'Which celebrations will you join?'}</span></p>
        {invitedEvents.map(item => <fieldset className="attend" key={item.id}>
          <legend><span className="script">{item.name}</span><span className="caps">{item.day} · {item.date} {item.month}</span></legend>
          <div className="attend-options">
            {ATTENDANCE.map(option => <label key={option}>
              <input type="radio" name={item.id} value={option} checked={form.events[item.id] === option} onChange={() => updateEvent(item.id, option)} />
              <span>{option}</span>
            </label>)}
          </div>
        </fieldset>)}
      </div>

      {message && <p className="form-error" role="alert">{message}</p>}
      <button className="send" type="submit" disabled={sending}><LetterIcon />{sending ? 'Sending…' : 'Send RSVP'}</button>
      <p className="rsvp-note">Plans changed? Send another reply with the same mobile number and we will update your RSVP.</p>
    </form>}
  </section>;
}

const WISHES = [
  ['May love entwine two souls in a bond profound,', 'With grace and devotion as their lives are crowned.'],
  ['May joy, prosperity and serenity eternally reside,', 'And choicest wishes forever abide.']
];

function Wishes() {
  return <section className="wishes" id="wishes" aria-labelledby="wishes-title">
    <Watermark kind="sprig" place="wishes-l" />
    <Watermark kind="sprig" place="wishes-r" />
    <hr className="rule reveal" style={{ width: '70%', marginBottom: 30 }} />
    <div className="wishes-emblem reveal" aria-hidden="true" />
    <h2 className="script wishes-title reveal" id="wishes-title">Wishes</h2>
    <div className="wishes-poem">
      {WISHES.map((couplet, index) => <React.Fragment key={index}>
        {index > 0 && <span className="wishes-ornament reveal" aria-hidden="true">✦</span>}
        <p className="reveal">{couplet.map(line => <span key={line}>{line}</span>)}</p>
      </React.Fragment>)}
    </div>
  </section>;
}

function Closing({ onShare }) {
  return <footer className="closing">
    <FloraRight />
    <hr className="rule reveal" style={{ width: '70%', marginBottom: 28 }} />
    <p className="script from reveal">With fondest affection from</p>
    <p className="script hosts reveal">Dr. Sibi Mishal &amp;<br />Sano Sophia</p>
    <p className="kin reveal">Together with their<br />Kith and Kin.</p>
    <div className="actions reveal">
      <button className="btn" type="button" onClick={onShare}><ShareIcon />Share invitation</button>
    </div>
  </footer>;
}

/* ------------------------------------------------------------------
   Page
   ------------------------------------------------------------------ */

function Site() {
  // sealed → revealed (page visible, envelope fading) → done (envelope removed)
  const [stage, setStage] = useState('sealed');
  const [toast, setToast] = useState('');
  const [showRsvpPill, setShowRsvpPill] = useState(false);

  useEffect(() => {
    if (receptionOnly) {
      document.title = 'Sona & Naufal · Reception Invitation';
      document.querySelector('meta[name="description"]')?.setAttribute('content', 'Join us for the wedding reception of Sona with Naufal · Wednesday 6 January 2027 · Chennai');
    }
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    window.scrollTo(0, 0);
  }, []);

  // Lock scrolling while the envelope is sealed.
  useEffect(() => {
    document.documentElement.classList.toggle('intro', stage === 'sealed');
    if (stage === 'revealed') window.scrollTo(0, 0);
  }, [stage]);

  // Fade-in on scroll once the envelope is open.
  useEffect(() => {
    if (stage === 'sealed') return undefined;
    const elements = document.querySelectorAll('.card .reveal:not(.in)');
    if (!('IntersectionObserver' in window)) {
      elements.forEach(el => el.classList.add('in'));
      return undefined;
    }
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) { entry.target.classList.add('in'); observer.unobserve(entry.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    elements.forEach(el => observer.observe(el));
    return () => observer.disconnect();
  }, [stage]);

  // Floating RSVP shortcut: visible after the hero, until the RSVP section is reached.
  useEffect(() => {
    if (stage !== 'done') return undefined;
    const hero = document.getElementById('home');
    const rsvp = document.getElementById('rsvp');
    let frame = 0;
    const check = () => {
      frame = 0;
      const pastHero = hero.getBoundingClientRect().bottom < 80;
      const rsvpAhead = rsvp.getBoundingClientRect().top > window.innerHeight - 40;
      setShowRsvpPill(pastHero && rsvpAhead);
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(check); };
    check();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      cancelAnimationFrame(frame);
    };
  }, [stage]);

  const say = (text) => {
    setToast(text);
    clearTimeout(say.timer);
    say.timer = setTimeout(() => setToast(''), 2200);
  };

  const share = () => {
    const data = {
      title: 'Sona with Naufal · Wedding Invitation',
      text: receptionOnly
        ? 'You are cordially invited to the wedding reception of Sona with Naufal · 6 January 2027'
        : 'You are cordially invited to the wedding of Sona with Naufal · 2, 3 & 6 January 2027',
      url: window.location.href
    };
    if (navigator.share) {
      navigator.share(data).catch(() => {});
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href).then(() => say('Link copied'), () => say('Copy the link from the address bar'));
    } else {
      say('Copy the link from the address bar');
    }
  };

  return <>
    {stage !== 'done' && <Envelope onRevealed={() => setStage('revealed')} onDone={() => setStage('done')} />}
    <main className="card" aria-hidden={stage === 'sealed' ? true : undefined}>
      <Hero />
      <Invitation />
      <Events />
      <Countdown />
      <RSVP />
      <Wishes />
      <Closing onShare={share} />
    </main>
    <a className={'rsvp-pill' + (showRsvpPill ? ' show' : '')} href="#rsvp" tabIndex={showRsvpPill ? 0 : -1} aria-hidden={!showRsvpPill}>
      <LetterIcon />RSVP
    </a>
    <div className={'toast' + (toast ? ' show' : '')} role="status">{toast}</div>
  </>;
}

createRoot(document.getElementById('root')).render(<Site />);
