/**
 * Cotton Market Intelligence Dashboard — app.js
 * Crushing Economics Engine + Decision Logic
 * Mobile-first, auto-refreshing every 60 seconds
 */

'use strict';

// ─── Configuration ──────────────────────────────────────────────────────────

const CONFIG = {
  REFRESH_INTERVAL:   60,       // seconds
  API_ENDPOINT:       '/.netlify/functions/marketData',
  CRUSHING_COST:      200,      // ₹ per quintal
  OIL_YIELD:          9,        // kg per quintal seed
  CAKE_YIELD:         86,       // kg per quintal seed
  SAFETY_MARGIN:      100,      // ₹ safety buffer for max safe bid
  BUY_THRESHOLD:      150,      // margin above which → BUY SEED
  STOP_THRESHOLD:     0,        // margin below which → STOP CRUSHING
};

// ─── State ───────────────────────────────────────────────────────────────────

let state = {
  // Live prices
  seedPrice:  5800,
  oilPrice:   112,
  cakePrice:  22,
  kapasPrice: 7200,

  // Manual override
  manualOverride: false,
  manualSeed:     null,
  manualOil:      null,
  manualCake:     null,
  manualKapas:    null,

  // Trends
  oilTrend:         'stable',
  cakeTrend:        'stable',
  seedSupplyTrend:  'stable',

  // Arrivals
  kapasArrivals:    15000,
  seedArrivals:     10000,
  ginningActivity:  'active',

  // Market list
  markets: [],

  // Forecast inputs
  forecastOil:  112,
  forecastCake: 22,

  // Refresh timer
  countdown: CONFIG.REFRESH_INTERVAL,
  lastUpdate: null,
  isLoading:  true,
};

// ─── Crushing Economics Engine ───────────────────────────────────────────────

function calcEconomics(s = state) {
  const seed  = s.manualOverride && s.manualSeed  ? +s.manualSeed  : s.seedPrice;
  const oil   = s.manualOverride && s.manualOil   ? +s.manualOil   : s.oilPrice;
  const cake  = s.manualOverride && s.manualCake  ? +s.manualCake  : s.cakePrice;

  const oilRevenue   = oil  * CONFIG.OIL_YIELD;
  const cakeRevenue  = cake * CONFIG.CAKE_YIELD;
  const totalRevenue = oilRevenue + cakeRevenue;
  const breakEven    = totalRevenue - CONFIG.CRUSHING_COST;
  const margin       = breakEven - seed;
  const maxBid       = breakEven - CONFIG.SAFETY_MARGIN;

  return {
    seedPrice:    seed,
    oilRevenue,
    cakeRevenue,
    totalRevenue,
    breakEven,
    margin,
    maxBid,
  };
}

function calcForecast() {
  const oil   = +state.forecastOil  || state.oilPrice;
  const cake  = +state.forecastCake || state.cakePrice;
  const fwd   = (oil * CONFIG.OIL_YIELD) + (cake * CONFIG.CAKE_YIELD) - CONFIG.CRUSHING_COST;
  const current = calcEconomics();
  const diff  = fwd - current.breakEven;
  let outlook;
  if (diff > 50)        outlook = 'bullish';
  else if (diff > -50)  outlook = 'neutral';
  else                  outlook = 'bearish';
  return { fwd, outlook, diff };
}

function getSignal(margin) {
  if (margin > CONFIG.BUY_THRESHOLD)   return { cls: 'buy',    label: 'BUY SEED',      icon: '🟢' };
  if (margin >= CONFIG.STOP_THRESHOLD) return { cls: 'normal', label: 'NORMAL BUY',    icon: '🟡' };
  return                                       { cls: 'stop',   label: 'STOP CRUSHING', icon: '🔴' };
}

// ─── DOM Helpers ─────────────────────────────────────────────────────────────

const $ = (id) => document.getElementById(id);
const fmt  = (n, d = 0) => Number(n).toLocaleString('en-IN', { maximumFractionDigits: d, minimumFractionDigits: d });
const fmtC = (n) => '₹' + fmt(n, 0);
const fmtK = (n) => (n >= 1000 ? (n/1000).toFixed(1) + 'k' : fmt(n));

function flash(el) {
  if (!el) return;
  el.classList.remove('flash');
  void el.offsetWidth;
  el.classList.add('flash');
}

function trendBadge(trend) {
  const map = {
    up:     { cls: 'up',     text: '▲ Rising',  },
    down:   { cls: 'down',   text: '▼ Falling', },
    stable: { cls: 'stable', text: '— Stable',  },
  };
  const t = map[trend] || map.stable;
  return `<span class="trend-badge ${t.cls}">${t.text}</span>`;
}

function changeTag(val, prev) {
  if (!prev || prev === val) return `<span class="price-change flat">— 0.0%</span>`;
  const pct  = ((val - prev) / prev * 100).toFixed(1);
  const sign = val > prev ? '+' : '';
  const cls  = val > prev ? 'up' : 'down';
  const arr  = val > prev ? '▲' : '▼';
  return `<span class="price-change ${cls}">${arr} ${sign}${pct}%</span>`;
}

// ─── Render Functions ─────────────────────────────────────────────────────────

function renderPrices() {
  const econ   = calcEconomics();
  const prices = [
    { id: 'disp-seed',  val: econ.seedPrice, unit: '₹/qtl', label: 'Cottonseed' },
    { id: 'disp-oil',   val: state.oilPrice, unit: '₹/kg',  label: 'Oil' },
    { id: 'disp-cake',  val: state.cakePrice, unit: '₹/kg', label: 'Cake' },
    { id: 'disp-kapas', val: state.kapasPrice, unit: '₹/qtl', label: 'Kapas' },
  ];
  prices.forEach(({ id, val }) => {
    const el = $(id);
    if (el) { el.textContent = fmtC(val); flash(el); }
  });
}

function renderEconomics() {
  const e = calcEconomics();
  const map = {
    'econ-oil-rev':   fmtC(e.oilRevenue),
    'econ-cake-rev':  fmtC(e.cakeRevenue),
    'econ-total-rev': fmtC(e.totalRevenue),
    'econ-crush-cost':fmtC(CONFIG.CRUSHING_COST),
    'econ-breakeven': fmtC(e.breakEven),
    'econ-margin':    (e.margin >= 0 ? '+' : '') + fmtC(e.margin),
  };
  for (const [id, val] of Object.entries(map)) {
    const el = $(id);
    if (el) { el.textContent = val; flash(el); }
  }

  // Color the margin
  const marginEl = $('econ-margin');
  if (marginEl) {
    marginEl.className = 'econ-value ' + (e.margin > 0 ? 'positive' : e.margin < 0 ? 'negative' : 'warning');
  }
}

function renderDecision() {
  const e   = calcEconomics();
  const sig = getSignal(e.margin);
  const banner = $('decision-banner');
  if (!banner) return;

  banner.className = `decision-banner ${sig.cls}`;
  const signalEl = $('decision-signal');
  const marginEl = $('decision-margin-val');
  if (signalEl) signalEl.textContent = sig.label;
  if (marginEl) {
    marginEl.textContent = (e.margin >= 0 ? '+' : '') + fmt(e.margin, 0);
  }
  flash(banner);
}

function renderMandi() {
  const e = calcEconomics();
  const buf = e.maxBid - e.seedPrice;

  const map = {
    'mandi-current':  fmtC(e.seedPrice),
    'mandi-maxbid':   fmtC(e.maxBid),
    'mandi-buffer':   (buf >= 0 ? '+' : '') + fmtC(buf),
  };
  for (const [id, val] of Object.entries(map)) {
    const el = $(id);
    if (el) { el.textContent = val; flash(el); }
  }

  const bufEl = $('mandi-buffer');
  if (bufEl) {
    bufEl.className = 'mandi-stat-value ' + (buf >= 0 ? 'buffer' : 'negative');
  }
}

function renderTrends() {
  const map = {
    'trend-oil':   state.oilTrend,
    'trend-cake':  state.cakeTrend,
    'trend-supply':state.seedSupplyTrend,
  };
  for (const [id, trend] of Object.entries(map)) {
    const el = $(id);
    if (el) el.innerHTML = trendBadge(trend);
  }
}

function renderSupply() {
  const kapas = state.kapasArrivals;
  const seed  = state.seedArrivals;
  const gin   = state.ginningActivity;

  // Arrivals trend
  const kapasEl = $('supply-kapas');
  const seedEl  = $('supply-seed');
  const ginEl   = $('supply-gin');

  if (kapasEl) {
    const cls = kapas > 18000 ? 'high' : kapas > 12000 ? 'medium' : 'low';
    kapasEl.textContent = fmtK(kapas) + ' qtl';
    kapasEl.className   = 'supply-value ' + cls;
  }
  if (seedEl) {
    const cls = seed > 12000 ? 'high' : seed > 7000 ? 'medium' : 'low';
    seedEl.textContent = fmtK(seed) + ' qtl';
    seedEl.className   = 'supply-value ' + cls;
  }
  if (ginEl) {
    ginEl.textContent = gin === 'active' ? 'Active' : 'Moderate';
    ginEl.className   = 'supply-value ' + (gin === 'active' ? 'active' : 'medium');
  }
}

function renderMarkets() {
  const container = $('markets-container');
  if (!container || !state.markets.length) return;
  container.innerHTML = state.markets.map(m => `
    <div class="market-row">
      <div class="market-name">
        <span class="market-city">${m.name}</span>
        <span class="market-state">${m.state}</span>
      </div>
      <span class="market-price">${fmtC(m.seedPrice)}</span>
    </div>
  `).join('');
}

function renderForecast() {
  const { fwd, outlook } = calcForecast();
  const fwdEl     = $('forecast-price');
  const outlookEl = $('forecast-outlook');
  if (fwdEl) { fwdEl.textContent = fmtC(fwd); flash(fwdEl); }
  if (outlookEl) {
    outlookEl.textContent  = outlook.toUpperCase();
    outlookEl.className    = 'outlook-signal ' + outlook;
  }
}

function renderTimer() {
  const timerEl = $('refresh-countdown');
  const fillEl  = $('refresh-fill');
  if (timerEl) timerEl.textContent = `Refresh in ${state.countdown}s`;
  if (fillEl)  fillEl.style.width  = `${(state.countdown / CONFIG.REFRESH_INTERVAL) * 100}%`;
}

function renderLastUpdate() {
  const el = $('last-update');
  if (el && state.lastUpdate) {
    el.textContent = state.lastUpdate.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  }
}

function renderAll() {
  renderPrices();
  renderEconomics();
  renderDecision();
  renderMandi();
  renderTrends();
  renderSupply();
  renderMarkets();
  renderForecast();
  renderLastUpdate();
}

// ─── Data Fetching ────────────────────────────────────────────────────────────

async function fetchMarketData() {
  try {
    // Check if running locally without Netlify (fallback to simulation)
    let data;
    try {
      const res = await fetch(CONFIG.API_ENDPOINT, { cache: 'no-store' });
      if (!res.ok) throw new Error('API error: ' + res.status);
      data = await res.json();
    } catch {
      // Offline / dev mode — simulate data locally
      data = simulateData();
    }

    // Apply live data (only if not in manual override)
    if (!state.manualOverride) {
      state.seedPrice  = data.prices.seedPrice;
      state.oilPrice   = data.prices.oilPrice;
      state.cakePrice  = data.prices.cakePrice;
      state.kapasPrice = data.prices.kapasPrice;
    }

    state.oilTrend        = data.trends.oilTrend;
    state.cakeTrend       = data.trends.cakeTrend;
    state.seedSupplyTrend = data.trends.seedSupplyTrend;
    state.kapasArrivals   = data.arrivals.kapasArrivals;
    state.seedArrivals    = data.arrivals.seedArrivals;
    state.ginningActivity = data.arrivals.ginningActivity;
    state.markets         = data.markets || [];
    state.lastUpdate      = new Date();

    renderAll();
  } catch (err) {
    console.error('Market data fetch failed:', err);
  }
}

// Offline/dev simulation
function simulateData() {
  const fl = (b, p = 0.02) => Math.round((b * (1 + p * (Math.random() * 2 - 1))) * 100) / 100;
  const tr = () => { const r = Math.random(); return r < .33 ? 'up' : r < .66 ? 'down' : 'stable'; };
  return {
    prices: { seedPrice: fl(5800), oilPrice: fl(112), cakePrice: fl(22), kapasPrice: fl(7200) },
    trends: { oilTrend: tr(), cakeTrend: tr(), seedSupplyTrend: tr() },
    arrivals: {
      kapasArrivals: Math.floor(12000 + Math.random() * 8000),
      seedArrivals:  Math.floor(8000  + Math.random() * 5000),
      ginningActivity: Math.random() > 0.4 ? 'active' : 'moderate',
    },
    markets: [
      { name: 'Rajkot Mandi',   seedPrice: fl(5800, .015), state: 'Gujarat' },
      { name: 'Akola Mandi',    seedPrice: fl(5800, .018), state: 'Maharashtra' },
      { name: 'Sirsa Mandi',    seedPrice: fl(5800, .02),  state: 'Haryana' },
      { name: 'Adilabad Mandi', seedPrice: fl(5800, .022), state: 'Telangana' },
    ],
  };
}

// ─── Auto-Refresh Timer ───────────────────────────────────────────────────────

let countdownTimer;

function startCountdown() {
  clearInterval(countdownTimer);
  state.countdown = CONFIG.REFRESH_INTERVAL;
  renderTimer();
  countdownTimer = setInterval(() => {
    state.countdown--;
    renderTimer();
    if (state.countdown <= 0) {
      state.countdown = CONFIG.REFRESH_INTERVAL;
      fetchMarketData();
    }
  }, 1000);
}

function manualRefresh() {
  state.countdown = CONFIG.REFRESH_INTERVAL;
  fetchMarketData();
  startCountdown();
}

// ─── Manual Override Handlers ─────────────────────────────────────────────────

function setupManualInputs() {
  const toggle = $('override-toggle-checkbox');
  if (toggle) {
    toggle.addEventListener('change', () => {
      state.manualOverride = toggle.checked;
      const inputsSection = $('manual-inputs');
      if (inputsSection) {
        inputsSection.style.display = state.manualOverride ? 'grid' : 'none';
      }
      renderAll();
    });
  }

  // Wire up manual price inputs
  const fields = ['manual-seed', 'manual-oil', 'manual-cake', 'manual-kapas'];
  const stateKeys = ['manualSeed', 'manualOil', 'manualCake', 'manualKapas'];
  fields.forEach((id, i) => {
    const el = $(id);
    if (!el) return;
    el.addEventListener('input', () => {
      state[stateKeys[i]] = el.value;
      renderAll();
    });
  });

  // Forecast inputs
  const fOil  = $('forecast-input-oil');
  const fCake = $('forecast-input-cake');
  if (fOil) fOil.addEventListener('input', () => { state.forecastOil  = fOil.value;  renderForecast(); });
  if (fCake) fCake.addEventListener('input', () => { state.forecastCake = fCake.value; renderForecast(); });

  // Refresh button
  const btn = $('btn-refresh');
  if (btn) btn.addEventListener('click', manualRefresh);
}

// ─── Bootstrap ────────────────────────────────────────────────────────────────

async function init() {
  await fetchMarketData();

  // Set forecast inputs to current prices
  const fOil  = $('forecast-input-oil');
  const fCake = $('forecast-input-cake');
  if (fOil)  fOil.value  = state.oilPrice;
  if (fCake) fCake.value = state.cakePrice;

  setupManualInputs();
  startCountdown();

  // Hide loading
  const loader = $('loading-overlay');
  if (loader) {
    loader.classList.add('hidden');
    setTimeout(() => loader.remove(), 500);
  }

  state.isLoading = false;
}

document.addEventListener('DOMContentLoaded', init);
