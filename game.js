// Make me a market: five questions, a bid and an ask each, a bot that trades when you're wrong.
import { BANK } from "./questions.js";
const ROUNDS = 5, MAXR = 2;

const $ = (id) => document.getElementById(id);
const screens = { intro: $("intro"), round: $("round"), end: $("end") };
const line = $("line"), bidK = $("bidK"), askK = $("askK"), band = $("band"), truthEl = $("truth");
const bidIn = $("bidIn"), askIn = $("askIn"), widthEl = $("width"), result = $("result"), send = $("send");

let deck = [], i = 0, bid = 1, ask = 1.5, pnl = 0, log = [], revealed = false;

function shuffle(a) { a = a.slice(); for (let k = a.length - 1; k > 0; k--) { const j = (Math.random() * (k + 1)) | 0; [a[k], a[j]] = [a[j], a[k]]; } return a; }
function show(name) { for (const [k, el] of Object.entries(screens)) el.classList.toggle("on", k === name); }
const cur = () => deck[i];
const snap = (v, dp) => Math.round(v * 10 ** dp) / 10 ** dp;
const fmt = (v, dp) => v.toLocaleString("en-US", { minimumFractionDigits: dp, maximumFractionDigits: dp });
const pos = (v) => { const c = cur(); return (Math.log(v) - Math.log(c.lo)) / (Math.log(c.hi) - Math.log(c.lo)); };
const val = (p) => { const c = cur(); return Math.exp(Math.log(c.lo) + p * (Math.log(c.hi) - Math.log(c.lo))); };
const signed = (n) => (n > 0 ? "+" : n < 0 ? "−" : "") + Math.abs(n);

// Keep bid <= ask <= 2 x bid, inside the axis, on the question's grid.
function setQuote(b, a, moved) {
  const c = cur(), min = c.dp ? 10 ** -c.dp : 1;
  b = Math.min(Math.max(b, c.lo), c.hi); a = Math.min(Math.max(a, c.lo), c.hi);
  if (moved === "bid") { if (a < b) a = b; if (a > b * MAXR) a = b * MAXR; }
  else { if (b > a) b = a; if (a > b * MAXR) b = a / MAXR; }
  b = Math.max(snap(b, c.dp), min); a = snap(a, c.dp);
  if (a > b * MAXR + 1e-9) a = Math.floor(b * MAXR * 10 ** c.dp) / 10 ** c.dp;
  if (a < b) a = b;
  bid = b; ask = a; draw();
}

function draw() {
  const c = cur(), w = line.clientWidth;
  const pb = pos(bid) * w, pa = pos(ask) * w;
  bidK.style.left = pb + "px"; askK.style.left = pa + "px";
  band.style.left = pb + "px"; band.style.width = Math.max(pa - pb, 2) + "px";
  if (document.activeElement !== bidIn) bidIn.value = fmt(bid, c.dp);
  if (document.activeElement !== askIn) askIn.value = fmt(ask, c.dp);
  const r = ask / bid;
  widthEl.textContent = r >= MAXR - 1e-6 ? "max width" : `${Math.round((r - 1) * 100)}% wide`;
  widthEl.classList.toggle("max", r >= MAXR - 1e-6);
  if (revealed) truthEl.style.left = pos(c.truth) * w + "px";
}

function niceTicks(lo, hi) {
  const ladder = (ms) => { const out = [];
    for (let e = Math.floor(Math.log10(lo)) - 1; e <= Math.ceil(Math.log10(hi)) + 1; e++)
      for (const m of ms) { const v = +(m * 10 ** e).toPrecision(3); if (v >= lo * 1.08 && v <= hi / 1.08) out.push(v); }
    return out; };
  for (const ms of [[1, 2, 5], [1, 3], [1]]) { const t = ladder(ms); if (t.length <= 6) return t; }
  return ladder([1]);
}
function ticks() {
  const c = cur(), box = $("ticks"); box.innerHTML = "";
  for (const t of niceTicks(c.lo, c.hi)) { const s = document.createElement("span"); s.style.left = pos(t) * 100 + "%"; s.textContent = t >= 10000 ? t / 1000 + "k" : t.toLocaleString("en-US"); box.appendChild(s); }
}

function loadRound() {
  const c = cur(); revealed = false;
  $("qnum").textContent = `${i + 1} / ${deck.length}`;
  $("question").textContent = c.q;
  result.innerHTML = ""; result.classList.remove("flash");
  truthEl.classList.remove("on");
  send.textContent = "Send quote"; send.disabled = false;
  [bidK, askK, bidIn, askIn].forEach((el) => (el.disabled = false));
  ticks();
  const mid = val(0.28 + Math.random() * 0.44);
  setQuote(mid / 1.25, mid * 1.25, "bid");
}

function score(c) {
  const r = ask / bid;
  if (c.truth >= bid && c.truth <= ask) return { pts: Math.round(20 + 80 * (1 - Math.log(r) / Math.log(MAXR))), kind: "inside" };
  const d = c.truth > ask ? Math.log(c.truth / ask) : Math.log(bid / c.truth);
  return { pts: -Math.round(Math.min(100, 30 + 70 * d / Math.log(MAXR))), kind: c.truth > ask ? "lifted" : "hit" };
}

function reveal() {
  const c = cur(); revealed = true;
  [bidK, askK, bidIn, askIn].forEach((el) => (el.disabled = true));
  const s = score(c); pnl += s.pts; log.push({ c, bid, ask, ...s });
  truthEl.querySelector("span").textContent = fmt(c.truth, c.dp) + (c.unit || "");
  draw(); requestAnimationFrame(() => truthEl.classList.add("on"));
  const head = s.kind === "inside" ? `No trade. You were inside the market. ${signed(s.pts)}`
    : s.kind === "lifted" ? `My bot lifted your ask at ${fmt(ask, c.dp)}. ${signed(s.pts)}`
    : `My bot hit your bid at ${fmt(bid, c.dp)}. ${signed(s.pts)}`;
  result.innerHTML = `<span class="fill ${s.pts > 0 ? "win" : "loss"}">${head}</span>${c.note}`;
  result.classList.add("flash");
  const p = $("pnl"); p.textContent = `PnL ${signed(pnl)}`; p.className = pnl > 0 ? "up" : pnl < 0 ? "down" : "";
  print(c, s);
  send.textContent = i + 1 < deck.length ? "Next question" : "See your book";
}

function finish() {
  const g = pnl >= 330 ? "You'd make a decent market maker." : pnl >= 150 ? "Respectable. Tighten up." : pnl >= 0 ? "Flat-ish. The bot is mildly interested." : "My bot thanks you for the liquidity.";
  $("grade").textContent = g;
  $("final").textContent = `PnL ${signed(pnl)}`;
  $("recap").innerHTML = log.map((l) => `<li><span class="q">${l.c.q}</span><span class="p ${l.pts > 0 ? "win" : "loss"}">${signed(l.pts)}</span><span class="a">You quoted ${fmt(l.bid, l.c.dp)} at ${fmt(l.ask, l.c.dp)}. ${l.c.note}</span></li>`).join("");
  $("mailScore").href = `mailto:saligram@stanford.edu?subject=${encodeURIComponent(`Made you a market: PnL ${pnl}`)}`;
  show("end");
}

// Five questions a run: at most one World, no two from one group, as many categories as possible.
function draw5() {
  const picked = [], groups = new Set(), cats = new Map();
  const pool = shuffle(BANK.filter((q) => q.cat !== "World")), world = shuffle(BANK.filter((q) => q.cat === "World"));
  for (const pass of [1, 2, 9]) for (const q of pool) {
    if (picked.length >= ROUNDS - (world.length ? 1 : 0)) break;
    if (picked.includes(q) || groups.has(q.grp) || (cats.get(q.cat) || 0) >= pass) continue;
    picked.push(q); groups.add(q.grp); cats.set(q.cat, (cats.get(q.cat) || 0) + 1);
  }
  const deck = shuffle(picked);
  if (world.length) deck.splice(1 + ((Math.random() * (deck.length - 1)) | 0), 0, world[0]);
  return deck.slice(0, ROUNDS);
}

function start() {
  deck = draw5();
  i = 0; pnl = 0; log = [];
  $("pnl").textContent = "PnL 0"; $("pnl").className = "";
  show("round"); loadRound();
}

// Dragging, on mouse and touch alike.
function drag(knob, side) {
  knob.addEventListener("pointerdown", (e) => {
    if (revealed) return;
    knob.classList.add("drag"); knob.focus();
    const move = (ev) => { const r = line.getBoundingClientRect(); const v = val(Math.min(Math.max((ev.clientX - r.left) / r.width, 0), 1)); side === "bid" ? setQuote(v, ask, "bid") : setQuote(bid, v, "ask"); };
    const up = () => { knob.classList.remove("drag"); window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up); };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up);
    e.preventDefault();
  });
  knob.addEventListener("keydown", (e) => {
    const step = { ArrowRight: 0.01, ArrowUp: 0.01, ArrowLeft: -0.01, ArrowDown: -0.01 }[e.key];
    if (step === undefined || revealed) return;
    e.preventDefault();
    const cv = side === "bid" ? bid : ask, c = cur();
    let nv = val(pos(cv) + step * (e.shiftKey ? 5 : 1));
    if (snap(nv, c.dp) === cv) nv = cv + Math.sign(step) * 10 ** -c.dp;
    side === "bid" ? setQuote(nv, ask, "bid") : setQuote(bid, nv, "ask");
  });
}
drag(bidK, "bid"); drag(askK, "ask");

// Tapping the line moves whichever handle is nearer.
line.addEventListener("pointerdown", (e) => {
  if (revealed || e.target.closest(".knob")) return;
  const r = line.getBoundingClientRect(), p = (e.clientX - r.left) / r.width, v = val(Math.min(Math.max(p, 0), 1));
  Math.abs(p - pos(bid)) <= Math.abs(p - pos(ask)) ? setQuote(v, ask, "bid") : setQuote(bid, v, "ask");
});

function typed(input, side) {
  const commit = () => { const v = parseFloat(input.value.replace(/[^0-9.]/g, "")); if (v > 0) side === "bid" ? setQuote(v, ask, "bid") : setQuote(bid, v, "ask"); else draw(); };
  input.addEventListener("change", commit);
  input.addEventListener("blur", commit);
  input.addEventListener("keydown", (e) => { if (e.key === "Enter") { commit(); input.blur(); } });
}
typed(bidIn, "bid"); typed(askIn, "ask");

$("start").addEventListener("click", start);
$("again").addEventListener("click", start);
send.addEventListener("click", () => {
  if (!revealed) return reveal();
  if (++i < deck.length) loadRound(); else finish();
});
window.addEventListener("resize", () => { if (cur()) { ticks(); draw(); } });

// The tape: a few lines about me, then every fill you trade.
const BIO = [
  ["STANFORD", "B.S. Math, M.S. CS (AI)"], ["CITADEL SEC", "Options, NY 2026"], ["IBM RESEARCH", "LLM post-training 2025"],
  ["HEADLANDS", "Quant researcher"], ["STANFORD NLP", "2024"], ["TREEHACKS", "Mobius, 2026"],
];
const tape = $("tape");
let prints = BIO.map(([a, b]) => `<span><b>${a}</b> ${b}</span>`);
function renderTape() { const h = prints.join(""); tape.innerHTML = h + h + h; }
function print(c, s) {
  const side = s.kind === "lifted" ? `<span class="s">SOLD</span>` : s.kind === "hit" ? `<span class="b">BOUGHT</span>` : "NO TRADE";
  prints.unshift(`<span><b>${c.sym}</b> ${side} ${fmt(bid, c.dp)} / ${fmt(ask, c.dp)} ${signed(s.pts)}</span>`);
  renderTape();
}
renderTape();
let x = 0, last = performance.now();
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
function roll(t) {
  const dt = Math.min(t - last, 64); last = t;
  if (!reduce) { x -= dt * 0.03; const third = tape.scrollWidth / 3; if (-x > third) x += third; tape.style.transform = `translateX(${x}px)`; }
  requestAnimationFrame(roll);
}
requestAnimationFrame(roll);
