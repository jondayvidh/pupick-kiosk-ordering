'use strict';

/* ==================== GLOBAL / SHARED ==================== */
/* Everything more than one screen depends on lives here: data, state, utilities, the screen renderer,
   the modal system, the idle timer and event delegation. Screens register themselves in the
   `views`, `hooks` and `ACTIONS` maps below; each SCREEN section owns its markup, rendering and actions. */

/* ---------- Configuration & mock data ---------- */
/* Replace DATA with the real PUP Lagoon stalls, menus and add-ons; DATA.items is generated from DATA.cats. */
const DATA = {
  stalls: [
    { id: 1, name: 'Stall 1', cat: 'Meals',    prep: '5–10' },
    { id: 2, name: 'Stall 2', cat: 'Drinks',   prep: '3–5' },
    { id: 3, name: 'Stall 3', cat: 'Snacks',   prep: '5–8' },
    { id: 4, name: 'Stall 4', cat: 'Desserts', prep: '3–6' },
    { id: 5, name: 'Stall 5', cat: 'Meals',    prep: '10–15' },
    { id: 6, name: 'Stall 6', cat: 'Other',    prep: '5–10' }
  ],
  chips: ['All', 'Meals', 'Drinks', 'Snacks', 'Desserts', 'Other'],
  cats: ['Rice Meals', 'Silog Meals', 'Lutong Bahay', 'Merienda & Snacks', 'Drinks', 'Desserts'],
  custom: ['Rice Meals', 'Silog Meals', 'Lutong Bahay'],   // categories that open the item modal (add-ons, notes); other items add in one tap
  label: {
    'Rice Meals': 'Meal', 'Silog Meals': 'Meal', 'Lutong Bahay': 'Food Item',
    'Merienda & Snacks': 'Snack', 'Drinks': 'Drink', 'Desserts': 'Dessert'
  },
  addons: [
    { id: 'egg',  name: 'Extra Egg',  price: 15 },
    { id: 'rice', name: 'Extra Rice', price: 15 },
    { id: 'a1',   name: 'Add-on 1',   price: 20 }
  ]
};

DATA.items = DATA.cats.flatMap((cat, ci) => [1, 2].map(n => ({
  id: `${ci}-${n}`,
  cat,
  name: `${DATA.label[cat]} ${n + (ci % 2 ? 2 : 0)}`,
  desc: 'Short placeholder description.',
  price: 40 + ci * 15 + n * 20,
  custom: DATA.custom.includes(cat)
})));

const IDLE_MS = 60000;      // inactivity before the "still there?" warning
const WARN_S = 10;          // seconds the warning shows before reset
const KIOSK_W = 1080;
const KIOSK_H = 1920;
const MOBILE_MAX = 760;     // must match the max-width breakpoint in styles.css
const FAB_SCREENS = ['menu'];   // screens that show the floating cart pill
const MODAL_FADE_MS = 120;  // must match .overlay.is-closing in styles.css
const SWAP_LOCK_MS = 350;   // taps right after a screen/modal swap are ignored (stops double-tap carry-over)
const TOTAL_STEPS = 4;
const STEP_NAMES = ['Stall', 'Menu', 'Review', 'Payment'];
const STEP_OF = { stalls: 1, menu: 2, cart: 3, payment: 4, placed: 4 };

/* ---------- Global state ---------- */
const fresh = () => ({
  screen: 'home', stall: null, q: '', chip: 'All', cat: DATA.cats[0], cart: [],
  modal: null, order: null, printStatus: null, slide: 0, ratings: {}, feedback: null,
  lastFocus: null, prevModal: '', prevKind: '', idleFrom: null, confirmFrom: null, rm: null, pendingStall: null
});

let S = fresh();
let timers = {};
let uid = 0;
let orderSeq = 125;
let lastSwap = 0;           // timestamp of the last screen/modal swap; see markSwap()
/* ---------- Icons ---------- */
const ic = {
  back:   '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M15 5l-7 7 7 7"/></svg>',
  cart:   '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M3 4h3l2.5 11h9L20 7H7"/><circle cx="9" cy="19" r="1.5"/><circle cx="17" cy="19" r="1.5"/></svg>',
  tray:   '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 15h18M5 15a7 7 0 0114 0M12 6V4"/><path d="M4 19h16"/></svg>',
  cash:   '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="3"/></svg>',
  slip:   '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h12v18l-2-1.5-2 1.5-2-1.5-2 1.5-2-1.5L6 21z"/><path d="M9 8h6M9 12h6M9 16h3"/></svg>',
  check:  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5"><path d="M5 12l5 5 9-10"/></svg>',
  clock:  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  warn:   '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.5l9.5 16.5h-19z"/><path d="M12 10v4.5M12 17.4v.1"/></svg>',
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>',
  close:  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M6 6l12 12M18 6L6 18"/></svg>'
};
ic.dish = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3v7a2 2 0 002 2v9M11 3v7a2 2 0 01-2 2M7 3v5M17 21V3c-2.5 1.5-3.5 4-3.5 8 0 1.5 1 2 3.5 2"/></svg>';
ic.plus = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>';
/* ---------- Utilities ---------- */
const $ = id => document.getElementById(id);
const cartLabel = n => `Open cart, ${n} item${n === 1 ? '' : 's'}`;
const peso = n => '₱' + n.toFixed(2);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const stallObj = () => DATA.stalls.find(s => s.id === S.stall);
const addonsTotal = addons => addons.reduce((sum, a) => sum + a.price, 0);

function calculateTotals() {
  const subtotal = S.cart.reduce((sum, l) => sum + (l.price + addonsTotal(l.addons)) * l.qty, 0);
  return { subtotal, total: subtotal, count: S.cart.reduce((sum, l) => sum + l.qty, 0) };
}

function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(timers.toast);
  timers.toast = setTimeout(() => t.classList.remove('show'), 2200);
}

/* Records a screen/modal swap. The click handler ignores taps for SWAP_LOCK_MS afterwards, so the second
   tap of an accidental double-tap can't land on whatever just appeared under the finger. */
const markSwap = () => { lastSwap = performance.now(); };

/* New content in a scroll region starts at its top (instant, although regions scroll smoothly) */
const resetScroll = el => { if (el) el.scrollTo({ top: 0, behavior: 'instant' }); };

/* Switches screen, re-renders, and moves focus/scroll to the top of <main>.
   Transition rule: ONLY go() changes screens, and only a new screen plays the .screen entrance animation.
   Changes inside the current screen (filters, tabs, quantities, status) must update content in place. */
function go(screen) {
  markSwap();
  S.screen = screen;
  renderScreen();
  $('screen').scrollTop = 0;
  $('screen').focus({ preventScroll: true });
}

/* Shared screen header: [Back] / title / supporting line. Progress is drawn by renderStepper(), not here. */
const stepLabel = n => `Step ${n} of ${TOTAL_STEPS}`;

/* Checkout progress (#stepper, outside <main>): four small segments pinned to the right end of the Back row.
   The segments are created once and only their state classes change, so the position never moves between steps.
   Labels are visually hidden; assistive tech gets the step name and state for each segment. */
function renderStepper() {
  const bar = $('stepper');
  const n = STEP_OF[S.screen] || 0;
  bar.hidden = !n;
  bar.parentElement.classList.toggle('has-stepper', !!n);
  if (!n) return;
  if (!bar.firstElementChild) bar.innerHTML = `<ol class="segs">${STEP_NAMES.map(() => '<li class="seg"><span class="sr-only"></span></li>').join('')}</ol>`;
  bar.setAttribute('aria-label', `Checkout progress, ${stepLabel(n).toLowerCase()}`);
  bar.querySelectorAll('.seg').forEach((seg, i) => {
    const state = i + 1 < n ? 'done' : i + 1 === n ? 'on' : '';
    seg.className = state ? `seg is-${state}` : 'seg';
    if (state === 'on') seg.setAttribute('aria-current', 'step'); else seg.removeAttribute('aria-current');
    seg.firstElementChild.textContent = `${STEP_NAMES[i]}, ${state === 'done' ? 'completed' : state === 'on' ? 'current step' : 'upcoming'}`;
  });
}

function screenHead({ title, lede = '', back = '', backLabel = '', step = '', center = false, ledeId = '', icon = '' }) {
  return `<header class="screen-head${center ? ' is-center' : ''}">
    <div class="head-nav">
      ${back ? `<button class="btn-quiet back" data-action="${back}"${backLabel ? ` aria-label="${backLabel}"` : ''}>${ic.back} Back</button>` : ''}
    </div>
    ${icon ? `<div class="head-icon" aria-hidden="true">${icon}</div>` : ''}
    <h1>${title}</h1>
    ${lede || ledeId ? `<p class="lede"${ledeId ? ` id="${ledeId}"` : ''}>${lede}</p>` : ''}
  </header>`;
}

/* Scales the fixed 1080x1920 canvas to the viewport (downscale only); mobile uses the fluid layout */
function fitKiosk() {
  const fit = Math.min(window.innerWidth / KIOSK_W, window.innerHeight / KIOSK_H);
  const scale = window.innerWidth > MOBILE_MAX && fit < 1 ? +(fit * 0.95).toFixed(4) : 1;
  document.documentElement.style.setProperty('--kiosk-scale', scale);
}

/* ---------- Screen renderer ---------- */
/* renderScreen() writes #screen (each screen's header included) from views[S.screen], then runs
   hooks[S.screen] to fill the screen's dynamic regions. Screens register both in their own section. */
const views = {};
const hooks = {};

function renderScreen() {
  const main = $('screen');
  const fab = $('fab');
  const t = calculateTotals();

  fab.hidden = !FAB_SCREENS.includes(S.screen);
  fab.innerHTML = `<span class="fab-l">${ic.cart} Review Order <b id="cc">${t.count}</b></span><span class="fab-sum" id="cs">${peso(t.total)}</span>`;
  fab.setAttribute('aria-label', cartLabel(t.count));
  syncFabSafeArea();

  clearInterval(timers.hero);
  renderStepper();
  main.innerHTML = views[S.screen]();
  hooks[S.screen]?.();
}

/* ---------- Cart pill (#fab) ---------- */
/* Rendered by renderScreen() and shown on FAB_SCREENS (the Menu). The Menu screen animates its counter. */
/* Publishes the cart pill's footprint (height + inset from the bottom edge) as --fab-clear; `.pad-fab` in
   styles.css turns it into bottom padding so the last menu row can scroll clear of the pill. Measured from
   the real element, so it follows font, breakpoint and orientation changes. */
function syncFabSafeArea() {
  const fab = $('fab');
  if (fab.hidden) return;
  const inset = parseFloat(getComputedStyle(fab).bottom) || 0;
  document.documentElement.style.setProperty('--fab-clear', `${inset + fab.offsetHeight}px`);
}

/* ---------- Modal system ---------- */
/* One overlay, one shell (#modal), two kinds of content (modal.dataset.kind):
     'dialog'   short, centered alert or confirmation built with showDialog() (idle warning, confirmations)
     'content'  titled panel with a Close icon, left-aligned (item picker, queue, help), optional fixed footer
   Both are centered and share the overlay, width cap, padding, radius, shadow and entrance/exit motion in styles.css. */
const isModalOpen = () => {
  const o = $('overlay');
  return !o.hidden && !o.classList.contains('is-closing');
};

/* While a modal is up, the screen and cart pill cannot be tapped, focused or read by assistive tech */
function setBackgroundInert(on) {
  $('screen').inert = on;
  $('stepper').inert = on;
  $('fab').inert = on;
}

/* Only the first modal in a stack records the focus-return target (confirm dialogs reuse the overlay) */
function showModal(html, kind = 'content') {
  markSwap();
  const overlay = $('overlay');
  const modal = $('modal');
  clearTimeout(timers.modalHide);               // reopening during the exit fade cancels the hide
  if (!isModalOpen()) S.lastFocus = document.activeElement;
  overlay.classList.remove('is-closing');
  modal.dataset.kind = kind;
  modal.innerHTML = html;

  const title = modal.querySelector('h2');
  if (title) {
    title.id = 'modalTitle';
    modal.setAttribute('aria-labelledby', 'modalTitle');
  }
  const msg = modal.querySelector('.dialog-msg');
  if (msg) {
    msg.id = 'modalMsg';
    modal.setAttribute('aria-describedby', 'modalMsg');
  } else {
    modal.removeAttribute('aria-describedby');
  }

  overlay.hidden = false;
  setBackgroundInert(true);
  modal.querySelector('button,input')?.focus();
}

/* State is released immediately; the overlay then fades out and is hidden by hideOverlay() */
function closeModal() {
  markSwap();
  S.modal = null;
  S.idleFrom = null;
  setBackgroundInert(false);
  const overlay = $('overlay');
  if (!overlay.hidden) {
    overlay.classList.add('is-closing');
    clearTimeout(timers.modalHide);
    timers.modalHide = setTimeout(hideOverlay, MODAL_FADE_MS);
  }
  S.lastFocus?.focus?.();
}

function hideOverlay() {
  const overlay = $('overlay');
  overlay.hidden = true;
  overlay.classList.remove('is-closing');
  $('modal').innerHTML = '';
}

/* Centered dialog: icon, title, message, optional extra (e.g. countdown bar), actions.
   `tone` picks the icon badge colour ('gold' for notices, 'danger' for destructive confirmations).
   `message` and `extra` are trusted HTML: callers escape any user-provided text. */
function showDialog({ icon, tone = 'gold', title, message, extra = '', actions }) {
  showModal(`<div class="dialog">
    <div class="dialog-icon is-${tone}" aria-hidden="true">${icon}</div>
    <h2 class="dialog-title">${title}</h2>
    <p class="dialog-msg">${message}</p>
    ${extra}
    <div class="dialog-actions">${actions}</div>
  </div>`, 'dialog');
}

const closeBtn = (action = 'close') =>
  `<button class="btn-ghost btn-round" data-action="${action}" aria-label="Close">${ic.close}</button>`;
const footClose = `<div class="modal-foot"><button class="btn-secondary" data-action="close">Close</button></div>`;

/* Swaps the current modal for a yes/no dialog; "confirm-no" restores the previous modal (or closes if none).
   The safe choice is the outlined button on the left; the destructive one is red on the right. */
function confirmDialog(title, msg, yes, yesAction, no = 'Keep Editing') {
  const open = isModalOpen();
  S.prevModal = open ? $('modal').innerHTML : '';
  S.prevKind = open ? $('modal').dataset.kind : '';
  S.confirmFrom = S.modal;
  showDialog({
    icon: ic.warn,
    tone: 'danger',
    title,
    message: msg,
    actions: `<button class="btn-secondary" data-action="confirm-no">${no}</button>
      <button class="btn-danger" data-action="${yesAction}">${yes}</button>`
  });
}

/* ---------- Session & idle timer ---------- */
/* Clears all timers and state, then returns to the home screen */
function resetSession() {
  Object.values(timers).forEach(t => { clearTimeout(t); clearInterval(t); });
  timers = {};
  S = fresh();
  closeModal();
  uid = 0;
  go('home');
}

/* "Still Ordering?" dialog. The countdown text and the progress bar are driven by the same one-second tick
   that decides when to reset, so what the customer sees is exactly what the timer is doing. If another modal
   was open (e.g. the item picker), it is stashed and restored by the "stay" action. */
function showIdleWarning() {
  let n = WARN_S;
  const m = $('modal');
  S.idleFrom = isModalOpen() ? { html: m.innerHTML, kind: m.dataset.kind, modal: S.modal } : null;

  showDialog({
    icon: ic.clock,
    tone: 'gold',
    title: 'Still Ordering?',
    message: `Your order will be cleared in <b class="dialog-count"><span id="wc">${n}</span> <span id="wu">seconds</span></b> due to inactivity.`,
    extra: '<div class="dialog-timer" aria-hidden="true"><i id="wbar"></i></div>',
    actions: '<button class="btn-primary btn-lg" data-action="stay">Continue Ordering</button>'
  });

  /* The bar eases to where it should be one second from now, then each tick sets the next target,
     so it reaches empty exactly when the session resets. */
  const bar = $('wbar');
  const setBar = left => { bar.style.transform = `scaleX(${Math.max(0, left) / WARN_S})`; };
  void bar.offsetWidth;   // commit the full bar before the first transition
  setBar(n - 1);

  timers.warnCd = setInterval(() => {
    n--;
    const count = $('wc');
    const unit = $('wu');
    if (count) count.textContent = n;
    if (unit) unit.textContent = n === 1 ? 'second' : 'seconds';
    if ($('wbar')) setBar(n - 1);
    if (n <= 0) resetSession();
  }, 1000);
}

/* Re-arms the idle timer on activity: warning first, then reset (inactive on home/done/thanks; the rating screen has its own timeout) */
function idleReset() {
  clearTimeout(timers.idle);
  clearInterval(timers.warnCd);
  clearTimeout(timers.rateIdle);
  /* Rating screen: the "Still Ordering?" warning does not apply; an unattended form is treated as skipped */
  if (S.screen === 'rate') {
    timers.rateIdle = setTimeout(() => finishRating('skipped'), RATE_IDLE_S * 1000);
    return;
  }
  if (S.screen === 'home' || S.screen === 'done' || S.screen === 'thanks') return;

  timers.idle = setTimeout(showIdleWarning, IDLE_MS);
}

/* ---------- Event delegation ---------- */
/* All [data-action] clicks are delegated; each handler receives the element's data-v value.
   Shared navigation and modal actions are defined here; every screen adds its own with Object.assign. */
const ACTIONS = {
  /* navigation (back buttons, cart pill, back to start) */
  'to-home': () => go('home'),
  'to-stalls': () => go('stalls'),
  'to-menu': () => go(S.stall ? 'menu' : 'stalls'),
  'to-cart': () => go('cart'),
  'open-cart': () => go('cart'),
  home: resetSession,

  /* modals (restoreModal() is the Menu's item-picker restore, used when a confirm dialog is cancelled) */
  close: closeModal,
  stay: () => {
    const from = S.idleFrom;
    if (!from) return closeModal();
    S.idleFrom = null;
    showModal(from.html, from.kind);          // put back whatever the warning interrupted
    S.modal = from.modal;
    if (from.kind !== 'dialog') restoreModal();
  },
  'confirm-no': () => {
    const from = S.confirmFrom;
    if (!S.prevModal) return closeModal();
    showModal(S.prevModal, S.prevKind || 'content');
    if (from) {
      S.modal = from;
      from.busy = false;
      restoreModal();
    }
  }
};

document.addEventListener('click', e => {
  const btn = e.target.closest('[data-action]');
  if (!btn || btn.disabled) return;
  if (performance.now() - lastSwap < SWAP_LOCK_MS) return;
  const action = btn.dataset.action;
  if (!Object.hasOwn(ACTIONS, action)) return;
  ACTIONS[action](btn.dataset.v);
  idleReset();
});

/* Escape closes dismissible modals; Tab is trapped inside the open modal */
document.addEventListener('keydown', e => {
  if (!isModalOpen()) return;
  const modal = $('modal');

  if (e.key === 'Escape') {
    modal.querySelector('[data-action="modal-close"],[data-action="close"]')?.click();
  }

  if (e.key === 'Tab') {
    const focusable = [...modal.querySelectorAll('button:not(:disabled),input,textarea')];
    if (!focusable.length) return;
    const i = focusable.indexOf(document.activeElement);
    if (e.shiftKey && i <= 0) {
      e.preventDefault();
      focusable.at(-1).focus();
    } else if (!e.shiftKey && i === focusable.length - 1) {
      e.preventDefault();
      focusable[0].focus();
    }
  }
});

/* Any user activity restarts the idle timer, except while the idle warning is showing */
['pointerdown', 'keydown', 'input'].forEach(type =>
  document.addEventListener(type, () => {
    if (!isModalOpen() || !$('wc')) idleReset();
  }, true));

document.addEventListener('contextmenu', e => e.preventDefault());

let fitFrame = 0;
window.addEventListener('resize', () => {
  cancelAnimationFrame(fitFrame);
  fitFrame = requestAnimationFrame(() => { fitKiosk(); syncFabSafeArea(); });
});

/* ==================== SCREEN: HOME ==================== */
/* Welcome screen: PUPick welcome, campus illustration, Start Ordering (primary) and View Queue / How It Works (tertiary).
   Owns the queue and help modals it opens. */

/* Hero: one elevation drawing on a 6px pixel grid. A single ordered-dither texture (25/50/75%) builds the sky, sun, water and stone shading;
   gold line work outlines the architecture; the whole scene is mirrored into the lagoon in rippled strips.
   The top band colour must stay equal to --hero-flat in styles.css so the artwork melts into the panel. */
const HERO_ART = `<svg class="hero-art" viewBox="0 0 1080 1084" role="img" aria-label="Illustration of the PUP campus at sunset beside the lagoon" xmlns="http://www.w3.org/2000/svg"><defs><clipPath id="sky"><rect x="-12" y="0" width="1104" height="612"/></clipPath><g id="arch"><g fill="#8a1318" opacity=".85"><rect x="888" y="402" width="66" height="60"/><rect x="954" y="420" width="54" height="42"/><rect x="930" y="384" width="18" height="18"/></g><g shape-rendering="crispEdges"><path d="M-18 420h24v7h-24zM-36 426h60v7h-60zM-48 432h84v7h-84zM-54 438h96v7h-96zM-60 444h108v7h-108zM-66 450h120v7h-120zM-66 456h120v7h-120zM-72 462h132v7h-132zM-72 468h150v7h-150zM1038 468h42v7h-42zM-72 474h156v7h-156zM1026 474h66v7h-66zM-78 480h168v7h-168zM1020 480h78v7h-78zM-78 486h174v7h-174zM1014 486h90v7h-90zM-78 492h174v7h-174zM1014 492h96v7h-96zM-78 498h180v7h-180zM1008 498h102v7h-102zM-72 504h174v7h-174zM1008 504h102v7h-102zM-72 510h174v7h-174zM1008 510h108v7h-108zM-72 516h174v7h-174zM366 516h36v7h-36zM1008 516h108v7h-108zM-66 522h168v7h-168zM360 522h48v7h-48zM996 522h120v7h-120zM-66 528h168v7h-168zM348 528h72v7h-72zM990 528h120v7h-120zM-60 534h162v7h-162zM348 534h84v7h-84zM990 534h120v7h-120zM-54 540h156v7h-156zM342 540h102v7h-102zM984 540h126v7h-126zM-48 546h144v7h-144zM342 546h108v7h-108zM984 546h120v7h-120zM-36 552h126v7h-126zM342 552h114v7h-114zM984 552h120v7h-120zM-30 558h114v7h-114zM342 558h114v7h-114zM984 558h114v7h-114zM-36 564h114v7h-114zM342 564h114v7h-114zM984 564h102v7h-102zM-36 570h102v7h-102zM342 570h114v7h-114zM990 570h78v7h-78zM-36 576h84v7h-84zM342 576h114v7h-114zM990 576h66v7h-66zM-42 582h90v7h-90zM348 582h108v7h-108zM996 582h54v7h-54zM-42 588h90v7h-90zM354 588h96v7h-96zM1002 588h42v7h-42zM-42 594h90v7h-90zM360 594h90v7h-90zM-36 600h84v7h-84zM372 600h72v7h-72zM-36 606h78v7h-78zM414 606h12v7h-12zM-30 612h72v7h-72zM-30 618h66v7h-66zM-18 624h48v7h-48zM-6 630h18v7h-18z" fill="#5c0d14"/><path d="M-12 420h6v7h-6zM0 420h6v7h-6zM-36 426h6v7h-6zM-24 426h12v7h-12zM12 426h6v7h-6zM-48 432h6v7h-6zM6 432h6v7h-6zM24 432h6v7h-6zM-42 438h6v7h-6zM30 438h12v7h-12zM-60 444h6v7h-6zM-24 444h6v7h-6zM12 444h6v7h-6zM48 450h6v7h-6zM-66 456h6v7h-6zM-72 462h6v7h-6zM-60 462h6v7h-6zM48 468h18v7h-18zM72 468h6v7h-6zM1044 468h6v7h-6zM1056 468h6v7h-6zM1068 468h6v7h-6zM1032 474h12v7h-12zM1062 474h6v7h-6zM1080 474h6v7h-6zM78 480h12v7h-12zM1020 480h6v7h-6zM1086 480h12v7h-12zM1056 486h6v7h-6zM1014 492h6v7h-6zM1104 492h6v7h-6zM84 498h6v7h-6zM96 498h6v7h-6zM1008 498h6v7h-6zM1020 498h6v7h-6zM1092 498h6v7h-6zM372 516h6v7h-6zM384 516h6v7h-6zM396 516h6v7h-6zM1110 516h6v7h-6zM360 522h12v7h-12zM390 522h6v7h-6zM996 522h6v7h-6zM348 528h6v7h-6zM408 528h6v7h-6zM372 534h6v7h-6zM414 534h12v7h-12zM990 534h6v7h-6zM432 540h6v7h-6zM984 540h6v7h-6zM342 546h6v7h-6zM408 546h6v7h-6zM438 546h12v7h-12zM984 558h6v7h-6zM444 564h6v7h-6z" fill="#7d1218"/><path d="M-30 414h36v7h-36zM-42 420h60v7h-60zM-48 426h78v7h-78zM-54 432h90v7h-90zM-60 438h96v7h-96zM-60 444h102v7h-102zM-66 450h108v7h-108zM-66 456h108v7h-108zM-66 462h114v7h-114zM-66 468h114v7h-114zM-66 474h114v7h-114zM-66 480h108v7h-108zM-60 486h108v7h-108zM-60 492h114v7h-114zM-54 498h114v7h-114zM-54 504h120v7h-120zM-48 510h114v7h-114zM-48 516h120v7h-120zM-54 522h126v7h-126zM-54 528h126v7h-126zM384 528h30v7h-30zM1050 528h36v7h-36zM-54 534h126v7h-126zM378 534h48v7h-48zM1038 534h60v7h-60zM-54 540h126v7h-126zM354 540h72v7h-72zM1032 540h72v7h-72zM-48 546h120v7h-120zM348 546h84v7h-84zM1026 546h84v7h-84zM-48 552h126v7h-126zM342 552h90v7h-90zM1026 552h84v7h-84zM-48 558h126v7h-126zM336 558h96v7h-96zM1026 558h84v7h-84zM-42 564h120v7h-120zM336 564h102v7h-102zM1020 564h96v7h-96zM-42 570h120v7h-120zM330 570h114v7h-114zM1020 570h96v7h-96zM-36 576h114v7h-114zM330 576h120v7h-120zM1020 576h96v7h-96zM-30 582h108v7h-108zM330 582h126v7h-126zM1026 582h84v7h-84zM-36 588h108v7h-108zM336 588h120v7h-120zM1026 588h84v7h-84zM-36 594h108v7h-108zM336 594h120v7h-120zM1032 594h72v7h-72zM-36 600h102v7h-102zM342 600h108v7h-108zM1032 600h72v7h-72zM-30 606h84v7h-84zM342 606h108v7h-108zM1038 606h60v7h-60zM-30 612h72v7h-72zM354 612h36v7h-36zM408 612h36v7h-36zM1050 612h36v7h-36zM-24 618h60v7h-60zM-24 624h60v7h-60zM-12 630h36v7h-36z" fill="#4a0b12"/><path d="M-24 414h6v7h-6zM-12 414h6v7h-6zM0 414h6v7h-6zM-36 420h6v7h-6zM-18 420h6v7h-6zM12 420h6v7h-6zM-48 426h12v7h-12zM6 426h6v7h-6zM24 426h6v7h-6zM-24 432h6v7h-6zM-60 438h6v7h-6zM12 438h6v7h-6zM30 438h6v7h-6zM36 444h6v7h-6zM-66 456h12v7h-12zM48 492h6v7h-6zM54 504h12v7h-12zM48 510h6v7h-6zM384 528h6v7h-6zM396 528h6v7h-6zM408 528h6v7h-6zM1056 528h6v7h-6zM1068 528h6v7h-6zM1080 528h6v7h-6zM390 534h6v7h-6zM420 534h6v7h-6zM1044 534h6v7h-6zM1062 534h6v7h-6zM1092 534h6v7h-6zM360 540h6v7h-6zM372 540h6v7h-6zM414 540h6v7h-6zM1032 540h12v7h-12zM1086 540h6v7h-6zM348 546h6v7h-6zM366 546h6v7h-6zM408 546h6v7h-6zM1056 546h6v7h-6zM1104 546h6v7h-6zM72 552h6v7h-6zM1092 552h6v7h-6zM336 558h12v7h-12zM372 558h6v7h-6zM432 564h6v7h-6zM1020 564h6v7h-6zM1110 570h6v7h-6zM336 576h6v7h-6zM438 576h12v7h-12zM444 594h6v7h-6z" fill="#6a0f16"/></g><g fill="#5a0d14"><rect x="444" y="582" width="36" height="30"/><rect x="486" y="566" width="24" height="46"/><rect x="516" y="588" width="30" height="24"/><rect x="552" y="574" width="30" height="38"/><rect x="588" y="584" width="26" height="28"/></g><g fill="#e8b53e" opacity=".75"><rect x="452" y="592" width="4" height="4"/><rect x="464" y="600" width="4" height="4"/><rect x="492" y="578" width="4" height="4"/><rect x="498" y="598" width="4" height="4"/><rect x="560" y="586" width="4" height="4"/><rect x="572" y="602" width="4" height="4"/><rect x="596" y="596" width="4" height="4"/></g><rect x="54" y="294" width="84" height="300" fill="#f4e7c4"/><rect x="54" y="510" width="84" height="12" fill="url(#d25_ecd08c)"/><rect x="54" y="522" width="84" height="12" fill="url(#d50_ecd08c)"/><rect x="54" y="534" width="84" height="12" fill="url(#d75_ecd08c)"/><rect x="54" y="546" width="84" height="48" fill="#ecd08c"/><rect x="108" y="294" width="12" height="300" fill="url(#d50_dcc48f)"/><rect x="120" y="294" width="18" height="300" fill="#dcc48f"/><rect x="120" y="546" width="18" height="48" fill="#dcbf80"/><rect x="50" y="282" width="92" height="12" fill="#f4e7c4"/><rect x="50" y="282" width="92" height="3" fill="#fff6dc"/><rect x="50" y="291" width="92" height="3" fill="#c9a965"/><g fill="none" stroke="#e8b53e" stroke-width="2.5" stroke-linejoin="miter"><rect x="54" y="294" width="84" height="300"/><path d="M50 282h92M54 306h84"/></g><g fill="none" stroke="#c98f2a" stroke-width="1.5" opacity=".9"><path d="M66 306V594M126 306V594"/><path d="M54 372h84M54 438h84M54 504h84" stroke-dasharray="3 5" opacity=".7"/></g><rect x="156" y="294" width="84" height="300" fill="#f4e7c4"/><rect x="156" y="510" width="84" height="12" fill="url(#d25_ecd08c)"/><rect x="156" y="522" width="84" height="12" fill="url(#d50_ecd08c)"/><rect x="156" y="534" width="84" height="12" fill="url(#d75_ecd08c)"/><rect x="156" y="546" width="84" height="48" fill="#ecd08c"/><rect x="210" y="294" width="12" height="300" fill="url(#d50_dcc48f)"/><rect x="222" y="294" width="18" height="300" fill="#dcc48f"/><rect x="222" y="546" width="18" height="48" fill="#dcbf80"/><rect x="152" y="282" width="92" height="12" fill="#f4e7c4"/><rect x="152" y="282" width="92" height="3" fill="#fff6dc"/><rect x="152" y="291" width="92" height="3" fill="#c9a965"/><g fill="none" stroke="#e8b53e" stroke-width="2.5" stroke-linejoin="miter"><rect x="156" y="294" width="84" height="300"/><path d="M152 282h92M156 306h84"/></g><g fill="none" stroke="#c98f2a" stroke-width="1.5" opacity=".9"><path d="M168 306V594M228 306V594"/><path d="M156 372h84M156 438h84M156 504h84" stroke-dasharray="3 5" opacity=".7"/></g><rect x="258" y="294" width="84" height="300" fill="#f4e7c4"/><rect x="258" y="510" width="84" height="12" fill="url(#d25_ecd08c)"/><rect x="258" y="522" width="84" height="12" fill="url(#d50_ecd08c)"/><rect x="258" y="534" width="84" height="12" fill="url(#d75_ecd08c)"/><rect x="258" y="546" width="84" height="48" fill="#ecd08c"/><rect x="312" y="294" width="12" height="300" fill="url(#d50_dcc48f)"/><rect x="324" y="294" width="18" height="300" fill="#dcc48f"/><rect x="324" y="546" width="18" height="48" fill="#dcbf80"/><rect x="254" y="282" width="92" height="12" fill="#f4e7c4"/><rect x="254" y="282" width="92" height="3" fill="#fff6dc"/><rect x="254" y="291" width="92" height="3" fill="#c9a965"/><g fill="none" stroke="#e8b53e" stroke-width="2.5" stroke-linejoin="miter"><rect x="258" y="294" width="84" height="300"/><path d="M254 282h92M258 306h84"/></g><g fill="none" stroke="#c98f2a" stroke-width="1.5" opacity=".9"><path d="M270 306V594M330 306V594"/><path d="M258 372h84M258 438h84M258 504h84" stroke-dasharray="3 5" opacity=".7"/></g><rect x="36" y="594" width="318" height="18" fill="#e8b53e"/><rect x="36" y="594" width="318" height="3" fill="#fbe29a"/><rect x="48" y="588" width="294" height="6" fill="#dcc48f"/><path d="M48 588h294" stroke="#e8b53e" stroke-width="2"/><rect x="900" y="420" width="120" height="36" fill="#86111a"/><rect x="894" y="414" width="132" height="8" fill="#f4e7c4"/><path d="M894 422h132" stroke="#e8b53e" stroke-width="2"/><path d="M912 436h96" stroke="#f4e7c4" stroke-width="3" stroke-dasharray="9 9" opacity=".55"/><rect x="648" y="456" width="396" height="138" fill="#86111a"/><rect x="648" y="456" width="96" height="138" fill="url(#d25_5e0b12)"/><rect x="648" y="468" width="396" height="3" fill="#f4e7c4" opacity=".9"/><g fill="#5e0b12"><rect x="684" y="477" width="12" height="12"/><rect x="708" y="477" width="12" height="12"/><rect x="732" y="477" width="12" height="12"/><rect x="756" y="477" width="12" height="12"/><rect x="780" y="477" width="12" height="12"/><rect x="804" y="477" width="12" height="12"/><rect x="828" y="477" width="12" height="12"/><rect x="852" y="477" width="12" height="12"/><rect x="876" y="477" width="12" height="12"/><rect x="900" y="477" width="12" height="12"/><rect x="948" y="477" width="12" height="12"/><rect x="972" y="477" width="12" height="12"/><rect x="996" y="477" width="12" height="12"/><rect x="1020" y="477" width="12" height="12"/></g><g fill="#f6e6b8"><rect x="660" y="477" width="12" height="12"/><rect x="924" y="477" width="12" height="12"/></g><rect x="648" y="498" width="396" height="3" fill="#f4e7c4" opacity=".9"/><g fill="#5e0b12"><rect x="660" y="507" width="12" height="12"/><rect x="684" y="507" width="12" height="12"/><rect x="708" y="507" width="12" height="12"/><rect x="732" y="507" width="12" height="12"/><rect x="756" y="507" width="12" height="12"/><rect x="780" y="507" width="12" height="12"/><rect x="828" y="507" width="12" height="12"/><rect x="852" y="507" width="12" height="12"/><rect x="876" y="507" width="12" height="12"/><rect x="900" y="507" width="12" height="12"/><rect x="924" y="507" width="12" height="12"/><rect x="948" y="507" width="12" height="12"/><rect x="972" y="507" width="12" height="12"/><rect x="996" y="507" width="12" height="12"/><rect x="1020" y="507" width="12" height="12"/></g><g fill="#f6e6b8"><rect x="804" y="507" width="12" height="12"/></g><rect x="648" y="528" width="396" height="3" fill="#f4e7c4" opacity=".9"/><g fill="#5e0b12"><rect x="660" y="537" width="12" height="12"/><rect x="708" y="537" width="12" height="12"/><rect x="732" y="537" width="12" height="12"/><rect x="756" y="537" width="12" height="12"/><rect x="780" y="537" width="12" height="12"/><rect x="804" y="537" width="12" height="12"/><rect x="828" y="537" width="12" height="12"/><rect x="852" y="537" width="12" height="12"/><rect x="876" y="537" width="12" height="12"/><rect x="900" y="537" width="12" height="12"/><rect x="924" y="537" width="12" height="12"/><rect x="972" y="537" width="12" height="12"/><rect x="996" y="537" width="12" height="12"/><rect x="1020" y="537" width="12" height="12"/></g><g fill="#f6e6b8"><rect x="684" y="537" width="12" height="12"/><rect x="948" y="537" width="12" height="12"/></g><rect x="648" y="558" width="396" height="3" fill="#f4e7c4" opacity=".9"/><g fill="#5e0b12"><rect x="660" y="567" width="12" height="12"/><rect x="684" y="567" width="12" height="12"/><rect x="708" y="567" width="12" height="12"/><rect x="732" y="567" width="12" height="12"/><rect x="756" y="567" width="12" height="12"/><rect x="780" y="567" width="12" height="12"/><rect x="804" y="567" width="12" height="12"/><rect x="852" y="567" width="12" height="12"/><rect x="876" y="567" width="12" height="12"/><rect x="900" y="567" width="12" height="12"/><rect x="924" y="567" width="12" height="12"/><rect x="948" y="567" width="12" height="12"/><rect x="972" y="567" width="12" height="12"/><rect x="996" y="567" width="12" height="12"/><rect x="1020" y="567" width="12" height="12"/></g><g fill="#f6e6b8"><rect x="828" y="567" width="12" height="12"/></g><g stroke="#f4e7c4" stroke-width="3" opacity=".9"><path d="M654 468V568"/><path d="M750 468V568"/><path d="M846 468V568"/><path d="M942 468V568"/><path d="M1038 468V568"/></g><rect x="648" y="568" width="396" height="26" fill="#5e0b12"/><rect x="654" y="568" width="3" height="26" fill="#f4e7c4" opacity=".7"/><rect x="666" y="568" width="3" height="26" fill="#f4e7c4" opacity=".7"/><rect x="678" y="568" width="3" height="26" fill="#f4e7c4" opacity=".7"/><rect x="690" y="568" width="3" height="26" fill="#f4e7c4" opacity=".7"/><rect x="702" y="568" width="3" height="26" fill="#f4e7c4" opacity=".7"/><rect x="714" y="568" width="3" height="26" fill="#f4e7c4" opacity=".7"/><rect x="726" y="568" width="3" height="26" fill="#f4e7c4" opacity=".7"/><rect x="738" y="568" width="3" height="26" fill="#f4e7c4" opacity=".7"/><rect x="750" y="568" width="3" height="26" fill="#f4e7c4" opacity=".7"/><rect x="762" y="568" width="3" height="26" fill="#f4e7c4" opacity=".7"/><rect x="774" y="568" width="3" height="26" fill="#f4e7c4" opacity=".7"/><rect x="786" y="568" width="3" height="26" fill="#f4e7c4" opacity=".7"/><rect x="798" y="568" width="3" height="26" fill="#f4e7c4" opacity=".7"/><rect x="810" y="568" width="3" height="26" fill="#f4e7c4" opacity=".7"/><rect x="822" y="568" width="3" height="26" fill="#f4e7c4" opacity=".7"/><rect x="834" y="568" width="3" height="26" fill="#f4e7c4" opacity=".7"/><rect x="846" y="568" width="3" height="26" fill="#f4e7c4" opacity=".7"/><rect x="858" y="568" width="3" height="26" fill="#f4e7c4" opacity=".7"/><rect x="870" y="568" width="3" height="26" fill="#f4e7c4" opacity=".7"/><rect x="882" y="568" width="3" height="26" fill="#f4e7c4" opacity=".7"/><rect x="894" y="568" width="3" height="26" fill="#f4e7c4" opacity=".7"/><rect x="906" y="568" width="3" height="26" fill="#f4e7c4" opacity=".7"/><rect x="918" y="568" width="3" height="26" fill="#f4e7c4" opacity=".7"/><rect x="930" y="568" width="3" height="26" fill="#f4e7c4" opacity=".7"/><rect x="942" y="568" width="3" height="26" fill="#f4e7c4" opacity=".7"/><rect x="954" y="568" width="3" height="26" fill="#f4e7c4" opacity=".7"/><rect x="966" y="568" width="3" height="26" fill="#f4e7c4" opacity=".7"/><rect x="978" y="568" width="3" height="26" fill="#f4e7c4" opacity=".7"/><rect x="990" y="568" width="3" height="26" fill="#f4e7c4" opacity=".7"/><rect x="1002" y="568" width="3" height="26" fill="#f4e7c4" opacity=".7"/><rect x="1014" y="568" width="3" height="26" fill="#f4e7c4" opacity=".7"/><rect x="1026" y="568" width="3" height="26" fill="#f4e7c4" opacity=".7"/><rect x="1038" y="568" width="3" height="26" fill="#f4e7c4" opacity=".7"/><rect x="636" y="444" width="420" height="12" fill="#f4e7c4"/><rect x="636" y="444" width="420" height="3" fill="#fff6dc"/><rect x="636" y="453" width="420" height="3" fill="#c9a965"/><path d="M636 456h420" stroke="#e8b53e" stroke-width="2.5"/><rect x="636" y="594" width="420" height="18" fill="#e8b53e"/><rect x="636" y="594" width="420" height="3" fill="#fbe29a"/><rect x="648" y="456" width="396" height="138" fill="none" stroke="#e8b53e" stroke-width="2"/><path d="M729 594L733 252L744 198L755 252L759 594z" fill="#f4e7c4"/><path d="M744 198L755 252L759 594H744z" fill="#dcc48f"/><path d="M744 198L755 252L759 594H744z" fill="url(#d50_c9a965)"/><g fill="none" stroke="#e8b53e" stroke-width="2.5" stroke-linejoin="miter"><path d="M729 594L733 252L744 198L755 252L759 594z"/><path d="M733 252H755"/></g><g stroke="#c98f2a" stroke-width="1.5" opacity=".85"><path d="M730 282h28"/><path d="M730 312h28"/><path d="M730 342h28"/><path d="M730 372h28"/><path d="M730 402h28"/><path d="M730 432h28"/><path d="M730 462h28"/><path d="M730 492h28"/><path d="M730 522h28"/><path d="M730 552h28"/><path d="M730 582h28"/></g><path d="M744 198V594" stroke="#c98f2a" stroke-width="1.5" opacity=".7"/><rect x="741" y="189" width="6" height="6" fill="#ffe08a"/><rect x="690" y="588" width="108" height="6" fill="#dcc48f"/><rect x="672" y="594" width="144" height="6" fill="#f4e7c4"/><rect x="654" y="600" width="180" height="12" fill="#e8b53e"/><path d="M672 594h144M690 588h108" stroke="#e8b53e" stroke-width="2"/><g fill="#ffe08a"><rect x="372" y="600" width="3" height="3"/><rect x="402" y="600" width="3" height="3"/><rect x="438" y="600" width="3" height="3"/><rect x="612" y="600" width="3" height="3"/><rect x="636" y="600" width="3" height="3"/><rect x="672" y="600" width="3" height="3"/><rect x="702" y="600" width="3" height="3"/><rect x="786" y="600" width="3" height="3"/><rect x="830" y="600" width="3" height="3"/><rect x="872" y="600" width="3" height="3"/><rect x="920" y="600" width="3" height="3"/><rect x="968" y="600" width="3" height="3"/><rect x="1016" y="600" width="3" height="3"/><rect x="1056" y="600" width="3" height="3"/></g></g><g id="refl" transform="translate(0 1224) scale(1 -1)"><use href="#arch"/></g><clipPath id="rs0"><rect x="-12" y="612" width="1104" height="12"/></clipPath><clipPath id="rs1"><rect x="-12" y="624" width="1104" height="12"/></clipPath><clipPath id="rs2"><rect x="-12" y="636" width="1104" height="12"/></clipPath><clipPath id="rs3"><rect x="-12" y="648" width="1104" height="12"/></clipPath><clipPath id="rs4"><rect x="-12" y="660" width="1104" height="12"/></clipPath><clipPath id="rs5"><rect x="-12" y="672" width="1104" height="12"/></clipPath><clipPath id="rs6"><rect x="-12" y="684" width="1104" height="10"/></clipPath><clipPath id="rs7"><rect x="-12" y="696" width="1104" height="10"/></clipPath><clipPath id="rs8"><rect x="-12" y="708" width="1104" height="8"/></clipPath><clipPath id="rs9"><rect x="-12" y="720" width="1104" height="8"/></clipPath><clipPath id="rs10"><rect x="-12" y="732" width="1104" height="6"/></clipPath><clipPath id="rs11"><rect x="-12" y="744" width="1104" height="6"/></clipPath><clipPath id="rs12"><rect x="-12" y="756" width="1104" height="4"/></clipPath><clipPath id="rs13"><rect x="-12" y="768" width="1104" height="4"/></clipPath><clipPath id="rs14"><rect x="-12" y="780" width="1104" height="4"/></clipPath><clipPath id="rs15"><rect x="-12" y="792" width="1104" height="4"/></clipPath><clipPath id="rs16"><rect x="-12" y="804" width="1104" height="4"/></clipPath><clipPath id="rs17"><rect x="-12" y="816" width="1104" height="4"/></clipPath><clipPath id="rs18"><rect x="-12" y="828" width="1104" height="4"/></clipPath><clipPath id="rs19"><rect x="-12" y="840" width="1104" height="4"/></clipPath><clipPath id="rs20"><rect x="-12" y="852" width="1104" height="4"/></clipPath><clipPath id="rs21"><rect x="-12" y="864" width="1104" height="4"/></clipPath><g id="world"><rect x="-12" y="-204" width="1104" height="816" fill="#5a0d14"/><rect x="-12" y="-168" width="1104" height="12" fill="url(#d25_600d14)"/><rect x="-12" y="-156" width="1104" height="12" fill="url(#d50_600d14)"/><rect x="-12" y="-144" width="1104" height="12" fill="url(#d75_600d14)"/><rect x="-12" y="-132" width="1104" height="744" fill="#600d14"/><rect x="-12" y="-84" width="1104" height="12" fill="url(#d25_680c13)"/><rect x="-12" y="-72" width="1104" height="12" fill="url(#d50_680c13)"/><rect x="-12" y="-60" width="1104" height="12" fill="url(#d75_680c13)"/><rect x="-12" y="-48" width="1104" height="660" fill="#680c13"/><rect x="-12" y="0" width="1104" height="12" fill="url(#d25_730c13)"/><rect x="-12" y="12" width="1104" height="12" fill="url(#d50_730c13)"/><rect x="-12" y="24" width="1104" height="12" fill="url(#d75_730c13)"/><rect x="-12" y="36" width="1104" height="576" fill="#730c13"/><rect x="-12" y="84" width="1104" height="12" fill="url(#d25_7f0e14)"/><rect x="-12" y="96" width="1104" height="12" fill="url(#d50_7f0e14)"/><rect x="-12" y="108" width="1104" height="12" fill="url(#d75_7f0e14)"/><rect x="-12" y="120" width="1104" height="492" fill="#7f0e14"/><rect x="-12" y="168" width="1104" height="12" fill="url(#d25_8c1015)"/><rect x="-12" y="180" width="1104" height="12" fill="url(#d50_8c1015)"/><rect x="-12" y="192" width="1104" height="12" fill="url(#d75_8c1015)"/><rect x="-12" y="204" width="1104" height="408" fill="#8c1015"/><rect x="-12" y="240" width="1104" height="12" fill="url(#d25_9a1316)"/><rect x="-12" y="252" width="1104" height="12" fill="url(#d50_9a1316)"/><rect x="-12" y="264" width="1104" height="12" fill="url(#d75_9a1316)"/><rect x="-12" y="276" width="1104" height="336" fill="#9a1316"/><rect x="-12" y="312" width="1104" height="12" fill="url(#d25_a8231a)"/><rect x="-12" y="324" width="1104" height="12" fill="url(#d50_a8231a)"/><rect x="-12" y="336" width="1104" height="12" fill="url(#d75_a8231a)"/><rect x="-12" y="348" width="1104" height="264" fill="#a8231a"/><rect x="-12" y="396" width="1104" height="12" fill="url(#d25_b93f1b)"/><rect x="-12" y="408" width="1104" height="12" fill="url(#d50_b93f1b)"/><rect x="-12" y="420" width="1104" height="12" fill="url(#d75_b93f1b)"/><rect x="-12" y="432" width="1104" height="180" fill="#b93f1b"/><rect x="-12" y="468" width="1104" height="12" fill="url(#d25_cc651f)"/><rect x="-12" y="480" width="1104" height="12" fill="url(#d50_cc651f)"/><rect x="-12" y="492" width="1104" height="12" fill="url(#d75_cc651f)"/><rect x="-12" y="504" width="1104" height="108" fill="#cc651f"/><g shape-rendering="crispEdges"><g fill="#e8b53e" opacity="0.5"><rect x="150" y="-150" width="240" height="3"/><rect x="132" y="-150" width="18" height="3" fill="url(#d50_e8b53e)"/><rect x="390" y="-150" width="18" height="3" fill="url(#d50_e8b53e)"/><rect x="198" y="-141" width="108" height="3" opacity=".5"/></g><g fill="#e8b53e" opacity="0.55"><rect x="690" y="-96" width="300" height="3"/><rect x="672" y="-96" width="18" height="3" fill="url(#d50_e8b53e)"/><rect x="990" y="-96" width="18" height="3" fill="url(#d50_e8b53e)"/><rect x="750" y="-87" width="135" height="3" opacity=".5"/></g><g fill="#e8b53e" opacity="0.6"><rect x="60" y="-36" width="180" height="3"/><rect x="42" y="-36" width="18" height="3" fill="url(#d50_e8b53e)"/><rect x="240" y="-36" width="18" height="3" fill="url(#d50_e8b53e)"/><rect x="96" y="-27" width="81" height="3" opacity=".5"/></g><g fill="#e8b53e" opacity="0.5"><rect x="456" y="-60" width="150" height="3"/><rect x="438" y="-60" width="18" height="3" fill="url(#d50_e8b53e)"/><rect x="606" y="-60" width="18" height="3" fill="url(#d50_e8b53e)"/><rect x="486" y="-51" width="68" height="3" opacity=".5"/></g><g fill="#e8b53e" opacity="0.75"><rect x="96" y="66" width="300" height="3"/><rect x="78" y="66" width="18" height="3" fill="url(#d50_e8b53e)"/><rect x="396" y="66" width="18" height="3" fill="url(#d50_e8b53e)"/><rect x="156" y="75" width="135" height="3" opacity=".5"/></g><g fill="#e8b53e" opacity="0.7"><rect x="672" y="36" width="330" height="3"/><rect x="654" y="36" width="18" height="3" fill="url(#d50_e8b53e)"/><rect x="1002" y="36" width="18" height="3" fill="url(#d50_e8b53e)"/><rect x="738" y="45" width="148" height="3" opacity=".5"/></g><g fill="#e8b53e" opacity="0.65"><rect x="228" y="138" width="186" height="3"/><rect x="210" y="138" width="18" height="3" fill="url(#d50_e8b53e)"/><rect x="414" y="138" width="18" height="3" fill="url(#d50_e8b53e)"/><rect x="265" y="147" width="84" height="3" opacity=".5"/></g><g fill="#e8b53e" opacity="0.6"><rect x="708" y="204" width="264" height="3"/><rect x="690" y="204" width="18" height="3" fill="url(#d50_e8b53e)"/><rect x="972" y="204" width="18" height="3" fill="url(#d50_e8b53e)"/><rect x="761" y="213" width="119" height="3" opacity=".5"/></g><g fill="#f0c75a" opacity="0.6"><rect x="60" y="294" width="210" height="3"/><rect x="42" y="294" width="18" height="3" fill="url(#d50_f0c75a)"/><rect x="270" y="294" width="18" height="3" fill="url(#d50_f0c75a)"/><rect x="102" y="303" width="94" height="3" opacity=".5"/></g><g fill="#f0c75a" opacity="0.5"><rect x="30" y="372" width="150" height="3"/><rect x="12" y="372" width="18" height="3" fill="url(#d50_f0c75a)"/><rect x="180" y="372" width="18" height="3" fill="url(#d50_f0c75a)"/><rect x="60" y="381" width="68" height="3" opacity=".5"/></g><g fill="#f0c75a" opacity="0.55"><rect x="846" y="324" width="180" height="3"/><rect x="828" y="324" width="18" height="3" fill="url(#d50_f0c75a)"/><rect x="1026" y="324" width="18" height="3" fill="url(#d50_f0c75a)"/><rect x="882" y="333" width="81" height="3" opacity=".5"/></g><g fill="#f0c75a" opacity="0.5"><rect x="612" y="288" width="126" height="3"/><rect x="594" y="288" width="18" height="3" fill="url(#d50_f0c75a)"/><rect x="738" y="288" width="18" height="3" fill="url(#d50_f0c75a)"/><rect x="637" y="297" width="57" height="3" opacity=".5"/></g><g fill="#f6d98a" opacity="0.55"><rect x="330" y="330" width="120" height="3"/><rect x="312" y="330" width="18" height="3" fill="url(#d50_f6d98a)"/><rect x="450" y="330" width="18" height="3" fill="url(#d50_f6d98a)"/><rect x="354" y="339" width="54" height="3" opacity=".5"/></g></g><g clip-path="url(#sky)" shape-rendering="crispEdges"><path d="M492 258L492 264L414 264L414 270L372 270L372 276L342 276L342 282L312 282L312 288L288 288L288 294L270 294L270 300L252 300L252 306L234 306L234 312L216 312L216 318L198 318L198 324L186 324L186 330L174 330L174 336L162 336L162 342L144 342L144 348L138 348L138 354L126 354L126 360L114 360L114 366L102 366L102 372L96 372L96 378L84 378L84 384L78 384L78 390L66 390L66 396L60 396L60 402L54 402L54 408L48 408L48 414L42 414L42 420L30 420L30 426L24 426L24 432L18 432L18 438L12 438L12 444L12 444L12 450L6 450L6 456L0 456L0 462L-6 462L-6 468L-12 468L-12 474L-12 474L-12 480L-18 480L-18 486L-24 486L-24 492L-24 492L-24 498L-30 498L-30 504L-30 504L-30 510L-36 510L-36 516L-36 516L-36 522L-42 522L-42 528L-42 528L-42 534L-48 534L-48 540L-48 540L-48 546L-48 546L-48 552L-54 552L-54 558L-54 558L-54 564L-54 564L-54 570L-54 570L-54 576L-60 576L-60 582L-60 582L-60 588L-60 588L-60 594L-60 594L-60 600L-60 600L-60 606L-60 606L-60 612L1128 612L1128 606L1128 606L1128 600L1128 600L1128 594L1128 594L1128 588L1128 588L1128 582L1128 582L1128 576L1122 576L1122 570L1122 570L1122 564L1122 564L1122 558L1122 558L1122 552L1116 552L1116 546L1116 546L1116 540L1116 540L1116 534L1110 534L1110 528L1110 528L1110 522L1104 522L1104 516L1104 516L1104 510L1098 510L1098 504L1098 504L1098 498L1092 498L1092 492L1092 492L1092 486L1086 486L1086 480L1080 480L1080 474L1080 474L1080 468L1074 468L1074 462L1068 462L1068 456L1062 456L1062 450L1056 450L1056 444L1056 444L1056 438L1050 438L1050 432L1044 432L1044 426L1038 426L1038 420L1026 420L1026 414L1020 414L1020 408L1014 408L1014 402L1008 402L1008 396L1002 396L1002 390L990 390L990 384L984 384L984 378L972 378L972 372L966 372L966 366L954 366L954 360L942 360L942 354L930 354L930 348L924 348L924 342L906 342L906 336L894 336L894 330L882 330L882 324L870 324L870 318L852 318L852 312L834 312L834 306L816 306L816 300L798 300L798 294L780 294L780 288L756 288L756 282L726 282L726 276L696 276L696 270L654 270L654 264L576 264L576 258z" fill="url(#d25_a62218)"/><path d="M438 270L438 276L390 276L390 282L354 282L354 288L324 288L324 294L300 294L300 300L276 300L276 306L258 306L258 312L240 312L240 318L222 318L222 324L210 324L210 330L192 330L192 336L180 336L180 342L168 342L168 348L156 348L156 354L144 354L144 360L132 360L132 366L120 366L120 372L114 372L114 378L102 378L102 384L96 384L96 390L84 390L84 396L78 396L78 402L72 402L72 408L60 408L60 414L54 414L54 420L48 420L48 426L42 426L42 432L36 432L36 438L30 438L30 444L24 444L24 450L18 450L18 456L12 456L12 462L6 462L6 468L6 468L6 474L0 474L0 480L-6 480L-6 486L-12 486L-12 492L-12 492L-12 498L-18 498L-18 504L-18 504L-18 510L-24 510L-24 516L-24 516L-24 522L-30 522L-30 528L-30 528L-30 534L-36 534L-36 540L-36 540L-36 546L-36 546L-36 552L-42 552L-42 558L-42 558L-42 564L-42 564L-42 570L-42 570L-42 576L-48 576L-48 582L-48 582L-48 588L-48 588L-48 594L-48 594L-48 600L-48 600L-48 606L-48 606L-48 612L1116 612L1116 606L1116 606L1116 600L1116 600L1116 594L1116 594L1116 588L1116 588L1116 582L1116 582L1116 576L1110 576L1110 570L1110 570L1110 564L1110 564L1110 558L1110 558L1110 552L1104 552L1104 546L1104 546L1104 540L1104 540L1104 534L1098 534L1098 528L1098 528L1098 522L1092 522L1092 516L1092 516L1092 510L1086 510L1086 504L1086 504L1086 498L1080 498L1080 492L1080 492L1080 486L1074 486L1074 480L1068 480L1068 474L1062 474L1062 468L1062 468L1062 462L1056 462L1056 456L1050 456L1050 450L1044 450L1044 444L1038 444L1038 438L1032 438L1032 432L1026 432L1026 426L1020 426L1020 420L1014 420L1014 414L1008 414L1008 408L996 408L996 402L990 402L990 396L984 396L984 390L972 390L972 384L966 384L966 378L954 378L954 372L948 372L948 366L936 366L936 360L924 360L924 354L912 354L912 348L900 348L900 342L888 342L888 336L876 336L876 330L858 330L858 324L846 324L846 318L828 318L828 312L810 312L810 306L792 306L792 300L768 300L768 294L744 294L744 288L714 288L714 282L678 282L678 276L630 276L630 270z" fill="url(#d50_a62218)"/><path d="M456 276L456 282L402 282L402 288L366 288L366 294L336 294L336 300L312 300L312 306L288 306L288 312L270 312L270 318L252 318L252 324L234 324L234 330L216 330L216 336L204 336L204 342L186 342L186 348L174 348L174 354L162 354L162 360L150 360L150 366L138 366L138 372L132 372L132 378L120 378L120 384L108 384L108 390L102 390L102 396L96 396L96 402L84 402L84 408L78 408L78 414L72 414L72 420L60 420L60 426L54 426L54 432L48 432L48 438L42 438L42 444L36 444L36 450L30 450L30 456L24 456L24 462L24 462L24 468L18 468L18 474L12 474L12 480L6 480L6 486L6 486L6 492L0 492L0 498L-6 498L-6 504L-6 504L-6 510L-12 510L-12 516L-12 516L-12 522L-18 522L-18 528L-18 528L-18 534L-24 534L-24 540L-24 540L-24 546L-24 546L-24 552L-30 552L-30 558L-30 558L-30 564L-30 564L-30 570L-30 570L-30 576L-36 576L-36 582L-36 582L-36 588L-36 588L-36 594L-36 594L-36 600L-36 600L-36 606L-36 606L-36 612L1104 612L1104 606L1104 606L1104 600L1104 600L1104 594L1104 594L1104 588L1104 588L1104 582L1104 582L1104 576L1098 576L1098 570L1098 570L1098 564L1098 564L1098 558L1098 558L1098 552L1092 552L1092 546L1092 546L1092 540L1092 540L1092 534L1086 534L1086 528L1086 528L1086 522L1080 522L1080 516L1080 516L1080 510L1074 510L1074 504L1074 504L1074 498L1068 498L1068 492L1062 492L1062 486L1062 486L1062 480L1056 480L1056 474L1050 474L1050 468L1044 468L1044 462L1044 462L1044 456L1038 456L1038 450L1032 450L1032 444L1026 444L1026 438L1020 438L1020 432L1014 432L1014 426L1008 426L1008 420L996 420L996 414L990 414L990 408L984 408L984 402L972 402L972 396L966 396L966 390L960 390L960 384L948 384L948 378L936 378L936 372L930 372L930 366L918 366L918 360L906 360L906 354L894 354L894 348L882 348L882 342L864 342L864 336L852 336L852 330L834 330L834 324L816 324L816 318L798 318L798 312L780 312L780 306L756 306L756 300L732 300L732 294L702 294L702 288L666 288L666 282L612 282L612 276z" fill="#a62218"/><path d="M492 306L492 312L426 312L426 318L384 318L384 324L354 324L354 330L330 330L330 336L312 336L312 342L288 342L288 348L270 348L270 354L258 354L258 360L240 360L240 366L228 366L228 372L216 372L216 378L204 378L204 384L192 384L192 390L180 390L180 396L168 396L168 402L162 402L162 408L150 408L150 414L144 414L144 420L132 420L132 426L126 426L126 432L120 432L120 438L114 438L114 444L108 444L108 450L102 450L102 456L96 456L96 462L90 462L90 468L84 468L84 474L78 474L78 480L72 480L72 486L66 486L66 492L66 492L66 498L60 498L60 504L54 504L54 510L54 510L54 516L48 516L48 522L48 522L48 528L42 528L42 534L42 534L42 540L36 540L36 546L36 546L36 552L36 552L36 558L30 558L30 564L30 564L30 570L30 570L30 576L30 576L30 582L24 582L24 588L24 588L24 594L24 594L24 600L24 600L24 606L24 606L24 612L1044 612L1044 606L1044 606L1044 600L1044 600L1044 594L1044 594L1044 588L1044 588L1044 582L1038 582L1038 576L1038 576L1038 570L1038 570L1038 564L1038 564L1038 558L1032 558L1032 552L1032 552L1032 546L1032 546L1032 540L1026 540L1026 534L1026 534L1026 528L1020 528L1020 522L1020 522L1020 516L1014 516L1014 510L1014 510L1014 504L1008 504L1008 498L1002 498L1002 492L1002 492L1002 486L996 486L996 480L990 480L990 474L984 474L984 468L978 468L978 462L972 462L972 456L966 456L966 450L960 450L960 444L954 444L954 438L948 438L948 432L942 432L942 426L936 426L936 420L924 420L924 414L918 414L918 408L906 408L906 402L900 402L900 396L888 396L888 390L876 390L876 384L864 384L864 378L852 378L852 372L840 372L840 366L828 366L828 360L810 360L810 354L798 354L798 348L780 348L780 342L756 342L756 336L738 336L738 330L714 330L714 324L684 324L684 318L642 318L642 312L576 312L576 306z" fill="url(#d25_b9391b)"/><path d="M444 318L444 324L402 324L402 330L366 330L366 336L342 336L342 342L318 342L318 348L300 348L300 354L282 354L282 360L264 360L264 366L252 366L252 372L234 372L234 378L222 378L222 384L210 384L210 390L198 390L198 396L186 396L186 402L180 402L180 408L168 408L168 414L162 414L162 420L150 420L150 426L144 426L144 432L132 432L132 438L126 438L126 444L120 444L120 450L114 450L114 456L108 456L108 462L102 462L102 468L96 468L96 474L90 474L90 480L84 480L84 486L84 486L84 492L78 492L78 498L72 498L72 504L66 504L66 510L66 510L66 516L60 516L60 522L60 522L60 528L54 528L54 534L54 534L54 540L48 540L48 546L48 546L48 552L48 552L48 558L42 558L42 564L42 564L42 570L42 570L42 576L42 576L42 582L36 582L36 588L36 588L36 594L36 594L36 600L36 600L36 606L36 606L36 612L1032 612L1032 606L1032 606L1032 600L1032 600L1032 594L1032 594L1032 588L1032 588L1032 582L1026 582L1026 576L1026 576L1026 570L1026 570L1026 564L1026 564L1026 558L1020 558L1020 552L1020 552L1020 546L1020 546L1020 540L1014 540L1014 534L1014 534L1014 528L1008 528L1008 522L1008 522L1008 516L1002 516L1002 510L1002 510L1002 504L996 504L996 498L990 498L990 492L984 492L984 486L984 486L984 480L978 480L978 474L972 474L972 468L966 468L966 462L960 462L960 456L954 456L954 450L948 450L948 444L942 444L942 438L936 438L936 432L924 432L924 426L918 426L918 420L906 420L906 414L900 414L900 408L888 408L888 402L882 402L882 396L870 396L870 390L858 390L858 384L846 384L846 378L834 378L834 372L816 372L816 366L804 366L804 360L786 360L786 354L768 354L768 348L750 348L750 342L726 342L726 336L702 336L702 330L666 330L666 324L624 324L624 318z" fill="url(#d50_b9391b)"/><path d="M462 324L462 330L414 330L414 336L378 336L378 342L354 342L354 348L330 348L330 354L306 354L306 360L288 360L288 366L276 366L276 372L258 372L258 378L246 378L246 384L228 384L228 390L216 390L216 396L204 396L204 402L198 402L198 408L186 408L186 414L174 414L174 420L168 420L168 426L156 426L156 432L150 432L150 438L144 438L144 444L138 444L138 450L126 450L126 456L120 456L120 462L114 462L114 468L108 468L108 474L102 474L102 480L102 480L102 486L96 486L96 492L90 492L90 498L84 498L84 504L84 504L84 510L78 510L78 516L72 516L72 522L72 522L72 528L66 528L66 534L66 534L66 540L60 540L60 546L60 546L60 552L60 552L60 558L54 558L54 564L54 564L54 570L54 570L54 576L54 576L54 582L48 582L48 588L48 588L48 594L48 594L48 600L48 600L48 606L48 606L48 612L1020 612L1020 606L1020 606L1020 600L1020 600L1020 594L1020 594L1020 588L1020 588L1020 582L1014 582L1014 576L1014 576L1014 570L1014 570L1014 564L1014 564L1014 558L1008 558L1008 552L1008 552L1008 546L1008 546L1008 540L1002 540L1002 534L1002 534L1002 528L996 528L996 522L996 522L996 516L990 516L990 510L984 510L984 504L984 504L984 498L978 498L978 492L972 492L972 486L966 486L966 480L966 480L966 474L960 474L960 468L954 468L954 462L948 462L948 456L942 456L942 450L930 450L930 444L924 444L924 438L918 438L918 432L912 432L912 426L900 426L900 420L894 420L894 414L882 414L882 408L870 408L870 402L864 402L864 396L852 396L852 390L840 390L840 384L822 384L822 378L810 378L810 372L792 372L792 366L780 366L780 360L762 360L762 354L738 354L738 348L714 348L714 342L690 342L690 336L654 336L654 330L606 330L606 324z" fill="#b9391b"/><path d="M498 354L498 360L432 360L432 366L396 366L396 372L372 372L372 378L348 378L348 384L330 384L330 390L312 390L312 396L294 396L294 402L282 402L282 408L264 408L264 414L252 414L252 420L240 420L240 426L234 426L234 432L222 432L222 438L210 438L210 444L204 444L204 450L198 450L198 456L186 456L186 462L180 462L180 468L174 468L174 474L168 474L168 480L162 480L162 486L156 486L156 492L150 492L150 498L144 498L144 504L138 504L138 510L138 510L138 516L132 516L132 522L126 522L126 528L126 528L126 534L120 534L120 540L120 540L120 546L114 546L114 552L114 552L114 558L108 558L108 564L108 564L108 570L108 570L108 576L108 576L108 582L102 582L102 588L102 588L102 594L102 594L102 600L102 600L102 606L102 606L102 612L966 612L966 606L966 606L966 600L966 600L966 594L966 594L966 588L966 588L966 582L960 582L960 576L960 576L960 570L960 570L960 564L960 564L960 558L954 558L954 552L954 552L954 546L948 546L948 540L948 540L948 534L942 534L942 528L942 528L942 522L936 522L936 516L930 516L930 510L930 510L930 504L924 504L924 498L918 498L918 492L912 492L912 486L906 486L906 480L900 480L900 474L894 474L894 468L888 468L888 462L882 462L882 456L870 456L870 450L864 450L864 444L858 444L858 438L846 438L846 432L834 432L834 426L828 426L828 420L816 420L816 414L804 414L804 408L786 408L786 402L774 402L774 396L756 396L756 390L738 390L738 384L720 384L720 378L696 378L696 372L672 372L672 366L636 366L636 360L570 360L570 354z" fill="url(#d25_cd5f1f)"/><path d="M450 366L450 372L408 372L408 378L384 378L384 384L360 384L360 390L336 390L336 396L318 396L318 402L300 402L300 408L288 408L288 414L276 414L276 420L264 420L264 426L252 426L252 432L240 432L240 438L228 438L228 444L222 444L222 450L210 450L210 456L204 456L204 462L198 462L198 468L186 468L186 474L180 474L180 480L174 480L174 486L168 486L168 492L162 492L162 498L156 498L156 504L156 504L156 510L150 510L150 516L144 516L144 522L138 522L138 528L138 528L138 534L132 534L132 540L132 540L132 546L126 546L126 552L126 552L126 558L120 558L120 564L120 564L120 570L120 570L120 576L120 576L120 582L114 582L114 588L114 588L114 594L114 594L114 600L114 600L114 606L114 606L114 612L954 612L954 606L954 606L954 600L954 600L954 594L954 594L954 588L954 588L954 582L948 582L948 576L948 576L948 570L948 570L948 564L948 564L948 558L942 558L942 552L942 552L942 546L936 546L936 540L936 540L936 534L930 534L930 528L930 528L930 522L924 522L924 516L918 516L918 510L912 510L912 504L912 504L912 498L906 498L906 492L900 492L900 486L894 486L894 480L888 480L888 474L882 474L882 468L870 468L870 462L864 462L864 456L858 456L858 450L846 450L846 444L840 444L840 438L828 438L828 432L816 432L816 426L804 426L804 420L792 420L792 414L780 414L780 408L768 408L768 402L750 402L750 396L732 396L732 390L708 390L708 384L684 384L684 378L660 378L660 372L618 372L618 366z" fill="url(#d50_cd5f1f)"/><path d="M468 372L468 378L426 378L426 384L390 384L390 390L366 390L366 396L348 396L348 402L330 402L330 408L312 408L312 414L294 414L294 420L282 420L282 426L270 426L270 432L258 432L258 438L246 438L246 444L240 444L240 450L228 450L228 456L222 456L222 462L210 462L210 468L204 468L204 474L198 474L198 480L192 480L192 486L186 486L186 492L180 492L180 498L174 498L174 504L168 504L168 510L162 510L162 516L156 516L156 522L156 522L156 528L150 528L150 534L144 534L144 540L144 540L144 546L138 546L138 552L138 552L138 558L138 558L138 564L132 564L132 570L132 570L132 576L132 576L132 582L126 582L126 588L126 588L126 594L126 594L126 600L126 600L126 606L126 606L126 612L942 612L942 606L942 606L942 600L942 600L942 594L942 594L942 588L942 588L942 582L936 582L936 576L936 576L936 570L936 570L936 564L930 564L930 558L930 558L930 552L930 552L930 546L924 546L924 540L924 540L924 534L918 534L918 528L912 528L912 522L912 522L912 516L906 516L906 510L900 510L900 504L894 504L894 498L888 498L888 492L882 492L882 486L876 486L876 480L870 480L870 474L864 474L864 468L858 468L858 462L846 462L846 456L840 456L840 450L828 450L828 444L822 444L822 438L810 438L810 432L798 432L798 426L786 426L786 420L774 420L774 414L756 414L756 408L738 408L738 402L720 402L720 396L702 396L702 390L678 390L678 384L642 384L642 378L600 378L600 372z" fill="#cd5f1f"/><path d="M456 402L456 408L420 408L420 414L390 414L390 420L372 420L372 426L354 426L354 432L336 432L336 438L318 438L318 444L306 444L306 450L294 450L294 456L282 456L282 462L276 462L276 468L264 468L264 474L252 474L252 480L246 480L246 486L240 486L240 492L234 492L234 498L228 498L228 504L222 504L222 510L216 510L216 516L210 516L210 522L204 522L204 528L198 528L198 534L198 534L198 540L192 540L192 546L186 546L186 552L186 552L186 558L180 558L180 564L180 564L180 570L180 570L180 576L174 576L174 582L174 582L174 588L174 588L174 594L174 594L174 600L174 600L174 606L174 606L174 612L894 612L894 606L894 606L894 600L894 600L894 594L894 594L894 588L894 588L894 582L894 582L894 576L888 576L888 570L888 570L888 564L888 564L888 558L882 558L882 552L882 552L882 546L876 546L876 540L870 540L870 534L870 534L870 528L864 528L864 522L858 522L858 516L852 516L852 510L846 510L846 504L840 504L840 498L834 498L834 492L828 492L828 486L822 486L822 480L816 480L816 474L804 474L804 468L792 468L792 462L786 462L786 456L774 456L774 450L762 450L762 444L750 444L750 438L732 438L732 432L714 432L714 426L696 426L696 420L678 420L678 414L648 414L648 408L612 408L612 402z" fill="url(#d25_de8a27)"/><path d="M474 408L474 414L432 414L432 420L402 420L402 426L378 426L378 432L360 432L360 438L342 438L342 444L330 444L330 450L312 450L312 456L300 456L300 462L294 462L294 468L282 468L282 474L270 474L270 480L264 480L264 486L252 486L252 492L246 492L246 498L240 498L240 504L234 504L234 510L228 510L228 516L222 516L222 522L216 522L216 528L210 528L210 534L210 534L210 540L204 540L204 546L204 546L204 552L198 552L198 558L198 558L198 564L192 564L192 570L192 570L192 576L186 576L186 582L186 582L186 588L186 588L186 594L186 594L186 600L186 600L186 606L186 606L186 612L882 612L882 606L882 606L882 600L882 600L882 594L882 594L882 588L882 588L882 582L882 582L882 576L876 576L876 570L876 570L876 564L870 564L870 558L870 558L870 552L864 552L864 546L864 546L864 540L858 540L858 534L858 534L858 528L852 528L852 522L846 522L846 516L840 516L840 510L834 510L834 504L828 504L828 498L822 498L822 492L816 492L816 486L804 486L804 480L798 480L798 474L786 474L786 468L774 468L774 462L768 462L768 456L756 456L756 450L738 450L738 444L726 444L726 438L708 438L708 432L690 432L690 426L666 426L666 420L636 420L636 414L594 414L594 408z" fill="url(#d50_de8a27)"/><path d="M498 414L498 420L444 420L444 426L414 426L414 432L390 432L390 438L366 438L366 444L354 444L354 450L336 450L336 456L324 456L324 462L312 462L312 468L300 468L300 474L288 474L288 480L282 480L282 486L270 486L270 492L264 492L264 498L258 498L258 504L246 504L246 510L240 510L240 516L234 516L234 522L234 522L234 528L228 528L228 534L222 534L222 540L216 540L216 546L216 546L216 552L210 552L210 558L210 558L210 564L204 564L204 570L204 570L204 576L198 576L198 582L198 582L198 588L198 588L198 594L198 594L198 600L198 600L198 606L198 606L198 612L870 612L870 606L870 606L870 600L870 600L870 594L870 594L870 588L870 588L870 582L870 582L870 576L864 576L864 570L864 570L864 564L858 564L858 558L858 558L858 552L852 552L852 546L852 546L852 540L846 540L846 534L840 534L840 528L834 528L834 522L834 522L834 516L828 516L828 510L822 510L822 504L810 504L810 498L804 498L804 492L798 492L798 486L786 486L786 480L780 480L780 474L768 474L768 468L756 468L756 462L744 462L744 456L732 456L732 450L714 450L714 444L702 444L702 438L678 438L678 432L654 432L654 426L624 426L624 420L570 420L570 414z" fill="#de8a27"/><path d="M504 438L504 444L450 444L450 450L420 450L420 456L396 456L396 462L378 462L378 468L366 468L366 474L348 474L348 480L336 480L336 486L330 486L330 492L318 492L318 498L306 498L306 504L300 504L300 510L294 510L294 516L282 516L282 522L276 522L276 528L270 528L270 534L270 534L270 540L264 540L264 546L258 546L258 552L252 552L252 558L252 558L252 564L246 564L246 570L246 570L246 576L246 576L246 582L240 582L240 588L240 588L240 594L240 594L240 600L240 600L240 606L240 606L240 612L828 612L828 606L828 606L828 600L828 600L828 594L828 594L828 588L828 588L828 582L822 582L822 576L822 576L822 570L822 570L822 564L816 564L816 558L816 558L816 552L810 552L810 546L804 546L804 540L798 540L798 534L798 534L798 528L792 528L792 522L786 522L786 516L774 516L774 510L768 510L768 504L762 504L762 498L750 498L750 492L738 492L738 486L732 486L732 480L720 480L720 474L702 474L702 468L690 468L690 462L672 462L672 456L648 456L648 450L618 450L618 444L564 444L564 438z" fill="url(#d25_ebb23f)"/><path d="M462 450L462 456L432 456L432 462L408 462L408 468L390 468L390 474L372 474L372 480L360 480L360 486L348 486L348 492L336 492L336 498L324 498L324 504L318 504L318 510L306 510L306 516L300 516L300 522L294 522L294 528L288 528L288 534L282 534L282 540L276 540L276 546L270 546L270 552L270 552L270 558L264 558L264 564L258 564L258 570L258 570L258 576L258 576L258 582L252 582L252 588L252 588L252 594L252 594L252 600L252 600L252 606L252 606L252 612L816 612L816 606L816 606L816 600L816 600L816 594L816 594L816 588L816 588L816 582L810 582L810 576L810 576L810 570L810 570L810 564L804 564L804 558L798 558L798 552L798 552L798 546L792 546L792 540L786 540L786 534L780 534L780 528L774 528L774 522L768 522L768 516L762 516L762 510L750 510L750 504L744 504L744 498L732 498L732 492L720 492L720 486L708 486L708 480L696 480L696 474L678 474L678 468L660 468L660 462L636 462L636 456L606 456L606 450z" fill="url(#d50_ebb23f)"/><path d="M480 456L480 462L444 462L444 468L420 468L420 474L396 474L396 480L384 480L384 486L366 486L366 492L354 492L354 498L342 498L342 504L330 504L330 510L324 510L324 516L318 516L318 522L306 522L306 528L300 528L300 534L294 534L294 540L288 540L288 546L288 546L288 552L282 552L282 558L276 558L276 564L276 564L276 570L270 570L270 576L270 576L270 582L264 582L264 588L264 588L264 594L264 594L264 600L264 600L264 606L264 606L264 612L804 612L804 606L804 606L804 600L804 600L804 594L804 594L804 588L804 588L804 582L798 582L798 576L798 576L798 570L792 570L792 564L792 564L792 558L786 558L786 552L780 552L780 546L780 546L780 540L774 540L774 534L768 534L768 528L762 528L762 522L750 522L750 516L744 516L744 510L738 510L738 504L726 504L726 498L714 498L714 492L702 492L702 486L684 486L684 480L672 480L672 474L648 474L648 468L624 468L624 462L588 462L588 456z" fill="#ebb23f"/><path d="M504 474L504 480L462 480L462 486L432 486L432 492L414 492L414 498L396 498L396 504L384 504L384 510L372 510L372 516L360 516L360 522L354 522L354 528L342 528L342 534L336 534L336 540L330 540L330 546L324 546L324 552L318 552L318 558L318 558L318 564L312 564L312 570L306 570L306 576L306 576L306 582L300 582L300 588L300 588L300 594L300 594L300 600L300 600L300 606L300 606L300 612L768 612L768 606L768 606L768 600L768 600L768 594L768 594L768 588L768 588L768 582L762 582L762 576L762 576L762 570L756 570L756 564L750 564L750 558L750 558L750 552L744 552L744 546L738 546L738 540L732 540L732 534L726 534L726 528L714 528L714 522L708 522L708 516L696 516L696 510L684 510L684 504L672 504L672 498L654 498L654 492L636 492L636 486L606 486L606 480L564 480L564 474z" fill="url(#d25_f3d27a)"/><path d="M474 486L474 492L444 492L444 498L420 498L420 504L408 504L408 510L390 510L390 516L378 516L378 522L372 522L372 528L360 528L360 534L354 534L354 540L348 540L348 546L342 546L342 552L336 552L336 558L330 558L330 564L324 564L324 570L318 570L318 576L318 576L318 582L318 582L318 588L312 588L312 594L312 594L312 600L312 600L312 606L312 606L312 612L756 612L756 606L756 606L756 600L756 600L756 594L756 594L756 588L750 588L750 582L750 582L750 576L750 576L750 570L744 570L744 564L738 564L738 558L732 558L732 552L726 552L726 546L720 546L720 540L714 540L714 534L708 534L708 528L696 528L696 522L690 522L690 516L678 516L678 510L660 510L660 504L648 504L648 498L624 498L624 492L594 492L594 486z" fill="url(#d50_f3d27a)"/><path d="M486 492L486 498L456 498L456 504L432 504L432 510L414 510L414 516L402 516L402 522L390 522L390 528L378 528L378 534L366 534L366 540L360 540L360 546L354 546L354 552L348 552L348 558L342 558L342 564L336 564L336 570L336 570L336 576L330 576L330 582L330 582L330 588L324 588L324 594L324 594L324 600L324 600L324 606L324 606L324 612L744 612L744 606L744 606L744 600L744 600L744 594L744 594L744 588L738 588L738 582L738 582L738 576L732 576L732 570L732 570L732 564L726 564L726 558L720 558L720 552L714 552L714 546L708 546L708 540L702 540L702 534L690 534L690 528L678 528L678 522L666 522L666 516L654 516L654 510L636 510L636 504L612 504L612 498L582 498L582 492z" fill="#f3d27a"/></g><clipPath id="sunclip"><path d="M504 462L504 468L480 468L480 474L468 474L468 480L456 480L456 486L450 486L450 492L438 492L438 498L432 498L432 504L426 504L426 510L420 510L420 516L414 516L414 522L414 522L414 528L408 528L408 534L402 534L402 540L402 540L402 546L396 546L396 552L396 552L396 558L390 558L390 564L390 564L390 570L390 570L390 576L390 576L390 582L384 582L384 588L384 588L384 594L384 594L384 600L384 600L384 606L384 606L384 612L684 612L684 606L684 606L684 600L684 600L684 594L684 594L684 588L684 588L684 582L678 582L678 576L678 576L678 570L678 570L678 564L678 564L678 558L672 558L672 552L672 552L672 546L666 546L666 540L666 540L666 534L660 534L660 528L654 528L654 522L654 522L654 516L648 516L648 510L642 510L642 504L636 504L636 498L630 498L630 492L618 492L618 486L612 486L612 480L600 480L600 474L588 474L588 468L564 468L564 462z"/></clipPath><g shape-rendering="crispEdges"><path d="M504 462L504 468L480 468L480 474L468 474L468 480L456 480L456 486L450 486L450 492L438 492L438 498L432 498L432 504L426 504L426 510L420 510L420 516L414 516L414 522L414 522L414 528L408 528L408 534L402 534L402 540L402 540L402 546L396 546L396 552L396 552L396 558L390 558L390 564L390 564L390 570L390 570L390 576L390 576L390 582L384 582L384 588L384 588L384 594L384 594L384 600L384 600L384 606L384 606L384 612L684 612L684 606L684 606L684 600L684 600L684 594L684 594L684 588L684 588L684 582L678 582L678 576L678 576L678 570L678 570L678 564L678 564L678 558L672 558L672 552L672 552L672 546L666 546L666 540L666 540L666 534L660 534L660 528L654 528L654 522L654 522L654 516L648 516L648 510L642 510L642 504L636 504L636 498L630 498L630 492L618 492L618 486L612 486L612 480L600 480L600 474L588 474L588 468L564 468L564 462z" fill="#f9efd2"/><g clip-path="url(#sunclip)"><rect x="374" y="516" width="320" height="12" fill="url(#d25_f1dca4)"/><rect x="374" y="528" width="320" height="12" fill="url(#d50_f1dca4)"/><rect x="374" y="540" width="320" height="12" fill="url(#d75_f1dca4)"/><rect x="374" y="552" width="320" height="60" fill="#f1dca4"/><rect x="374" y="552" width="320" height="12" fill="url(#d25_eec878)"/><rect x="374" y="564" width="320" height="12" fill="url(#d50_eec878)"/><rect x="374" y="576" width="320" height="12" fill="url(#d75_eec878)"/><rect x="374" y="588" width="320" height="24" fill="#eec878"/></g></g><g fill="#4a0b12" shape-rendering="crispEdges" opacity=".9"><rect x="396" y="438" width="4" height="3"/><rect x="400" y="441" width="4" height="3"/><rect x="404" y="444" width="4" height="3"/><rect x="408" y="441" width="4" height="3"/><rect x="412" y="438" width="4" height="3"/><rect x="424" y="452" width="4" height="3"/><rect x="428" y="455" width="4" height="3"/><rect x="432" y="458" width="4" height="3"/><rect x="436" y="455" width="4" height="3"/><rect x="440" y="452" width="4" height="3"/><rect x="372" y="462" width="4" height="3"/><rect x="376" y="465" width="4" height="3"/><rect x="380" y="468" width="4" height="3"/><rect x="384" y="465" width="4" height="3"/><rect x="388" y="462" width="4" height="3"/><rect x="582" y="402" width="4" height="3"/><rect x="586" y="405" width="4" height="3"/><rect x="590" y="408" width="4" height="3"/><rect x="594" y="405" width="4" height="3"/><rect x="598" y="402" width="4" height="3"/><rect x="606" y="414" width="4" height="3"/><rect x="610" y="417" width="4" height="3"/><rect x="614" y="420" width="4" height="3"/><rect x="618" y="417" width="4" height="3"/><rect x="622" y="414" width="4" height="3"/></g><rect x="-12" y="564" width="1104" height="12" fill="url(#d25_f3d27a)" opacity=".42" shape-rendering="crispEdges"/><rect x="-12" y="576" width="1104" height="12" fill="url(#d50_f3d27a)" opacity=".42" shape-rendering="crispEdges"/><rect x="-12" y="588" width="1104" height="12" fill="url(#d75_f3d27a)" opacity=".42" shape-rendering="crispEdges"/><rect x="-12" y="600" width="1104" height="12" fill="#f3d27a" opacity=".42"/><use href="#arch"/></g><g id="worldr" transform="translate(0 1224) scale(1 -1)"><use href="#world"/></g><linearGradient id="veil" x1="0" y1="0" x2="0" y2="1"><stop offset="0.0000" stop-color="#5a0d14" stop-opacity="0.05"/><stop offset="0.0909" stop-color="#5a0d14" stop-opacity="0.05"/><stop offset="0.0909" stop-color="#5a0d14" stop-opacity="0.125"/><stop offset="0.1818" stop-color="#5a0d14" stop-opacity="0.125"/><stop offset="0.1818" stop-color="#5a0d14" stop-opacity="0.2"/><stop offset="0.2727" stop-color="#5a0d14" stop-opacity="0.2"/><stop offset="0.2727" stop-color="#5a0d14" stop-opacity="0.275"/><stop offset="0.3636" stop-color="#5a0d14" stop-opacity="0.275"/><stop offset="0.3636" stop-color="#5a0d14" stop-opacity="0.35"/><stop offset="0.4545" stop-color="#5a0d14" stop-opacity="0.35"/><stop offset="0.4545" stop-color="#5a0d14" stop-opacity="0.425"/><stop offset="0.5455" stop-color="#5a0d14" stop-opacity="0.425"/><stop offset="0.5455" stop-color="#5a0d14" stop-opacity="0.5"/><stop offset="0.6364" stop-color="#5a0d14" stop-opacity="0.5"/><stop offset="0.6364" stop-color="#5a0d14" stop-opacity="0.575"/><stop offset="0.7273" stop-color="#5a0d14" stop-opacity="0.575"/><stop offset="0.7273" stop-color="#5a0d14" stop-opacity="0.65"/><stop offset="0.8182" stop-color="#5a0d14" stop-opacity="0.65"/><stop offset="0.8182" stop-color="#5a0d14" stop-opacity="0.725"/><stop offset="0.9091" stop-color="#5a0d14" stop-opacity="0.725"/><stop offset="0.9091" stop-color="#5a0d14" stop-opacity="0.8"/><stop offset="1.0000" stop-color="#5a0d14" stop-opacity="0.8"/></linearGradient><pattern id="d25_ecd08c" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#ecd08c"><rect x="0" y="0" width="6" height="6"/></g></pattern><pattern id="d50_ecd08c" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#ecd08c"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/></g></pattern><pattern id="d75_ecd08c" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#ecd08c"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/><rect x="6" y="0" width="6" height="6"/></g></pattern><pattern id="d50_dcc48f" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#dcc48f"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/></g></pattern><pattern id="d25_5e0b12" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#5e0b12"><rect x="0" y="0" width="6" height="6"/></g></pattern><pattern id="d50_c9a965" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#c9a965"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/></g></pattern><pattern id="d25_600d14" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#600d14"><rect x="0" y="0" width="6" height="6"/></g></pattern><pattern id="d50_600d14" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#600d14"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/></g></pattern><pattern id="d75_600d14" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#600d14"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/><rect x="6" y="0" width="6" height="6"/></g></pattern><pattern id="d25_680c13" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#680c13"><rect x="0" y="0" width="6" height="6"/></g></pattern><pattern id="d50_680c13" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#680c13"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/></g></pattern><pattern id="d75_680c13" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#680c13"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/><rect x="6" y="0" width="6" height="6"/></g></pattern><pattern id="d25_730c13" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#730c13"><rect x="0" y="0" width="6" height="6"/></g></pattern><pattern id="d50_730c13" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#730c13"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/></g></pattern><pattern id="d75_730c13" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#730c13"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/><rect x="6" y="0" width="6" height="6"/></g></pattern><pattern id="d25_7f0e14" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#7f0e14"><rect x="0" y="0" width="6" height="6"/></g></pattern><pattern id="d50_7f0e14" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#7f0e14"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/></g></pattern><pattern id="d75_7f0e14" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#7f0e14"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/><rect x="6" y="0" width="6" height="6"/></g></pattern><pattern id="d25_8c1015" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#8c1015"><rect x="0" y="0" width="6" height="6"/></g></pattern><pattern id="d50_8c1015" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#8c1015"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/></g></pattern><pattern id="d75_8c1015" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#8c1015"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/><rect x="6" y="0" width="6" height="6"/></g></pattern><pattern id="d25_9a1316" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#9a1316"><rect x="0" y="0" width="6" height="6"/></g></pattern><pattern id="d50_9a1316" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#9a1316"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/></g></pattern><pattern id="d75_9a1316" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#9a1316"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/><rect x="6" y="0" width="6" height="6"/></g></pattern><pattern id="d25_a8231a" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#a8231a"><rect x="0" y="0" width="6" height="6"/></g></pattern><pattern id="d50_a8231a" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#a8231a"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/></g></pattern><pattern id="d75_a8231a" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#a8231a"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/><rect x="6" y="0" width="6" height="6"/></g></pattern><pattern id="d25_b93f1b" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#b93f1b"><rect x="0" y="0" width="6" height="6"/></g></pattern><pattern id="d50_b93f1b" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#b93f1b"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/></g></pattern><pattern id="d75_b93f1b" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#b93f1b"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/><rect x="6" y="0" width="6" height="6"/></g></pattern><pattern id="d25_cc651f" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#cc651f"><rect x="0" y="0" width="6" height="6"/></g></pattern><pattern id="d50_cc651f" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#cc651f"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/></g></pattern><pattern id="d75_cc651f" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#cc651f"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/><rect x="6" y="0" width="6" height="6"/></g></pattern><pattern id="d50_e8b53e" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#e8b53e"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/></g></pattern><pattern id="d50_f0c75a" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#f0c75a"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/></g></pattern><pattern id="d50_f6d98a" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#f6d98a"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/></g></pattern><pattern id="d25_a62218" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#a62218"><rect x="0" y="0" width="6" height="6"/></g></pattern><pattern id="d50_a62218" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#a62218"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/></g></pattern><pattern id="d25_b9391b" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#b9391b"><rect x="0" y="0" width="6" height="6"/></g></pattern><pattern id="d50_b9391b" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#b9391b"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/></g></pattern><pattern id="d25_cd5f1f" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#cd5f1f"><rect x="0" y="0" width="6" height="6"/></g></pattern><pattern id="d50_cd5f1f" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#cd5f1f"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/></g></pattern><pattern id="d25_de8a27" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#de8a27"><rect x="0" y="0" width="6" height="6"/></g></pattern><pattern id="d50_de8a27" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#de8a27"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/></g></pattern><pattern id="d25_ebb23f" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#ebb23f"><rect x="0" y="0" width="6" height="6"/></g></pattern><pattern id="d50_ebb23f" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#ebb23f"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/></g></pattern><pattern id="d25_f3d27a" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#f3d27a"><rect x="0" y="0" width="6" height="6"/></g></pattern><pattern id="d50_f3d27a" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#f3d27a"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/></g></pattern><pattern id="d25_f1dca4" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#f1dca4"><rect x="0" y="0" width="6" height="6"/></g></pattern><pattern id="d50_f1dca4" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#f1dca4"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/></g></pattern><pattern id="d75_f1dca4" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#f1dca4"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/><rect x="6" y="0" width="6" height="6"/></g></pattern><pattern id="d25_eec878" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#eec878"><rect x="0" y="0" width="6" height="6"/></g></pattern><pattern id="d50_eec878" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#eec878"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/></g></pattern><pattern id="d75_eec878" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#eec878"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/><rect x="6" y="0" width="6" height="6"/></g></pattern><pattern id="d75_f3d27a" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#f3d27a"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/><rect x="6" y="0" width="6" height="6"/></g></pattern><pattern id="d25_7d0e14" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#7d0e14"><rect x="0" y="0" width="6" height="6"/></g></pattern><pattern id="d50_7d0e14" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#7d0e14"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/></g></pattern><pattern id="d75_7d0e14" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#7d0e14"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/><rect x="6" y="0" width="6" height="6"/></g></pattern><pattern id="d25_6a0c13" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#6a0c13"><rect x="0" y="0" width="6" height="6"/></g></pattern><pattern id="d50_6a0c13" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#6a0c13"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/></g></pattern><pattern id="d75_6a0c13" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#6a0c13"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/><rect x="6" y="0" width="6" height="6"/></g></pattern><pattern id="d25_5a0d14" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#5a0d14"><rect x="0" y="0" width="6" height="6"/></g></pattern><pattern id="d50_5a0d14" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#5a0d14"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/></g></pattern><pattern id="d75_5a0d14" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#5a0d14"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/><rect x="6" y="0" width="6" height="6"/></g></pattern></defs><g transform="translate(0 204)"><use href="#world"/><rect x="-12" y="612" width="1104" height="268" fill="#8e1316"/><rect x="-12" y="630" width="1104" height="12" fill="url(#d25_7d0e14)"/><rect x="-12" y="642" width="1104" height="12" fill="url(#d50_7d0e14)"/><rect x="-12" y="654" width="1104" height="12" fill="url(#d75_7d0e14)"/><rect x="-12" y="666" width="1104" height="214" fill="#7d0e14"/><rect x="-12" y="702" width="1104" height="12" fill="url(#d25_6a0c13)"/><rect x="-12" y="714" width="1104" height="12" fill="url(#d50_6a0c13)"/><rect x="-12" y="726" width="1104" height="12" fill="url(#d75_6a0c13)"/><rect x="-12" y="738" width="1104" height="142" fill="#6a0c13"/><rect x="-12" y="774" width="1104" height="12" fill="url(#d25_5a0d14)"/><rect x="-12" y="786" width="1104" height="12" fill="url(#d50_5a0d14)"/><rect x="-12" y="798" width="1104" height="12" fill="url(#d75_5a0d14)"/><rect x="-12" y="810" width="1104" height="70" fill="#5a0d14"/><g shape-rendering="crispEdges"><g clip-path="url(#rs0)" opacity="0.74"><use href="#worldr" x="0"/></g><g clip-path="url(#rs1)" opacity="0.72"><use href="#worldr" x="0"/></g><g clip-path="url(#rs2)" opacity="0.7"><use href="#worldr" x="0"/></g><g clip-path="url(#rs3)" opacity="0.68"><use href="#worldr" x="-6"/></g><g clip-path="url(#rs4)" opacity="0.66"><use href="#worldr" x="0"/></g><g clip-path="url(#rs5)" opacity="0.64"><use href="#worldr" x="6"/></g><g clip-path="url(#rs6)" opacity="0.62"><use href="#worldr" x="0"/></g><g clip-path="url(#rs7)" opacity="0.6"><use href="#worldr" x="-6"/></g><g clip-path="url(#rs8)" opacity="0.58"><use href="#worldr" x="0"/></g><g clip-path="url(#rs9)" opacity="0.56"><use href="#worldr" x="6"/></g><g clip-path="url(#rs10)" opacity="0.54"><use href="#worldr" x="6"/></g><g clip-path="url(#rs11)" opacity="0.52"><use href="#worldr" x="-6"/></g><g clip-path="url(#rs12)" opacity="0.5"><use href="#worldr" x="-6"/></g><g clip-path="url(#rs13)" opacity="0.48"><use href="#worldr" x="6"/></g><g clip-path="url(#rs14)" opacity="0.46"><use href="#worldr" x="12"/></g><g clip-path="url(#rs15)" opacity="0.44"><use href="#worldr" x="0"/></g><g clip-path="url(#rs16)" opacity="0.42"><use href="#worldr" x="-12"/></g><g clip-path="url(#rs17)" opacity="0.4"><use href="#worldr" x="0"/></g><g clip-path="url(#rs18)" opacity="0.38"><use href="#worldr" x="12"/></g><g clip-path="url(#rs19)" opacity="0.36"><use href="#worldr" x="0"/></g><g clip-path="url(#rs20)" opacity="0.34"><use href="#worldr" x="-12"/></g><g clip-path="url(#rs21)" opacity="0.32"><use href="#worldr" x="-6"/></g></g><rect x="-12" y="612" width="1104" height="264" fill="url(#veil)"/><g shape-rendering="crispEdges"><rect x="450" y="630" width="156" height="3" fill="#f9efd2" opacity="0.60"/><rect x="474" y="654" width="126" height="3" fill="#f9efd2" opacity="0.55"/><rect x="474" y="678" width="102" height="3" fill="#f9efd2" opacity="0.50"/><rect x="498" y="702" width="84" height="3" fill="#f9efd2" opacity="0.45"/><rect x="498" y="726" width="66" height="3" fill="#f9efd2" opacity="0.40"/><rect x="510" y="750" width="54" height="3" fill="#f9efd2" opacity="0.35"/><rect x="510" y="774" width="42" height="3" fill="#f9efd2" opacity="0.30"/><rect x="522" y="798" width="30" height="3" fill="#f9efd2" opacity="0.25"/><rect x="516" y="822" width="24" height="3" fill="#f9efd2" opacity="0.20"/></g><g fill="#e8b53e" shape-rendering="crispEdges"><rect x="66" y="702" width="84" height="3" opacity="0.25"/><rect x="186" y="786" width="108" height="3" opacity="0.14"/><rect x="402" y="726" width="60" height="3" opacity="0.22"/><rect x="672" y="690" width="108" height="3" opacity="0.27"/><rect x="822" y="792" width="132" height="3" opacity="0.14"/><rect x="930" y="714" width="66" height="3" opacity="0.23"/><rect x="30" y="846" width="90" height="3" opacity="0.14"/><rect x="588" y="846" width="96" height="3" opacity="0.14"/></g></g></svg>`;

/* Landing message: the three phrases fade through one at a time, with matching segment indicators.
   With reduced motion the phrases stay visible together as one sentence and the indicators stay hidden. */
const HERO_PHRASES = ['Pick a stall.', 'Pick your meal.', 'Pick it up.'];
const HERO_DWELL_MS = 3200;
const REDUCED_MOTION = matchMedia('(prefers-reduced-motion: reduce)');

function startHeroMessage() {
  clearInterval(timers.hero);
  const box = $('tagline');
  if (!box) return;
  const lines = [...box.querySelectorAll('.tag-line')];
  const segs = [...box.querySelectorAll('.seg')];
  const rotate = !REDUCED_MOTION.matches;
  box.classList.toggle('is-rotating', rotate);
  if (!rotate) return;
  let i = 0;
  const paint = () => {
    lines.forEach((el, k) => { el.dataset.pos = (k - i + lines.length) % lines.length; });
    segs.forEach((el, k) => el.classList.toggle('is-on', k === i));
  };
  paint();
  timers.hero = setInterval(() => { i = (i + 1) % lines.length; paint(); }, HERO_DWELL_MS);
}
REDUCED_MOTION.onchange = () => { if (S.screen === 'home') startHeroMessage(); };

views.home = () => `<section class="screen welcome">
    <div class="welcome-panel">
      <div class="welcome-intro">
        <p class="kicker">Welcome to</p>
        <h1 aria-label="PUPick">PUP<span>ick</span></h1>
        <div class="tagline" id="tagline">
          <p class="sr-only">${HERO_PHRASES.join(' ')}</p>
          <p class="tag-stage" aria-hidden="true">${HERO_PHRASES.map(p => `<span class="tag-line">${p}</span>`).join(' ')}</p>
          <ol class="segs hero-segs" aria-hidden="true">${HERO_PHRASES.map(() => '<li class="seg"></li>').join('')}</ol>
        </div>
      </div>
      ${HERO_ART}
    </div>
    <div class="welcome-actions">
      <button class="btn-primary btn-lg" data-action="start">Start Ordering</button>
      <div class="row">
        <button class="btn-ghost" data-action="queue">View Queue</button>
        <button class="btn-ghost" data-action="help">How It Works</button>
      </div>
    </div>
  </section>`;

hooks.home = startHeroMessage;

/* ---------- Order tracking (QR view) ---------- */
/* One shared tracking view: opened by Home's View Queue and by the Complete screen's Track Your Order.
   Replace TRACKING_URL with the final order-tracking website; nothing else needs to change. */
const TRACKING_URL = 'https://pupick.example.com/track';
const QR_IDLE_S = 30;   // seconds without a tap before an unattended QR view closes itself

/* Minimal QR Code encoder (byte mode, error correction M, versions 1-40, auto mask). Returns a boolean grid. */
function qrEncode(text) {
  const ECC = [-1,10,16,26,18,24,16,18,22,22,26,30,22,22,24,24,28,28,26,26,26,26,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28];
  const BLK = [-1,1,1,1,2,2,4,4,4,5,5,5,8,9,9,10,10,11,13,14,16,17,17,18,20,21,23,25,26,28,29,31,33,35,37,38,40,43,45,47,49];
  const bytes = [...new TextEncoder().encode(text)];
  const rawModules = v => {
    let r = (16 * v + 128) * v + 64;
    if (v >= 2) { const n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if (v >= 7) r -= 36; }
    return r;
  };
  const dataWords = v => Math.floor(rawModules(v) / 8) - ECC[v] * BLK[v];

  let ver = 1;
  for (; ver <= 40; ver++) if (4 + (ver < 10 ? 8 : 16) + bytes.length * 8 <= dataWords(ver) * 8) break;
  if (ver > 40) throw new RangeError('Tracking URL is too long for a QR code');

  /* Data bits: mode, length, payload, terminator, padding */
  const bits = [];
  const put = (val, len) => { for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
  put(4, 4); put(bytes.length, ver < 10 ? 8 : 16); bytes.forEach(b => put(b, 8));
  put(0, Math.min(4, dataWords(ver) * 8 - bits.length));
  put(0, (8 - bits.length % 8) % 8);
  for (let pad = 0xEC; bits.length < dataWords(ver) * 8; pad ^= 0xEC ^ 0x11) put(pad, 8);
  const data = [];
  for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));

  /* Reed-Solomon error correction over GF(256) */
  const mul = (x, y) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11D); z ^= ((y >>> i) & 1) * x; } return z; };
  const eccLen = ECC[ver];
  const div = new Array(eccLen).fill(0); div[eccLen - 1] = 1;
  for (let i = 0, root = 1; i < eccLen; i++) {
    for (let j = 0; j < eccLen; j++) { div[j] = mul(div[j], root); if (j + 1 < eccLen) div[j] ^= div[j + 1]; }
    root = mul(root, 2);
  }
  const rs = block => {
    const out = new Array(eccLen).fill(0);
    for (const b of block) { const f = b ^ out.shift(); out.push(0); div.forEach((c, i) => { out[i] ^= mul(c, f); }); }
    return out;
  };

  const nBlocks = BLK[ver], raw = Math.floor(rawModules(ver) / 8);
  const nShort = nBlocks - raw % nBlocks, shortLen = Math.floor(raw / nBlocks);
  const blocks = [];
  for (let i = 0, k = 0; i < nBlocks; i++) {
    const d = data.slice(k, k + shortLen - eccLen + (i < nShort ? 0 : 1));
    k += d.length;
    const e = rs(d);
    if (i < nShort) d.push(0);
    blocks.push(d.concat(e));
  }
  const codewords = [];
  for (let i = 0; i < blocks[0].length; i++)
    blocks.forEach((b, j) => { if (i !== shortLen - eccLen || j >= nShort) codewords.push(b[i]); });

  /* Function patterns */
  const size = ver * 4 + 17;
  const grid = Array.from({ length: size }, () => new Array(size).fill(false));
  const fn = Array.from({ length: size }, () => new Array(size).fill(false));
  const setFn = (x, y, v) => { grid[y][x] = v; fn[y][x] = true; };
  for (let i = 0; i < size; i++) { setFn(6, i, i % 2 === 0); setFn(i, 6, i % 2 === 0); }
  [[3, 3], [size - 4, 3], [3, size - 4]].forEach(([cx, cy]) => {
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const d = Math.max(Math.abs(dx), Math.abs(dy)), x = cx + dx, y = cy + dy;
      if (x >= 0 && x < size && y >= 0 && y < size) setFn(x, y, d !== 2 && d !== 4);
    }
  });
  const nAlign = ver === 1 ? 0 : Math.floor(ver / 7) + 2;
  const pos = [];
  if (nAlign) {
    const step = ver === 32 ? 26 : Math.ceil((ver * 4 + 4) / (nAlign * 2 - 2)) * 2;
    pos.push(6);
    for (let p = size - 7; pos.length < nAlign; p -= step) pos.splice(1, 0, p);
  }
  pos.forEach((cy, i) => pos.forEach((cx, j) => {
    if ((i === 0 && j === 0) || (i === 0 && j === nAlign - 1) || (i === nAlign - 1 && j === 0)) return;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++)
      setFn(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  }));
  const drawFormat = mask => {
    const d = mask;                                   // error correction M = 00
    let r = d;
    for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
    const f = ((d << 10) | r) ^ 0x5412, bit = i => ((f >>> i) & 1) !== 0;
    for (let i = 0; i <= 5; i++) setFn(8, i, bit(i));
    setFn(8, 7, bit(6)); setFn(8, 8, bit(7)); setFn(7, 8, bit(8));
    for (let i = 9; i < 15; i++) setFn(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) setFn(size - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) setFn(8, size - 15 + i, bit(i));
    setFn(8, size - 8, true);
  };
  drawFormat(0);
  if (ver >= 7) {
    let r = ver;
    for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1F25);
    const v = (ver << 12) | r;
    for (let i = 0; i < 18; i++) {
      const on = ((v >>> i) & 1) !== 0, a = size - 11 + i % 3, b = Math.floor(i / 3);
      setFn(a, b, on); setFn(b, a, on);
    }
  }

  /* Data modules, zigzag */
  for (let i = 0, right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) for (let j = 0; j < 2; j++) {
      const x = right - j, y = ((right + 1) & 2) === 0 ? size - 1 - vert : vert;
      if (!fn[y][x] && i < codewords.length * 8) { grid[y][x] = ((codewords[i >>> 3] >>> (7 - (i & 7))) & 1) !== 0; i++; }
    }
  }

  /* Mask: apply each of the 8, keep the lowest penalty */
  const maskFns = [
    (x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, (x, y) => x % 3 === 0, (x, y) => (x + y) % 3 === 0,
    (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => x * y % 2 + x * y % 3 === 0,
    (x, y) => (x * y % 2 + x * y % 3) % 2 === 0, (x, y) => ((x + y) % 2 + x * y % 3) % 2 === 0
  ];
  const applyMask = m => { for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!fn[y][x] && maskFns[m](x, y)) grid[y][x] = !grid[y][x]; };
  const penalty = () => {
    let p = 0, dark = 0;
    const line = get => {
      let run = 1;
      for (let i = 1; i < size; i++) { if (get(i) === get(i - 1)) { run++; if (run === 5) p += 3; else if (run > 5) p++; } else run = 1; }
      const s = Array.from({ length: size }, (_, i) => (get(i) ? 1 : 0)).join('');
      for (const pat of ['10111010000', '00001011101']) for (let i = s.indexOf(pat); i >= 0; i = s.indexOf(pat, i + 1)) p += 40;
    };
    for (let k = 0; k < size; k++) { line(i => grid[k][i]); line(i => grid[i][k]); }
    for (let y = 0; y < size - 1; y++) for (let x = 0; x < size - 1; x++)
      if (grid[y][x] === grid[y][x + 1] && grid[y][x] === grid[y + 1][x] && grid[y][x] === grid[y + 1][x + 1]) p += 3;
    grid.forEach(row => row.forEach(c => { if (c) dark++; }));
    return p + (Math.ceil(Math.abs(dark * 20 - size * size * 10) / (size * size * 10)) - 1) * 10;
  };
  let best = 0, bestPenalty = Infinity;
  for (let m = 0; m < 8; m++) {
    applyMask(m); drawFormat(m);
    const p = penalty();
    if (p < bestPenalty) { best = m; bestPenalty = p; }
    applyMask(m);                                      // undo
  }
  applyMask(best); drawFormat(best);
  return grid;
}

/* QR as inline SVG with the standard 4-module quiet zone, drawn in text colour on white for scanner contrast */
function qrMarkup(text) {
  const grid = qrEncode(text), n = grid.length, q = 4;
  let d = '';
  grid.forEach((row, y) => {
    for (let x = 0; x < n; x++) {
      if (!row[x]) continue;
      let w = 1;
      while (x + w < n && row[x + w]) w++;
      d += `M${x + q} ${y + q}h${w}v1h-${w}z`;
      x += w - 1;
    }
  });
  return `<svg viewBox="0 0 ${n + q * 2} ${n + q * 2}" shape-rendering="crispEdges" aria-hidden="true" focusable="false">
    <rect width="100%" height="100%" style="fill:var(--color-surface)"/><path d="${d}" fill="currentColor"/></svg>`;
}

const isTrackingOpen = () => isModalOpen() && !!$('modal').querySelector('.qr-view');

/* The unattended-kiosk safety net: the QR view closes itself after QR_IDLE_S seconds without a tap */
function armTrackingTimeout() {
  clearTimeout(timers.qr);
  timers.qr = setTimeout(() => { if (isTrackingOpen()) closeModal(); }, QR_IDLE_S * 1000);
}

function openTracking() {
  showModal(`<div class="mhead"><h2>Track Your Order</h2>${closeBtn()}</div>
    <div class="modal-body scroll qr-view">
      <div class="qr-code" role="img" aria-label="QR code that opens the PUPick order tracking website">${qrMarkup(TRACKING_URL)}</div>
      <p class="qr-instruction">Scan the QR code with your phone to track your order.</p>
      <p class="muted">No phone? Ask a staff member nearby.</p>
    </div>${footClose}`);
  armTrackingTimeout();
}

document.addEventListener('pointerdown', () => { if (isTrackingOpen()) armTrackingTimeout(); }, true);

Object.assign(ACTIONS, {
  start: () => go('stalls'),
  queue: openTracking,
  help: () => showModal(`<div class="mhead"><h2>How It Works</h2>${closeBtn()}</div>
    <div class="modal-body scroll">
      <ol class="modal-list"><li><b>Pick a stall.</b> Tap Start Ordering, then choose a stall.</li><li><b>Pick your meal.</b> Add items to your order and confirm it.</li><li><b>Pick it up.</b> Pay at the stall with your order number, then collect your food.</li></ol>
      <p class="muted">Need help? Ask a staff member nearby.</p>
    </div>${footClose}`)
});

/* ==================== SCREEN: STALLS ==================== */
/* Step 1: search field, category chips and the stall grid. Owns S.q / S.chip and the stall-switch confirmation
   (the dialog itself is the shared confirmDialog). */

views.stalls = () => `<section class="screen">
  ${screenHead({ title: 'Choose a Stall', lede: 'Search for a dish or choose a stall to see its menu.', back: 'to-home', step: stepLabel(1) })}
  <div class="toolbar">
    <label class="search">${ic.search}<input id="q" type="search" value="${esc(S.q)}" placeholder="Search stalls or dishes..." aria-label="Search stalls or dishes"></label>
    <button class="btn-quiet" data-action="clear-filters">Clear Filters</button>
  </div>
  <div class="chips" role="group" aria-label="Stall Categories">
    ${DATA.chips.map(c => `<button class="chip" data-action="chip" data-v="${c}" aria-pressed="${c === S.chip}">${c}</button>`).join('')}
  </div>
  <div id="stallGrid" class="scroll bleed"></div>
</section>`;

/* Reflects S.chip on the chip buttons in place (no re-render), like the menu's category buttons */
function syncChips() {
  document.querySelectorAll('.chip').forEach(c => c.setAttribute('aria-pressed', c.dataset.v === S.chip));
}

function renderStalls() {
  const q = S.q.trim().toLowerCase();
  const matchesQuery = s =>
    !q ||
    s.name.toLowerCase().includes(q) ||
    s.cat.toLowerCase().includes(q) ||
    (q.length > 2 && DATA.items.some(i => i.name.toLowerCase().includes(q)));
  const list = DATA.stalls.filter(s => (S.chip === 'All' || s.cat === S.chip) && matchesQuery(s));

  $('stallGrid').innerHTML = list.length
    ? `<div class="stall-list">${list.map(s => `<article class="stall">
        <div class="ph" aria-hidden="true"><b>${s.id}</b></div>
        <div><h3>${s.name}</h3><div class="meta"><span class="muted">${s.cat}</span><span class="badge">${s.prep} min prep</span></div></div>
        <button class="btn-primary" data-action="stall" data-v="${s.id}" aria-label="View menu for ${s.name}">View Menu</button>
      </article>`).join('')}</div>`
    : `<div class="empty"><div class="em">${ic.search}</div><h3>No stalls found</h3><p>Try another search or clear the filters.</p></div>`;
  resetScroll($('stallGrid'));
}

hooks.stalls = renderStalls;

Object.assign(ACTIONS, {
  chip: v => { S.chip = v; syncChips(); renderStalls(); },
  'clear-filters': () => {
    S.q = '';
    S.chip = 'All';
    const q = $('q');
    if (q) q.value = '';
    syncChips();
    renderStalls();
  },
  stall: v => {
    const id = +v;
    if (S.cart.length && S.stall && S.stall !== id) {
      S.pendingStall = id;
      return confirmDialog('Switch Stall?', `Your cart contains items from ${esc(stallObj().name)}. Switching stalls will clear your cart.`, 'Switch Stall', 'switch-stall', 'Keep Order');
    }
    S.stall = id;
    go('menu');
  },
  'switch-stall': () => {
    S.cart = [];
    S.order = null;
    S.stall = S.pendingStall;
    closeModal();
    go('menu');
  }
});

document.addEventListener('input', e => {
  if (e.target.id === 'q') {
    S.q = e.target.value;
    renderStalls();
  }
});

/* ==================== SCREEN: MENU ==================== */
/* Step 2: category list and item grid for the chosen stall, plus the item picker modal and add-to-cart.
   Writes shared S.cart; the cart pill and toast it updates are shared systems. */

views.menu = () => {
  const s = stallObj();
  return `<section class="screen">
    ${screenHead({ title: esc(s.name), lede: `Estimated prep time: ${s.prep} min`, back: 'to-stalls', step: stepLabel(2) })}
    <div class="menu">
      <nav class="cats" aria-label="Menu categories">
        ${DATA.cats.map(c => `<button class="cat" data-action="cat" data-v="${c}" aria-pressed="${c === S.cat}">${c}</button>`).join('')}
      </nav>
      <div id="menuGrid" class="grid scroll pad-fab"></div>
    </div>
  </section>`;
};

/* Product image when the item has one (item.img); otherwise a neutral textured tile */
const tile = (i, cls = '') => `<div class="ph ${cls}" aria-hidden="true">${i.img ? `<img src="${esc(i.img)}" alt="">` : ic.dish}</div>`;

function renderMenu() {
  const list = DATA.items.filter(i => i.cat === S.cat);
  $('menuGrid').innerHTML = list.length
    ? list.map(i => `<article class="item">
        ${tile(i)}
        <div class="body">
          <h3>${i.name}</h3>
          <p class="muted">${i.desc}</p>
          <span class="price">${peso(i.price)}</span>
          <button class="btn-tonal btn-block" data-action="item" data-v="${i.id}" aria-label="${i.custom ? 'Customize' : 'Add'} ${i.name}">${i.custom ? 'Customize' : `${ic.plus} Add`}</button>
        </div>
      </article>`).join('')
    : '<div class="empty">No items available in this category.</div>';
  resetScroll($('menuGrid'));
}

hooks.menu = renderMenu;

/* ---------- Item picker modal ---------- */
function openItemModal(id) {
  const i = DATA.items.find(x => x.id === id);
  S.modal = { item: i, qty: 1, addons: new Set(), note: '', busy: false };
  showModal(`<div class="mhead"><h2>${i.name}</h2>${closeBtn('modal-close')}</div>
    <div class="modal-body scroll">
    ${tile(i, 'modal-ph')}
    <div class="modal-section item-info"><p class="muted">${i.desc}</p><p class="price">${peso(i.price)}</p></div>
    <div class="modal-section qty-row">
      <h3>Quantity</h3>
      <div class="step">
        <button data-action="mq-" aria-label="Decrease quantity">−</button>
        <output id="mq">1</output>
        <button data-action="mq+" aria-label="Increase quantity">+</button>
      </div>
    </div>
    <section class="modal-section">
      <h3>Add-ons <span class="muted">(optional)</span></h3>
      <div class="opts">${DATA.addons.map(a => `<label class="opt"><input type="checkbox" data-addon="${a.id}"><span>${a.name}</span><span>+₱${a.price}</span></label>`).join('')}</div>
    </section>
    <div class="modal-section field">
      <label for="note"><h3>Order Notes</h3></label>
      <textarea id="note" maxlength="120" placeholder="Add a note (optional)"></textarea>
    </div>
    </div>
    <div class="modal-foot"><button class="btn-secondary" data-action="modal-close">Cancel</button><button class="btn-primary" id="addBtn" data-action="add-cart"></button></div>`);
  updateModal();
}

function modalTotal() {
  const m = S.modal;
  const extras = addonsTotal(DATA.addons.filter(a => m.addons.has(a.id)));
  return (m.item.price + extras) * m.qty;
}

function updateModal() {
  $('mq').textContent = S.modal.qty;
  $('addBtn').textContent = `Add to Cart · ${peso(modalTotal())}`;
}

/* Re-applies item-modal selections after a confirm dialog replaced the modal markup */
function restoreModal() {
  const m = S.modal;
  if (!m?.item) return;
  m.addons.forEach(id => {
    const box = document.querySelector(`[data-addon="${id}"]`);
    if (box) box.checked = true;
  });
  $('note').value = m.note;
  updateModal();
}

/* Updates the cart pill's counter and replays the .bump animation on it */
function bumpCart() {
  const badge = $('cc');
  const count = calculateTotals().count;
  badge.textContent = count;
  $('cs').textContent = peso(calculateTotals().total);
  $('fab').setAttribute('aria-label', cartLabel(count));
  badge.classList.remove('bump');
  void badge.offsetWidth; // force reflow so the animation restarts
  badge.classList.add('bump');
}

function pushToCart(item, qty = 1, addons = [], note = '') {
  const key = item.id + addons.map(a => a.id).join() + note;
  const existing = S.cart.find(l => l.key === key);
  if (existing) existing.qty += qty;
  else S.cart.push({ uid: ++uid, key, id: item.id, name: item.name, price: item.price, qty, addons, note });
  bumpCart();
  toast(`${item.name} added to your cart`);
}

function addToCart() {
  const m = S.modal;
  if (!m || m.busy) return;
  m.busy = true;
  $('addBtn').disabled = true;
  closeModal();
  pushToCart(m.item, m.qty, DATA.addons.filter(a => m.addons.has(a.id)), $('note').value.trim());
}

/* Items without options skip the modal: one tap adds one, the pill bumps and a toast confirms (cart handles quantity) */
function startItem(id) {
  const i = DATA.items.find(x => x.id === id);
  if (i.custom) openItemModal(id);
  else pushToCart(i);
}

Object.assign(ACTIONS, {
  cat: v => {
    S.cat = v;
    document.querySelectorAll('.cat').forEach(c => c.setAttribute('aria-pressed', c.dataset.v === v));
    renderMenu();
  },
  item: startItem,
  'mq+': () => { S.modal.qty = Math.min(20, S.modal.qty + 1); updateModal(); },
  'mq-': () => { S.modal.qty = Math.max(1, S.modal.qty - 1); updateModal(); },
  'add-cart': addToCart,
  'modal-close': () => {
    const m = S.modal;
    if (m && (m.qty > 1 || m.addons.size || $('note').value.trim())) {
      confirmDialog('Discard Changes?', 'Your changes to this item will be lost.', 'Discard Changes', 'discard');
    } else {
      closeModal();
    }
  },
  discard: closeModal
});

document.addEventListener('change', e => {
  const addon = e.target.dataset.addon;
  if (!addon || !S.modal) return;
  if (e.target.checked) S.modal.addons.add(addon);
  else S.modal.addons.delete(addon);
  updateModal();
});

document.addEventListener('input', e => {
  if (e.target.id === 'note' && S.modal) S.modal.note = e.target.value;
});

/* ==================== SCREEN: CART ==================== */
/* Step 3: review the order, change quantities, remove items, confirm. Reads and edits shared S.cart. */

views.cart = () => `<section class="screen">
  ${screenHead({ title: 'Your Order', lede: 'Review your order before confirming.', back: S.stall ? 'to-menu' : 'to-stalls', step: stepLabel(3), ledeId: 'cartLede' })}
  <div id="cartView" class="split"></div>
</section>`;

function renderCart() {
  const t = calculateTotals();
  const s = stallObj();
  const wait = s ? s.prep : '5–10';

  const lines = S.cart.map(l => `<div class="line">
      <div class="ph" aria-hidden="true">${ic.dish}</div>
      <div class="line-info">
        <b>${esc(l.name)}</b>
        <div class="muted">${l.addons.map(a => esc(a.name)).join(', ') || 'No add-ons'}${l.note ? ` · “${esc(l.note)}”` : ''}</div>
        <div class="muted">${peso(l.price + addonsTotal(l.addons))} each</div>
      </div>
      <div class="step">
        <button data-action="dec" data-v="${l.uid}" aria-label="Decrease quantity">−</button>
        <output>${l.qty}</output>
        <button data-action="inc" data-v="${l.uid}" aria-label="Increase quantity">+</button>
      </div>
      <button class="btn-ghost btn-icon" data-action="remove" data-v="${l.uid}" aria-label="Remove ${esc(l.name)} from cart">${ic.close}</button>
    </div>`).join('');

  $('cartLede').textContent = S.cart.length
    ? `${t.count} item${t.count > 1 ? 's' : ''}${s ? ` from ${esc(s.name)}` : ''}. Review your order before confirming.`
    : 'Your cart is empty. Add an item from the menu.';

  const empty = `<div class="empty"><div class="em">${ic.cart}</div><h3>Your cart is empty</h3><p>Add an item from the menu to get started.</p></div>`;

  /* Only the item list scrolls (.cart-lines, once the order outgrows the screen). It is rebuilt on every
     change, so its scroll position is carried over instead of jumping back to the top. */
  const prevTop = $('cartView').querySelector('.cart-lines')?.scrollTop || 0;

  $('cartView').innerHTML = `<div class="card cart-items"><h2>Your Items</h2><div class="cart-lines scroll">${S.cart.length ? lines : empty}</div></div>
    <aside class="card cart-summary">
      <h2>Order Summary</h2>
      <dl>
        <div class="sum"><dt>Subtotal</dt><dd>${peso(t.subtotal)}</dd></div>
        <div class="sum"><dt>Estimated Preparation</dt><dd>${wait} min</dd></div>
      </dl>
      <p class="notice">You pay at the stall after you place your order.</p>
      <dl>
        <div class="sum tot"><dt>Total</dt><dd>${peso(t.total)}</dd></div>
      </dl>
    </aside>
    <div class="row actions">
      <button class="btn-secondary" data-action="to-menu">Back to Menu</button>
      <button class="btn-primary" data-action="confirm" ${S.cart.length ? '' : 'disabled'}>Confirm Order</button>
    </div>`;

  if (prevTop) $('cartView').querySelector('.cart-lines').scrollTo({ top: prevTop, behavior: 'instant' });
}

hooks.cart = renderCart;

function updateCartItem(id, delta) {
  const line = S.cart.find(l => l.uid === +id);
  if (!line) return;
  line.qty = Math.max(1, Math.min(20, line.qty + delta));
  renderCart();
}

function removeFromCart(id) {
  S.cart = S.cart.filter(l => l.uid !== +id);
  renderCart();
  toast('Item removed from your cart');
}

Object.assign(ACTIONS, {
  inc: v => updateCartItem(v, 1),
  dec: v => updateCartItem(v, -1),
  remove: v => {
    S.rm = v;
    confirmDialog('Remove Item?', 'This item will be removed from your order.', 'Remove Item', 'rm-yes', 'Keep Item');
  },
  'rm-yes': () => { removeFromCart(S.rm); closeModal(); },
  confirm: () => { if (S.cart.length) go('payment'); }
});

/* ==================== SCREEN: PAYMENT ==================== */
/* Step 4: the order total and the single Payment option. Continuing creates the order (S.order). */

views.payment = () => {
  const t = calculateTotals();
  return `<section class="screen">
  ${screenHead({ title: 'Payment', lede: 'Pay at the stall using your order number.', back: 'to-cart', step: stepLabel(4) })}
  <div class="stage">
    <div class="pay-total">
      <span class="fact-label">Total to Pay</span>
      <b class="fact-value is-amount">${peso(t.total)}</b>
    </div>
    <div class="pay">
      <button data-action="place-order">
        <span class="pay-icon" aria-hidden="true">${ic.cash}</span>
        <span class="pay-name">Pay at the Stall</span>
        <small>You’ll get an order number to pay with</small>
        <span class="pay-cta">Place Order</span>
      </button>
    </div>
    <div class="notice is-lg">
      <p>Payment is made at the stall.</p>
      <p>Use your order number when paying. You can pay with cash or scan the stall’s e-wallet QR code directly at the stall.</p>
    </div>
  </div>
</section>`;
};

/* Payment happens at the stall, never on the kiosk: the kiosk takes no payment and shows no payment QR code.
   Order number and time are assigned once per order; totals refresh if the cart changed before continuing. */
function placeOrder() {
  S.printStatus = null;
  const s = stallObj();
  S.order = {
    no: S.order ? S.order.no : ++orderSeq,
    stall: s.name,
    total: calculateTotals().total,
    wait: s.prep,
    time: S.order ? S.order.time : new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  };
  go('placed');
}

Object.assign(ACTIONS, {
  'place-order': placeOrder
});

/* ==================== SCREEN: ORDER PLACED ==================== */
/* "Payment at the Stall": order number, stall and total, plus Print Reference.
   Printing -> (error: retry) -> success goes straight to the Complete screen. */

views.placed = () => `<section class="screen is-centered">
  ${screenHead({ title: 'Payment at the Stall', lede: 'Use your order number at the stall to pay.', step: stepLabel(4), center: true })}
  <div class="confirm" id="payView"></div>
</section>`;

/* Printing -> (error: retry) -> success goes straight to the complete screen, which says to take the slip */
function simulatePrinting() {
  if (S.printStatus === 'printing') return;
  S.printStatus = 'printing';
  renderPay();
  timers.print = setTimeout(() => {
    if (Math.random() < .1) {
      S.printStatus = 'error';
      renderPay();
    } else {
      S.printStatus = null;
      finishOrder();
    }
  }, 2000);
}

/* Order-placed view: order number, stall, total and the reference slip */
function renderPay() {
  const view = $('payView');
  if (!view) return;
  const o = S.order;
  const p = S.printStatus;

  const info = `<div class="details is-single">
    <div><span>Order Number</span><b>#${o.no}</b></div>
    <div><span>Stall</span><b>${esc(o.stall)}</b></div>
    <div><span>Total</span><b>${peso(o.total)}</b></div>
  </div>`;

  const printStatus =
    p === 'printing' ? '<div class="status s-ver"><span class="spin"></span>Printing... Please wait.</div>' :
    p === 'error'    ? '<div class="status s-bad">We couldn\'t print your reference. Try again or ask a staff member for help.</div>' : '';

  const printButton = `<button class="btn-primary btn-lg" data-action="print" ${p === 'printing' ? 'disabled' : ''}>${p === 'error' ? 'Retry Printing' : 'Print Reference'}</button>`;

  const first = !view.firstElementChild;   // the tick pops once; print-status updates must not replay it
  view.innerHTML = `<div class="tick${first ? '' : ' still'}">${ic.check}</div>
    <h2 class="confirm-title">Order Placed Successfully</h2>
    ${info}
    <div class="notice is-lg">Payment is made at the stall. Use your order number when paying. This kiosk does not take payments or show a payment QR code.</div>
    ${printStatus}${printButton}`;
}

hooks.placed = renderPay;

function finishOrder() {
  S.cart = [];
  go('done');
}

Object.assign(ACTIONS, {
  print: simulatePrinting
});

/* ==================== SCREEN: COMPLETE ==================== */
/* Final order screen: take the reference slip, order number and pickup details. A short countdown then moves the
   customer on to the kiosk rating (below); there are no buttons here. Idle reset is off here (see idleReset()). */

const DONE_RATE_S = 10;   // seconds the confirmation screen shows before the rating screen (time to read the number and take the slip)

/* One message per tier. Primary: the heading tells the customer to take the reference slip (the receipt icon
   says the same thing at a glance). Secondary: the order number, payment status and the facts the customer needs. Supporting: one line saying what to do next.
   The kiosk cannot see the kitchen, so nothing here claims the order is already being prepared. */
views.done = () => {
  const o = S.order;
  const stallName = esc(o.stall);
  const payment = `<div class="status s-wait">${ic.clock}<span>Payment due at the stall</span></div>`;
  const next = `Pay at ${stallName} with your order number, then pick up your order there.`;
  return `<section class="screen is-centered">
    ${screenHead({ title: 'Take Your Reference Slip', lede: 'Order confirmed. Printed successfully.', step: 'Complete', center: true, icon: `<div class="slip-badge">${ic.slip}</div>` })}
    <div class="confirm stage">
      <div class="card order-card">
        <span class="fact-label">Order Number</span>
        <b class="order-no">#${o.no}</b>
      </div>
      ${payment}
      <div class="card pay-facts is-3">
        <div class="pay-fact"><span class="fact-label">Stall</span><b class="fact-value">${stallName}</b></div>
        <div class="pay-fact"><span class="fact-label">Order Time</span><b class="fact-value">${o.time}</b></div>
        <div class="pay-fact"><span class="fact-label">Estimated Wait</span><b class="fact-value">${o.wait} min</b></div>
      </div>
      <div class="notice">${next}</div>
      <div class="confirm-actions">
        <p class="muted">Rate your kiosk experience in <b id="cd">${DONE_RATE_S}</b>s</p>
      </div>
    </div>
  </section>`;
};

function startCountdown() {
  let n = DONE_RATE_S;
  clearInterval(timers.cd);
  timers.cd = setInterval(() => {
    n--;
    const e = $('cd');
    if (e) e.textContent = n;
    if (n <= 0) {
      clearInterval(timers.cd);
      go('rate');
    }
  }, 1000);
}

hooks.done = startCountdown;

/* ==================== SCREEN: KIOSK EXPERIENCE RATING ==================== */
/* Five 1-5 star ratings that judge only the kiosk's usability and interface. Submit needs all five; Skip needs
   none. Either one moves to the Thank You screen (S.feedback = 'submitted' | 'skipped', which also blocks a
   second submission). An unattended form is skipped after RATE_IDLE_S (see idleReset()). */

const RATE_IDLE_S = 30;   // seconds without a tap before the rating form is treated as skipped
const THANKS_S = 30;      // seconds the Thank You screen shows before returning to Home
const RATING_ITEMS = [
  { id: 'ease', label: 'Ease of Use' },
  { id: 'navigation', label: 'Navigation' },
  { id: 'responsiveness', label: 'Responsiveness' },
  { id: 'clarity', label: 'Clarity of Information' },
  { id: 'overall', label: 'Overall Experience' }
];
const STAR_COUNT = 5;
const STAR_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4L2.8 9.5l6.4-.8z"/></svg>';

/* Submitted ratings are collected here; replace the push in finishRating() with the real backend call */
const feedbackLog = [];

views.rate = () => `<section class="screen is-centered">
    ${screenHead({ title: 'Rate Your Kiosk Experience', lede: 'How was your experience using the kiosk?', step: 'Feedback', center: true })}
    <div class="confirm stage">
      <div class="card rate-card">
        ${RATING_ITEMS.map(item => `<div class="rate-row" role="radiogroup" aria-labelledby="rl-${item.id}" data-rate="${item.id}">
          <span class="rate-label" id="rl-${item.id}">${item.label}</span>
          <div class="stars">
            ${Array.from({ length: STAR_COUNT }, (_, i) => `<label class="star">
              <input type="radio" name="rate-${item.id}" value="${i + 1}" aria-label="${i + 1} ${i ? 'stars' : 'star'}">${STAR_ICON}
            </label>`).join('')}
          </div>
        </div>`).join('')}
      </div>
      <div class="done-actions">
        <button class="btn-secondary btn-lg" data-action="rate-skip">Skip</button>
        <button class="btn-primary btn-lg" data-action="rate-submit">Submit Rating</button>
      </div>
    </div>
  </section>`;

hooks.rate = () => {
  clearInterval(timers.cd);
  idleReset();
};

/* Stars update in place: every star up to the chosen one fills */
document.addEventListener('change', e => {
  const input = e.target.closest?.('.star input');
  if (!input || S.screen !== 'rate') return;
  const row = input.closest('.rate-row');
  const value = +input.value;
  S.ratings[row.dataset.rate] = value;
  row.classList.remove('is-missing');
  row.querySelectorAll('.star').forEach((star, i) => star.classList.toggle('is-on', i < value));
});

function finishRating(kind) {
  if (S.screen !== 'rate' || S.feedback) return;      // one outcome per rating screen, however often it is tapped
  clearTimeout(timers.rateIdle);
  S.feedback = kind;
  if (kind === 'submitted') feedbackLog.push({ order: S.order?.no ?? null, ratings: { ...S.ratings }, at: new Date().toISOString() });
  go('thanks');
}

function submitRating() {
  const missing = RATING_ITEMS.filter(item => !S.ratings[item.id]);
  if (!missing.length) return finishRating('submitted');
  document.querySelectorAll('.rate-row').forEach(row => row.classList.toggle('is-missing', missing.some(item => item.id === row.dataset.rate)));
  toast('Please rate all five items to submit.');
}

/* ==================== SCREEN: THANK YOU ==================== */
/* Confirmation after Submit or Skip, with the Home / View Queue choice and a short countdown to Home.
   The countdown pauses while the QR tracking view is open and restarts in full when it closes. */

views.thanks = () => {
  const sent = S.feedback === 'submitted';
  return `<section class="screen is-centered">
    ${screenHead({
      title: sent ? 'Thank You for Your Feedback!' : 'Thank You for Using the Kiosk!',
      lede: sent ? 'Your feedback has been recorded. Returning to the home screen shortly.' : 'Rating skipped. Returning to the home screen shortly.',
      step: 'Complete',
      center: true,
      icon: sent ? `<div class="tick">${ic.check}</div>` : ''
    })}
    <div class="confirm">
      <div class="confirm-actions">
        <div class="done-actions">
          <button class="btn-secondary btn-lg" data-action="queue">View Queue</button>
          <button class="btn-primary btn-lg" data-action="home">Back to Home</button>
        </div>
        <p class="muted">Returning to Home in <b id="cd">${THANKS_S}</b>s</p>
      </div>
    </div>
  </section>`;
};

hooks.thanks = () => {
  let n = THANKS_S;
  clearInterval(timers.cd);
  timers.cd = setInterval(() => {
    if (isTrackingOpen()) n = THANKS_S + 1;
    n--;
    const e = $('cd');
    if (e) e.textContent = n;
    if (n <= 0) resetSession();
  }, 1000);
};

Object.assign(ACTIONS, {
  'rate-submit': submitRating,
  'rate-skip': () => finishRating('skipped')
});

/* ==================== INITIALIZATION ==================== */
fitKiosk();
renderScreen();
if ('ResizeObserver' in window) new ResizeObserver(syncFabSafeArea).observe($('fab'));   // pill resized (font/breakpoint)
