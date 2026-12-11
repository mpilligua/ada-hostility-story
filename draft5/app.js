(function () {
  'use strict';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const C = {
    night: css('--bg-tint'), ink: css('--ink'), ink2: css('--ink-2'), muted: css('--muted'), grid: css('--rule'),
    hot: css('--hot'), hotInk: css('--hot-ink'), hot2: css('--hot-2'), flag: css('--flag'),
    teal: css('--teal') || '#0f766e',
    neutral: css('--neutral'), calm: css('--calm'), link: css('--link'),
  };
  const $ = (s) => document.querySelector(s);
  const fmt = (x) => Math.round(x).toLocaleString('en-US');
  const pct = (x, d) => (x * 100).toFixed(d || 0) + '%';
  const dec = (x) => (Math.abs(x) < 0.005 ? 0 : x).toFixed(2);
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const range = (n) => Array.from({ length: n }, (_, i) => i);
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const day = (iso) => { const [y, m, d] = iso.split('-').map(Number); return d + ' ' + MONTHS[m - 1] + ' ' + y; };
  const FONT = '"Libre Franklin", Verdana, -apple-system, sans-serif';
  const MONO = '"IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, monospace';
  const r = (i) => '<span class="r" data-i="' + i + '">r/' + esc(NAME[i]) + '</span>';
  const fn = (n) => '<a class="fn-ref" href="#note-' + n + '" data-note="note-' + n + '">[' + n + ']</a>';

  // ---------- data ----------
  // Tone plot scales: log of the share of negative links (0.15% to 80%) across, log of links received up.
  const X0 = 0.0015, X1 = 0.8, YMAX = 40000;
  const lx = (s) => (Math.log(Math.max(s, X0)) - Math.log(X0)) / (Math.log(X1) - Math.log(X0));
  const ly = (n) => 1 - Math.log10(n + 1) / Math.log10(YMAX);
  let D, NN, NAME, IDX, MX, MY, TX, TY, PX_, PY_, QX, QY, DEG, CONF, outOf, inOf, QUIET = [], LOUD = [];
  function prepare(data) {
    D = data; NN = D.nodes.length; NAME = D.nodes.map((n) => n.id);
    IDX = Object.fromEntries(NAME.map((n, i) => [n, i]));
    MX = Float32Array.from(D.nodes, (n) => n.x); MY = Float32Array.from(D.nodes, (n) => n.y);
    TX = Float32Array.from(D.nodes, (n) => lx(n.neg)); TY = Float32Array.from(D.nodes, (n) => ly(n.received));
    PX_ = Float32Array.from(D.nodes, (n) => lx(n.neg_pre)); PY_ = Float32Array.from(D.nodes, (n) => ly(n.received_pre));
    DEG = Float32Array.from(D.nodes, (n) => n.out + n.in);
    CONF = D.conflicts;
    outOf = range(NN).map(() => []); inOf = range(NN).map(() => []);
    CONF.forEach((c) => { outOf[c.a].push(c); inOf[c.b].push(c); });
    QUIET = range(NN).filter((i) => !DEG[i]);
    LOUD = range(NN).filter((i) => DEG[i] > 0);
  }
  const conflictNodes = () => range(NN).filter((i) => DEG[i] > 0);
  const readPost = (id) => '<button type="button" class="read-post-btn" data-open-stage-post="' + (id || 'cur') + '">[read post]</button>';
  function clipCard(o) {
    const ia = IDX[o.a], ib = IDX[o.b];
    const c = confOf(o.a, o.b);
    const bp = o.useBody !== false && c && c.body_post && c.body_post.neg ? c.body_post : null;
    const title = o.body ? o.title : (bp ? bp.title : o.title);
    const body = o.body || (bp ? bp.body : '');
    const right = o.right || (bp && bp.date ? day(bp.date) : '');
    const cls = o.tone === 'flag' ? ' is-flag' : '';
    const isVote = o.isVote !== false && (o.metricLbl === 'hostile' || o.metricLbl === 'neg' || /%$/.test(o.metric || ''));
    const rightHtml = o.closeable
      ? '<span class="sp-ctrls">' + (right ? '<span class="sp-count">' + esc(right) + '</span>' : '') + '<button type="button" class="sp-btn" data-sp-close="1" aria-label="Close post">×</button></span>'
      : (right ? '<span>' + esc(right) + '</span>' : '');
    const gutterHtml = isVote
      ? '<div class="r-clip-vote" aria-hidden="true">' +
          '<span class="r-clip-tri">▲</span>' +
          (o.metric ? '<span class="r-clip-score' + cls + '">' + esc(o.metric) + '</span>' : '') +
          (o.metricLbl ? '<span class="r-clip-lbl">' + esc(o.metricLbl) + '</span>' : '') +
          '<span class="r-clip-tri dn">▼</span>' +
        '</div>'
      : '<div class="r-clip-badge" aria-hidden="true">' +
          (o.metric ? '<span class="r-clip-score' + cls + '">' + esc(o.metric) + '</span>' : '') +
          (o.metricLbl ? '<span class="r-clip-lbl">' + esc(o.metricLbl) + '</span>' : '') +
        '</div>';
    return '<div class="r-clip">' +
      '<div class="r-clip-head"><span>' + esc(o.head || 'SNAP Archive Post') + '</span>' + rightHtml + '</div>' +
      '<div class="r-clip-body">' +
        gutterHtml +
        '<div>' +
          '<div class="r-clip-route"><span class="r-clip-route-from">Posted in ' + r(ia) + '</span><span class="r-clip-route-arrow" aria-hidden="true">→</span><span class="r-clip-route-to">linking to ' + r(ib) + '</span></div>' +
          '<div class="r-clip-title"><span class="r-clip-flair' + cls + '">' + esc(o.flair || 'Hostile') + '</span>' + esc(title) + '</div>' +
          (body ? '<div class="r-clip-selftext"><span class="r-clip-selftext-tag">Aa</span>' + esc(body) + '</div>' : '') +
          (o.meta ? '<div class="r-clip-meta">' + esc(o.meta) + '</div>' : '') +
        '</div>' +
      '</div></div>';
  }
  function quote(a, b) {
    const Q = D.quotes.find((q) => q.a === IDX[a] && q.b === IDX[b]);
    if (!Q) return '';
    return clipCard({ a, b, head: 'SNAP Archive Post', right: day(Q.date), flair: 'Hostile', title: Q.title });
  }
  const confOf = (a, b) => CONF.find((c) => c.a === IDX[a] && c.b === IDX[b]);
  const titleOf = (a, b, idx) => {
    const c = confOf(a, b);
    return c && c.titles[idx || 0] ? c.titles[idx || 0] : '';
  };
  function topicSpec(t) {
    const nm = t >= 0 && D.topics.names[t] ? D.topics.names[t] : 'Politics and the economy';
    const byName = {
      'Gender and feminism': { a: 'srssucks', b: 'gamerghazi', flair: 'Gender', title: titleOf('srssucks', 'gamerghazi', 0) },
      'Politics and the economy': { a: 'enoughlibertarianspam', b: 'libertarian', flair: 'Politics', title: titleOf('enoughlibertarianspam', 'libertarian', 0) },
      'Games and their parodies': { a: 'gamingcirclejerk', b: 'games', flair: 'Games', title: titleOf('gamingcirclejerk', 'games', 0) },
      'Karma and reposts': { a: 'quityourbullshit', b: 'pics', flair: 'Reposts', title: titleOf('quityourbullshit', 'pics', 1) },
      'GMOs and science': { a: 'conspiracy', b: 'science', flair: 'Science', title: titleOf('conspiracy', 'science', 0) },
      'Conspiracy theories': { a: 'conspiracy', b: 'conspiratard', flair: 'Conspiracy', title: titleOf('conspiracy', 'conspiratard', 0) },
    };
    return byName[nm] || byName['Politics and the economy'];
  }
  function topicClipHtml(t) {
    const sp = topicSpec(t);
    const c = confOf(sp.a, sp.b);
    return clipCard({
      a: sp.a, b: sp.b,
      head: t < 0 ? 'Example post · Politics' : 'Example post · ' + D.topics.names[t],
      closeable: true,
      flair: sp.flair,
      metric: c ? pct(c.k / c.n) : '',
      metricLbl: 'neg',
      title: sp.title,
      meta: c ? c.k + ' of ' + c.n + ' links negative · ' + c.h + '/' + c.hl + ' labelled hostile' : '',
    });
  }
  const midPt = (a, b) => [(SX[a] + SX[b]) / 2, (SY[a] + SY[b]) / 2];

  // ---------- canvas, positions and camera ----------
  const cv = $('#map'), ctx = cv.getContext('2d');
  let W = 0, H = 0, narrow = false;
  let WX, WY, FX, FY, GX, GY, posK = 1, mode = 'map';
  const cam = { cx: 0.5, cy: 0.5, s: 600 }, camFrom = { ...cam }, camTo = { ...cam };
  let camK = 1, frameBox = null, sp = 1, progress = 1, kFixed = true;
  let SX = new Float32Array(0), SY = new Float32Array(0);

  function resize() {
    const b = cv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    W = b.width; H = b.height; narrow = innerWidth < 820;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (D && cur) aimCamera(cur, true);
    dirty = true;
  }
  // The canvas sits in its own right-hand column beside the pinned text, so it uses its full box.
  function frameArea(plot) {
    const f = narrow ? { l: 16, r: W - 16, t: 44, b: H - 24 } : { l: 28, r: W - 28, t: 48, b: H - 34 };
    if (plot) { f.l += narrow ? 30 : 54; f.b -= narrow ? 28 : 36; f.t += narrow ? 16 : 12; }
    return f;
  }
  const isPlot = (m) => m === 'temper' || m === 'pre';
  function goals(m) { return m === 'temper' ? [TX, TY] : m === 'pre' ? [PX_, PY_] : m === 'groups' ? [QX, QY] : [MX, MY]; }
  function setMode(m, instant) {
    if (!WX) { WX = Float32Array.from(MX); WY = Float32Array.from(MY); FX = new Float32Array(NN); FY = new Float32Array(NN); instant = true; }
    mode = m; [GX, GY] = goals(m);
    FX.set(WX); FY.set(WY);
    posK = instant || reduce ? 1 : 0;
    if (posK === 1) { WX.set(GX); WY.set(GY); }
    dirty = true;
  }
  function fitCamera(nodes, opts) {
    opts = opts || {};
    const m = opts.mode || 'map', [gx, gy] = goals(m);
    const xs = nodes.map((i) => gx[i]).sort((a, b) => a - b), ys = nodes.map((i) => gy[i]).sort((a, b) => a - b);
    const trim = opts.trim || 0, q = (arr, p) => arr[Math.min(arr.length - 1, Math.max(0, Math.round(p * (arr.length - 1))))];
    let x0 = q(xs, trim), x1 = q(xs, 1 - trim), y0 = q(ys, trim), y1 = q(ys, 1 - trim);
    if (opts.box) [x0, y0, x1, y1] = opts.box;
    const minSide = opts.minSide || 0.08;
    if (x1 - x0 < minSide) { const c = (x0 + x1) / 2; x0 = c - minSide / 2; x1 = c + minSide / 2; }
    if (y1 - y0 < minSide) { const c = (y0 + y1) / 2; y0 = c - minSide / 2; y1 = c + minSide / 2; }
    const f = frameArea(isPlot(m)), pad = opts.pad || 1.12;
    const s = Math.min((f.r - f.l) / (x1 - x0), (f.b - f.t) / (y1 - y0)) / pad;
    return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, s, f };
  }
  const wholePlot = (m) => fitCamera([0], { mode: m || 'temper', box: [0, 0, 1, 1], pad: 1.02 });
  function aimCamera(st, instant) {
    const t = st.camera();
    Object.assign(camFrom, cam); camTo.cx = t.cx; camTo.cy = t.cy; camTo.s = t.s; frameBox = t.f;
    camK = instant || reduce ? 1 : 0;
    if (camK === 1) Object.assign(cam, camTo);
  }
  function tween(dt) {
    let busy = false;
    if (posK < 1) {
      posK = Math.min(1, posK + dt / 950);
      for (let i = 0; i < NN; i++) {
        const f = ease(clamp(posK * 1.25 - ((i * 0.618) % 1) * 0.25, 0, 1));
        WX[i] = FX[i] + (GX[i] - FX[i]) * f; WY[i] = FY[i] + (GY[i] - FY[i]) * f;
      }
      busy = true;
    }
    if (camK < 1) {
      camK = Math.min(1, camK + dt / 800);
      const e = ease(camK);
      cam.cx = camFrom.cx + (camTo.cx - camFrom.cx) * e; cam.cy = camFrom.cy + (camTo.cy - camFrom.cy) * e;
      cam.s = Math.exp(Math.log(camFrom.s) + (Math.log(camTo.s) - Math.log(camFrom.s)) * e);
      busy = true;
    }
    return busy;
  }
  const fcx = () => (frameBox ? (frameBox.l + frameBox.r) / 2 : W / 2), fcy = () => (frameBox ? (frameBox.t + frameBox.b) / 2 : H / 2);
  const toX = (wx) => (wx - cam.cx) * cam.s + fcx(), toY = (wy) => (wy - cam.cy) * cam.s + fcy();
  function project() {
    if (SX.length !== NN) { SX = new Float32Array(NN); SY = new Float32Array(NN); }
    const ox = fcx() - cam.cx * cam.s, oy = fcy() - cam.cy * cam.s;
    for (let i = 0; i < NN; i++) { SX[i] = WX[i] * cam.s + ox; SY[i] = WY[i] * cam.s + oy; }
  }

  // ---------- base layer, tweened between steps ----------
  const BASE_KEYS = ['dots', 'regions', 'axes'];
  const BASE_DEFAULT = { dots: 1, regions: 0, axes: 0 };
  const base = { ...BASE_DEFAULT }, baseFrom = { ...base };
  let baseTo = { ...base }, baseK = 1;
  function stepBase(dt) {
    if (baseK >= 1) return false;
    baseK = Math.min(1, baseK + dt / 500);
    BASE_KEYS.forEach((k) => (base[k] = baseFrom[k] + (baseTo[k] - baseFrom[k]) * ease(baseK)));
    return true;
  }
  let hover = -1, selected = -1, dirty = true;
  const focusNode = () => (hover >= 0 ? hover : selected);
  const nodeR = (i) => (DEG[i] ? 2.4 + Math.sqrt(DEG[i]) * 1.0 : 1.7) * (cam.s > 1600 ? Math.min(1.8, Math.sqrt(cam.s / 1600)) : 1);

  function arrowPath(path, heads, a, b, bend, headSize) {
    const x1 = SX[a], y1 = SY[a], x2 = SX[b], y2 = SY[b], dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy);
    if (len < 2) return;
    const cx = (x1 + x2) / 2 - dy * bend, cy = (y1 + y2) / 2 + dx * bend;
    const tx = x2 - cx, ty = y2 - cy, tl = Math.hypot(tx, ty) || 1, ux = tx / tl, uy = ty / tl;
    const back = nodeR(b) + 1.5, ex = x2 - ux * back, ey = y2 - uy * back;
    path.moveTo(x1, y1); path.quadraticCurveTo(cx, cy, ex, ey);
    if (heads && len > 14) {
      const s = headSize || 5;
      heads.moveTo(ex, ey);
      heads.lineTo(ex - ux * s - uy * s * 0.55, ey - uy * s + ux * s * 0.55);
      heads.lineTo(ex - ux * s + uy * s * 0.55, ey - uy * s - ux * s * 0.55);
      heads.closePath();
    }
  }
  function arrows(pairs, color, alpha, width, opts) {
    if (!pairs.length || alpha <= 0.004) return;
    opts = opts || {};
    const path = new Path2D(), heads = opts.noHeads ? null : new Path2D();
    for (const [a, b] of pairs) arrowPath(path, heads, a, b, opts.bend === undefined ? 0.14 : opts.bend, opts.head);
    ctx.globalAlpha = Math.min(1, alpha); ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = width;
    ctx.setLineDash(opts.dash || []); ctx.stroke(path); ctx.setLineDash([]);
    if (heads) ctx.fill(heads);
  }
  function dots(list, color, alpha, scale) {
    if (alpha <= 0.004) return;
    ctx.globalAlpha = Math.min(1, alpha); ctx.fillStyle = color; ctx.beginPath();
    for (const i of list) { const rr = nodeR(i) * (scale || 1); ctx.moveTo(SX[i] + rr, SY[i]); ctx.arc(SX[i], SY[i], rr, 0, 6.2832); }
    ctx.fill();
  }
  let REGIONS = [];
  function computeRegions() {
    const names = { sports: 'Sports', gaming: 'Gaming', tech: 'Tech', politics: 'Politics', gender_culture_war: 'Gender', regional: 'Cities and countries', crypto_finance: 'Crypto', entertainment: 'Entertainment', science: 'Science' };
    REGIONS = Object.keys(names).map((dom) => {
      const ids = range(NN).filter((i) => D.nodes[i].domain === dom);
      const xs = ids.map((i) => MX[i]).sort((a, b) => a - b), ys = ids.map((i) => MY[i]).sort((a, b) => a - b);
      return { label: names[dom], x: xs[xs.length >> 1], y: ys[ys.length >> 1] };
    });
  }
  function drawBase() {
    const mapness = mode === 'map' ? posK : 1 - posK;
    const vis = isNodeChart(cur) ? (1 - 0.85 * layoutness()) : 0;
    if (vis > 0.01) {
      dots(QUIET, C.neutral, base.dots * 0.30 * vis);
      dots(LOUD, C.ink2, base.dots * 0.50 * vis);
    }
    drawPairs();
    if (base.regions > 0.01 && mode === 'map' && isNodeChart(cur)) {
      ctx.globalAlpha = base.regions * mapness * 0.85 * (1 - layoutness()); ctx.fillStyle = C.ink2; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '600 ' + (narrow ? 11 : 13) + 'px ' + FONT;
      REGIONS.forEach((g) => halo(g.label.toUpperCase(), toX(g.x), toY(g.y), 0.08));
      ctx.textAlign = 'left';
    }
    if (base.axes > 0.01) drawAxes(base.axes, mode === 'pre');
  }
  function halo(text, x, y, spacing) {
    ctx.save(); ctx.lineWidth = 4; ctx.strokeStyle = C.night; ctx.lineJoin = 'round';
    if (spacing && 'letterSpacing' in ctx) ctx.letterSpacing = spacing + 'em';
    ctx.strokeText(text, x, y); ctx.fillText(text, x, y); ctx.restore();
  }
  function drawAxes(a, pre) {
    const X = (s) => toX(lx(s)), Y = (v) => toY(ly(v));
    const top = Y(YMAX), bottom = Y(0), left = X(X0), right = X(X1);
    ctx.save(); ctx.globalAlpha = a; ctx.lineWidth = 1; ctx.strokeStyle = C.grid; ctx.fillStyle = C.muted; ctx.font = '12px ' + FONT;
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    for (const v of narrow ? [0.002, 0.01, 0.05, 0.2] : [0.002, 0.005, 0.01, 0.02, 0.05, 0.1, 0.2, 0.5]) {
      const x = X(v); ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, bottom); ctx.stroke(); ctx.fillText(pct(v, v < 0.01 ? 1 : 0), x, bottom + 6);
    }
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    [[0, '0'], [10, '10'], [100, '100'], [1000, '1k'], [10000, '10k']].forEach(([v, t]) => { const y = Y(v); ctx.beginPath(); ctx.moveTo(left, y); ctx.lineTo(right, y); ctx.stroke(); ctx.fillText(t, left - 8, y); });
    const ref = X(D.stats.reference);
    ctx.setLineDash([3, 4]); ctx.strokeStyle = C.neutral; ctx.beginPath(); ctx.moveTo(ref, top - 6); ctx.lineTo(ref, bottom); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = C.ink2; ctx.textAlign = 'left'; ctx.textBaseline = 'bottom'; ctx.fillText('Reddit-wide ' + pct(D.stats.reference, 1), ref + 5, top - 2);
    ctx.font = '500 12.5px ' + FONT; ctx.textAlign = 'right'; ctx.textBaseline = 'top';
    ctx.fillText((pre ? 'Share of its links that are negative, before 2016' : 'Share of its links that are negative') + ' (log scale) →', right, bottom + 24);
    const yTitle = (pre ? 'Links it receives, before 2016' : 'Links it receives') + ' (log scale)';
    if (narrow) { ctx.textAlign = 'left'; ctx.textBaseline = 'bottom'; ctx.fillText('↑ ' + yTitle, left - 26, top - 20); }
    else { ctx.translate(left - 44, top); ctx.rotate(-Math.PI / 2); ctx.textBaseline = 'bottom'; ctx.fillText(yTitle + ' →', 0, 0); }
    ctx.restore();
  }

  // ---------- labels ----------
  let labels = [];
  const label = (i, sub, strong) => labels.push({ i, sub, strong });
  function drawLabels(a) {
    const boxes = [], seen = new Set(), f = focusNode(), list = labels.slice();
    labels = [];
    if (f >= 0) {
      list.unshift({ i: f, strong: true, sub: D.nodes[f].out + D.nodes[f].in ? 'starts ' + D.nodes[f].out + ', receives ' + D.nodes[f].in + ' conflicts' : null });
      outOf[f].concat(inOf[f]).forEach((c) => list.push({ i: c.a === f ? c.b : c.a }));
    }
    ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    for (const L of list) {
      if (seen.has(L.i)) continue;
      seen.add(L.i);
      const x = SX[L.i], y = SY[L.i];
      if (x < 0 || x > W || y < 0 || y > H) continue;
      const big = (L.strong ? '500 12.5px ' : '400 11.5px ') + MONO;
      ctx.font = big;
      const text = 'r/' + NAME[L.i];
      let w = ctx.measureText(text).width;
      if (L.sub) { ctx.font = '11.5px ' + FONT; w = Math.max(w, ctx.measureText(L.sub).width); ctx.font = big; }
      let lx2 = x + nodeR(L.i) + 6; if (lx2 + w > W - 8) lx2 = x - nodeR(L.i) - 6 - w;
      const ly2 = y - nodeR(L.i) - 6, box = [lx2 - 3, ly2 - 9, lx2 + w + 3, ly2 + (L.sub ? 24 : 9)];
      if (!L.strong && boxes.some((b) => !(box[2] < b[0] || box[0] > b[2] || box[3] < b[1] || box[1] > b[3]))) continue;
      boxes.push(box);
      ctx.globalAlpha = a; ctx.fillStyle = L.strong ? C.ink : C.ink2;
      halo(text, lx2, ly2);
      if (L.sub) { ctx.font = '11.5px ' + FONT; ctx.fillStyle = C.muted; halo(L.sub, lx2, ly2 + 15); }
    }
  }
  const glow = (() => {
    const g = document.createElement('canvas'); g.width = g.height = 28;
    const c = g.getContext('2d'), rg = c.createRadialGradient(14, 14, 0, 14, 14, 14);
    rg.addColorStop(0, 'rgba(255,69,0,1)'); rg.addColorStop(0.4, 'rgba(255,69,0,0.65)'); rg.addColorStop(1, 'rgba(255,69,0,0)');
    c.fillStyle = rg; c.fillRect(0, 0, 28, 28); return g;
  })();

  // ---------- units: pairs and triangles of the network that fly into a chart ----------
  const hash = (i) => { const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); };
  function drawLegend(items, a) {
    if (!items || !items.length || a <= 0.01) return;
    ctx.save();
    ctx.globalAlpha = Math.min(1, a);
    ctx.font = '500 11px ' + FONT;
    const padX = 10, gap = 14, sw = 12;
    let totalW = padX * 2 - gap;
    const widths = items.map((it) => { const tw = ctx.measureText(it.label).width; const w = (it.kind === 'ramp' ? 36 : sw) + 6 + tw; totalW += w + gap; return w; });
    const x0 = 12, y0 = 10, h = 26;
    const maxW = W - 24;
    ctx.fillStyle = 'rgba(244, 247, 251, 0.90)';
    ctx.strokeStyle = 'rgba(203, 213, 225, 0.75)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x0, y0, Math.min(totalW, maxW), h, 3);
    else ctx.rect(x0, y0, Math.min(totalW, maxW), h);
    ctx.fill(); ctx.stroke();
    let cx = x0 + padX, cy = y0 + h / 2;
    items.forEach((it, idx) => {
      if (cx + widths[idx] > x0 + maxW - 4) return;
      if (it.kind === 'ring') {
        ctx.strokeStyle = it.color; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.arc(cx + 5, cy, 4.2, 0, 6.2832); ctx.stroke();
      } else if (it.kind === 'line') {
        ctx.strokeStyle = it.color; ctx.lineWidth = 2.2;
        if (it.dash) ctx.setLineDash(it.dash);
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + sw, cy); ctx.stroke();
        ctx.setLineDash([]);
      } else if (it.kind === 'ramp') {
        const g = ctx.createLinearGradient(cx, cy, cx + 36, cy);
        g.addColorStop(0, it.color[0]); g.addColorStop(1, it.color[1]);
        ctx.fillStyle = g; ctx.fillRect(cx, cy - 4, 36, 8);
      } else {
        ctx.fillStyle = it.color;
        ctx.beginPath(); ctx.arc(cx + 5, cy, 4.2, 0, 6.2832); ctx.fill();
      }
      ctx.fillStyle = C.ink2; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText(it.label, cx + (it.kind === 'ramp' ? 42 : sw + 5), cy + 0.5);
      cx += widths[idx] + gap;
    });
    ctx.restore();
  }
  function ctext(t, x, y, o) {
    o = o || {};
    ctx.font = (o.weight || '') + ' ' + (o.size || 12.5) + 'px ' + FONT;
    ctx.fillStyle = o.color || C.ink2; ctx.textAlign = o.align || 'left'; ctx.textBaseline = o.base || 'middle';
    ctx.fillText(t, x, y);
  }
  function cline(x1, y1, x2, y2, color, width, dash) {
    ctx.strokeStyle = color; ctx.lineWidth = width || 1; ctx.setLineDash(dash || []);
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.setLineDash([]);
  }
  function plotBox(padL, padB) {
    const f = frameArea(false);
    return { L: f.l + (padL || 0), R: f.r - 8, T: f.t + 34, B: f.b - (padB || 0), f };
  }
  function units(spec) {
    let items = null, key = '', box = null;
    return function (a) {
      if (!items) items = spec.items().sort((x, y) => (x.color < y.color ? -1 : 1));
      const now = W + 'x' + H;
      if (now !== key) { box = plotBox(spec.padL, spec.padB); spec.layout(box, items); key = now; }
      let color = null;
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        let sx = 0, sy = 0;
        for (const n of it.from) { sx += SX[n]; sy += SY[n]; }
        sx /= it.from.length; sy /= it.from.length;
        const t = clamp((a - hash(i) * 0.4) / 0.6, 0, 1), e = ease(t);
        const x = sx + (it.x - sx) * e, y = sy + (it.y - sy) * e, rr = 1.3 + (it.r - 1.3) * e;
        if (it.color !== color) { color = it.color; ctx.fillStyle = color; }
        ctx.globalAlpha = (it.alpha || 1) * (0.5 + 0.5 * e) * Math.min(1, a * 3);
        ctx.beginPath(); ctx.arc(x, y, rr, 0, 6.2832); ctx.fill();
      }
      ctx.globalAlpha = clamp((a - 0.55) / 0.45, 0, 1);
      if (ctx.globalAlpha > 0) spec.axes(box, items);
      ctx.globalAlpha = 1;
    };
  }
  function triangleIcon(x, y, size, negatives) {
    const p = [[x, y - size], [x - size * 0.9, y + size * 0.6], [x + size * 0.9, y + size * 0.6]];
    [[0, 1], [1, 2], [0, 2]].forEach(([u, v], e) => {
      const neg = e >= 3 - negatives;
      cline(p[u][0], p[u][1], p[v][0], p[v][1], neg ? C.hot : C.calm, 1.8, neg ? [3, 2] : []);
    });
    ctx.fillStyle = C.ink; p.forEach(([px, py]) => { ctx.beginPath(); ctx.arc(px, py, 2.2, 0, 6.2832); ctx.fill(); });
  }
  function signedTriangles() {
    const sign = new Map(), adj = range(NN).map(() => new Set());
    const keyOf = (u, v) => (u < v ? u * 1e5 + v : v * 1e5 + u);
    D.calm.a.forEach((u, k) => { const v = D.calm.b[k]; if (!sign.has(keyOf(u, v))) sign.set(keyOf(u, v), 1); adj[u].add(v); adj[v].add(u); });
    CONF.forEach((c) => { sign.set(keyOf(c.a, c.b), -1); adj[c.a].add(c.b); adj[c.b].add(c.a); });
    const out = [];
    for (let u = 0; u < NN; u++) for (const v of adj[u]) if (v > u) for (const w of adj[v]) if (w > v && adj[u].has(w)) {
      const neg = [keyOf(u, v), keyOf(v, w), keyOf(u, w)].filter((e) => sign.get(e) < 0).length;
      out.push({ nodes: [u, v, w], kind: neg });
    }
    return out;
  }
  function waffle(list, x, y, w, rowsWanted, h) {
    const rows = Math.max(1, rowsWanted || Math.round(Math.sqrt(list.length * h / w))), cols = Math.max(1, Math.ceil(list.length / rows));
    const cell = Math.min(w / cols, h ? h / rows : Infinity);
    list.forEach((it, k) => { it.x = x + (Math.floor(k / rows) + 0.5) * cell; it.y = y + (k % rows + 0.5) * cell; it.r = Math.max(1, Math.min(cell * 0.38, 5)); });
    return { rows, cols, cell, height: rows * cell };
  }

  // ---------- scenes: one picture that changes as the reader scrolls through several cards ----------
  const phase = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
  const makeScene = (beats, draw) => ({ beats, t: 0, target: 0, draw });
  function lgamma(x) {
    const c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
    if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - lgamma(1 - x);
    x -= 1; let a = c[0]; const t = x + 7.5;
    for (let i = 1; i < 9; i++) a += c[i] / (x + i);
    return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a);
  }
  function betacf(a, b, x) {
    const tiny = 1e-300, qab = a + b, qap = a + 1, qam = a - 1;
    let c = 1, d = 1 - qab * x / qap; if (Math.abs(d) < tiny) d = tiny; d = 1 / d; let h = d;
    for (let m = 1; m <= 300; m++) {
      const m2 = 2 * m;
      let aa = m * (b - m) * x / ((qam + m2) * (a + m2));
      d = 1 + aa * d; if (Math.abs(d) < tiny) d = tiny; c = 1 + aa / c; if (Math.abs(c) < tiny) c = tiny; d = 1 / d; h *= d * c;
      aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2));
      d = 1 + aa * d; if (Math.abs(d) < tiny) d = tiny; c = 1 + aa / c; if (Math.abs(c) < tiny) c = tiny; d = 1 / d;
      const del = d * c; h *= del; if (Math.abs(del - 1) < 3e-12) break;
    }
    return h;
  }
  function ibeta(x, a, b) {
    if (x <= 0) return 0; if (x >= 1) return 1;
    const bt = Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x));
    return x < (a + 1) / (a + b + 2) ? bt * betacf(a, b, x) / a : 1 - bt * betacf(b, a, 1 - x) / b;
  }
  function betaQ(p, a, b) {
    let lo = 0, hi = 1;
    for (let i = 0; i < 46; i++) { const m = (lo + hi) / 2; if (ibeta(m, a, b) < p) lo = m; else hi = m; }
    return (lo + hi) / 2;
  }
  function dotAt(x, y, r, color, alpha) {
    if (alpha <= 0.004) return;
    ctx.globalAlpha = Math.min(1, alpha); ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill();
  }
  function withAlpha(alpha, fn) { if (alpha <= 0.004) return; const old = ctx.globalAlpha; ctx.globalAlpha = Math.min(1, alpha); fn(); ctx.globalAlpha = old; }

  // ---------- pairs: every decided pair is an arrow on the map or a dot in a layout ----------
  const lerp = (a, b, t) => a + (b - a) * t;
  let PAIRS = [];
  function preparePairs() {
    const cm = D.calm;
    PAIRS = CONF.map((c) => ({ a: c.a, b: c.b, n: c.n, k: c.k, conflict: true, social: c.social, h: c.h, hl: c.hl, back_n: c.back_n, back_k: c.back_k, lag: c.lag, topic: c.topic }))
      .concat(cm.a.map((a, j) => ({ a, b: cm.b[j], n: cm.n[j], k: cm.k[j], conflict: false, social: cm.social[j], h: cm.h[j], hl: cm.hl[j], back_n: cm.back_n[j], back_k: cm.back_k[j] })));
    PAIRS.forEach((p, i) => { p.i = i; p.share = p.k / p.n; p.seed = hash(i + 11); });
  }
  const hex = (h) => [1, 3, 5].map((o) => parseInt(h.slice(o, o + 2), 16));
  function mix(c1, c2, t) { const a = hex(c1), b = hex(c2); return 'rgb(' + a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',') + ')'; }

  function planeBox() {
    const f = frameArea(false), L = f.l + (narrow ? 34 : 50), R = f.r - 14, T = f.t + 40, B = f.b - 44;
    return { L, R, T, B, X: (n) => L + (R - L) * Math.log10(Math.max(1, n)) / Math.log10(400), Y: (v) => B - (B - T) * Math.sqrt(clamp(v, 0, 1)) };
  }
  function planeAxes(b, a, st) {
    const s = D.stats, frac = st && st.curve ? st.curve() : 1, small = narrow ? 10.5 : 11.5;
    withAlpha(a, () => {
      ctx.fillStyle = 'rgba(37, 99, 235, 0.04)';
      ctx.fillRect(b.L, b.Y(s.threshold), b.R - b.L, b.B - b.Y(s.threshold));
      [0, 0.05, 0.2, 0.5, 1].forEach((v) => { cline(b.L, b.Y(v), b.R, b.Y(v), C.grid); ctext(pct(v), b.L - 8, b.Y(v), { align: 'right', color: C.muted, size: small }); });
      (narrow ? [1, 10, 100, 300] : [1, 3, 10, 30, 100, 300]).forEach((n) => ctext(String(n), b.X(n), b.B + 14, { align: 'center', color: C.muted, size: small }));
      ctext('links from A to B (log scale)', (b.L + b.R) / 2, b.B + 32, { align: 'center', color: C.muted, size: small });
      ctext('share of links that are hostile (sqrt scale)', b.L, b.T - 20, { color: C.muted, size: small });
      cline(b.L, b.Y(s.threshold), b.R, b.Y(s.threshold), C.flag, 1, [4, 4]);
      ctext('1.75 × usual = ' + pct(s.threshold, 1), b.R, b.Y(s.threshold) + 11, { align: 'right', color: C.flag, size: small });
      if (frac > 0) {
        const cv2 = s.definition.curve, upto = Math.max(1, Math.round(cv2.n.length * frac));
        ctx.strokeStyle = C.flag; ctx.lineWidth = 2.5; ctx.beginPath();
        for (let k = 0; k < upto; k++) {
          if (cv2.n[k] > 400) break;
          (k ? ctx.lineTo(b.X(cv2.n[k]), b.Y(cv2.share[k])) : ctx.moveTo(b.X(cv2.n[k]), b.Y(cv2.share[k])));
        }
        ctx.stroke();
        if (frac > 0.95 && !narrow) ctext('fewest hostile links for a conflict', b.X(Math.min(340, cv2.n[cv2.n.length - 1])), b.Y(cv2.share[Math.min(cv2.n.length - 1, cv2.n.findIndex((v) => v >= 300) || cv2.n.length - 1)]) - 24, { align: 'right', color: C.flag, size: 12, weight: 600 });
      }
    });
  }
  const PLANE = { box: planeBox, pos: (p, b) => [b.X(p.n), b.Y(p.share)], axes: planeAxes };

  function simBox() {
    const f = frameArea(false), L = f.l + (narrow ? 64 : 96), R = f.r - 14, T = f.t + 40, B = f.b - 44;
    return { L, R, T, B, X: (v) => L + (R - L) * (clamp(v, -0.6, 1) + 0.6) / 1.6, rowY: (r) => T + (B - T) * (r + 0.5) / 2, band: (B - T) / 2 };
  }
  const SIM = {
    box: simBox,
    pos: (p, b) => (p.social === null || p.social === undefined ? null : [b.X(p.social), b.rowY(p.conflict ? 0 : 1) + (p.seed - 0.5) * b.band * 0.72]),
    axes(b, a, st) {
      const small = narrow ? 10.5 : 11.5, means = st && st.means ? st.means() : [[D.stats.similarity.social.conflict, 0, 'average'], [D.stats.similarity.social.calm, 1, 'average']];
      withAlpha(a, () => {
        [-0.5, 0, 0.5, 1].forEach((t) => { cline(b.X(t), b.T, b.X(t), b.B, C.grid); ctext(t.toFixed(1), b.X(t), b.B + 14, { align: 'center', color: C.muted, size: small }); });
        ctext('less alike  ←  social similarity  →  more alike', (b.L + b.R) / 2, b.B + 32, { align: 'center', color: C.muted, size: small });
        ctext('conflicts', b.L - 10, b.rowY(0), { align: 'right', color: C.hot, weight: 600, size: 13 });
        ctext('calm pairs', b.L - 10, b.rowY(1), { align: 'right', color: C.calm, weight: 600, size: 13 });
        means.forEach(([m, row, name]) => {
          const y = b.rowY(row), h = b.band * 0.42;
          cline(b.X(m), y - h, b.X(m), y + h, C.night, 5);
          cline(b.X(m), y - h, b.X(m), y + h, C.ink, 2.5);
          ctx.font = '600 12.5px ' + FONT; ctx.fillStyle = C.ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          halo(name + ' ' + dec(m), b.X(m), y - h - 10);
        });
      });
    } };

  let lagSlot = null;
  const LAG = {
    box() {
      const f = frameArea(false), L = f.l + 10, R = f.r - 14, T = f.t + 46, B = f.b - 48;
      if (!lagSlot) {
        lagSlot = {}; const counts = new Array(36).fill(0);
        const allLag = PAIRS.filter((p) => p.conflict && p.lag !== null);
        LAG.targetFirst = allLag.filter((p) => p.lag < 0).length;
        const posLag = allLag.filter((p) => p.lag >= 0).sort((x, y) => x.lag - y.lag);
        LAG.nPos = posLag.length;
        posLag.forEach((p) => { const col = Math.min(35, Math.floor(p.lag / 30)); lagSlot[p.i] = { col, k: counts[col]++ }; });
        LAG.most = Math.max(1, Math.max.apply(null, counts)); LAG.first = counts[0];
      }
      const colW = (R - L) / 36, cell = Math.min(colW * 0.92, (B - T - 32) / Math.max(1, LAG.most));
      return { L, R, T, B, colW, cell, X: (d) => L + colW * d / 30 };
    },
    pos(p, b) { const s = lagSlot[p.i]; return s ? [b.L + (s.col + 0.5) * b.colW, b.B - (s.k + 0.5) * b.cell] : null; },
    axes(b, a) {
      const ans = D.stats.answers, small = narrow ? 10.5 : 11.5;
      withAlpha(a, () => {
        cline(b.L, b.B, b.R, b.B, C.neutral);
        [0, 180, 360, 540, 720, 900, 1080].forEach((d) => ctext(String(d), b.X(d), b.B + 14, { align: 'center', color: C.muted, size: small }));
        ctext('days from first attack to first negative reply (30-day bins)', (b.L + b.R) / 2, b.B + 32, { align: 'center', color: C.muted, size: small });
        ctext(LAG.nPos + ' pairs where attacker struck first (' + LAG.targetFirst + ' others had target negative earlier)', b.L, b.T - 10, { color: C.muted, size: small });
        const xm = b.X(ans.lag_median);
        cline(xm, b.T + 8, xm, b.B, C.ink, 1.5, [4, 3]);
        ctext('median: ' + Math.round(ans.lag_median) + ' days', xm + 6, b.T + 14, { color: C.ink, size: 12.5, weight: 600 });
        ctext('≤ 30d (' + LAG.first + ')', b.L + 2, b.B - LAG.first * b.cell - 12, { align: 'left', color: C.teal, size: 11.5, weight: 600 });
      });
    } };

  function styleOf(st, p) {
    const s = st && st.pairs ? st.pairs(p) : false;
    if (s === false || s === undefined) return [C.neutral, 0];
    if (s === null) return [C.neutral, st.layout ? 0.2 : 0.06];
    return Array.isArray(s) ? s : [s, st.layout ? 0.9 : 0.75];
  }
  const posOf = (st, p, b) => (st && st.layout ? st.layout.pos(p, b) : null);
  let layerFrom = null;
  function shape(g, p, f, to, t) {
    if (!g) return;
    if (!f && !to) {
      if (g.alpha >= 0.42) arrowPath(g.line, g.head, p.a, p.b, 0.14, g.alpha >= 0.75 ? 5 : 4);
      else { g.line.moveTo(SX[p.a], SY[p.a]); g.line.lineTo(SX[p.b], SY[p.b]); }
      return;
    }
    let x, y, m;
    if (f && to) { x = lerp(f[0], to[0], t); y = lerp(f[1], to[1], t); m = 1; }
    else if (to) { x = to[0]; y = to[1]; m = t; } else { x = f[0]; y = f[1]; m = 1 - t; }
    const ax = SX[p.a], ay = SY[p.a], bx = SX[p.b], by = SY[p.b];
    if (m < 1) { g.line.moveTo(lerp(ax, x, m), lerp(ay, y, m)); g.line.lineTo(lerp(bx, x, m), lerp(by, y, m)); }
    if (m > 0.05) {
      const cx = m < 1 ? lerp((ax + bx) / 2, x, m) : x, cy = m < 1 ? lerp((ay + by) / 2, y, m) : y, rr = (narrow ? 1.7 : 2.3) * m;
      g.dot.moveTo(cx + rr, cy); g.dot.arc(cx, cy, rr, 0, 6.2832);
    }
  }
  function drawPairs() {
    const A = layerFrom || cur, ba = A.layout && A.layout.box(), bb = cur.layout && cur.layout.box();
    const buckets = new Map();
    const bucket = (color, alpha) => {
      const q = Math.round(alpha * 20) / 20;
      if (q <= 0) return null;
      const key = color + '|' + q;
      let g = buckets.get(key);
      if (!g) { g = { color, alpha: q, line: new Path2D(), head: new Path2D(), dot: new Path2D() }; buckets.set(key, g); }
      return g;
    };
    for (const p of PAIRS) {
      const t = sp >= 1 ? 1 : ease(clamp(sp * 1.4 - p.seed * 0.4, 0, 1));
      const f = posOf(A, p, ba), to = posOf(cur, p, bb), sf = styleOf(A, p), stt = styleOf(cur, p);
      if (sf[0] === stt[0]) shape(bucket(stt[0], lerp(sf[1], stt[1], t)), p, f, to, t);
      else { shape(bucket(sf[0], sf[1] * (1 - t)), p, f, to, t); shape(bucket(stt[0], stt[1] * t), p, f, to, t); }
    }
    const list = Array.from(buckets.values()).sort((x, y) => x.alpha - y.alpha);
    for (const g of list) {
      ctx.globalAlpha = g.alpha; ctx.strokeStyle = g.color; ctx.fillStyle = g.color; ctx.lineWidth = g.alpha >= 0.75 ? 1.5 : g.alpha >= 0.42 ? 1.0 : 0.55;
      ctx.stroke(g.line); ctx.fill(g.head); ctx.fill(g.dot);
    }
    ctx.globalAlpha = 1;
    const e = sp >= 1 ? 1 : ease(sp);
    if (A !== cur && A.layout && A.layout !== cur.layout) A.layout.axes(ba, 1 - e, A);
    if (cur.layout) cur.layout.axes(bb, A.layout === cur.layout ? 1 : e, cur);
  }
  const layoutness = () => { const e = sp >= 1 ? 1 : ease(sp), A = layerFrom || cur; return lerp(A.layout ? 1 : 0, cur.layout ? 1 : 0, e); };

  // ---------- the scene that defines a conflict ----------
  function ruleScene() {
    const s = D.stats, pair = D.replay[0], seq = pair.seq_ab, nAll = seq.length;
    const m = s.prior_weight, ref = s.reference, thr = s.threshold;
    const cum = [0]; seq.forEach((v) => cum.push(cum[cum.length - 1] + v));
    const ivs = range(nAll + 1).map((n) => [betaQ(0.05, m * ref + cum[n], m * (1 - ref) + n - cum[n]), betaQ(0.95, m * ref + cum[n], m * (1 - ref) + n - cum[n])]);
    const firstConflict = ivs.findIndex((iv, n) => n > 0 && iv[0] > thr);
    const status = (n) => (ivs[n][0] > thr ? 'conflict' : ivs[n][1] < thr ? 'calm' : 'not enough evidence yet');
    const statusColor = (n) => (ivs[n][0] > thr ? C.hot : ivs[n][1] < thr ? C.calm : C.ink2);
    return makeScene(5, function (t, a) {
      const f = frameArea(false), L = f.l, R = f.r - 10, T = f.t + 10;
      const p0 = phase(t, 0.05, 0.85), p1 = phase(t, 1, 1.6), p2 = phase(t, 2, 2.92);
      const top = (1 - phase(t, 3, 3.3)) * a;
      const nSeen = t < 2 ? nAll : t < 3 ? Math.max(1, Math.round(1 + (nAll - 1) * p2 * p2)) : t < 4 ? Math.max(1, Math.round(1 + (nAll - 1) * phase(t, 3.25, 3.95))) : nAll;
      const ia = pair.a, ib = pair.b;

      arrows([[ia, ib]], C.hot, (1 - p0) * a, 2.6, { head: 9 });
      if (t < 1.2) { label(ia, null, true); label(ib, null, true); }

      const cols = narrow ? 28 : 25;
      const rowsNeeded = Math.ceil(nAll / cols);
      const cell = Math.min((R - L) / cols, (H * (narrow ? 0.24 : 0.28)) / rowsNeeded, narrow ? 13 : 19);
      const x0 = L, y0 = T + (narrow ? 2 : 6);
      for (let k = 0; k < nAll; k++) {
        const e = ease(clamp(p0 * 1.6 - (k / nAll) * 0.6, 0, 1));
        const fx = SX[ia] + (SX[ib] - SX[ia]) * (k + 0.5) / nAll, fy = SY[ia] + (SY[ib] - SY[ia]) * (k + 0.5) / nAll;
        const tx = x0 + (k % cols + 0.5) * cell, ty = y0 + (Math.floor(k / cols) + 0.5) * cell;
        dotAt(fx + (tx - fx) * e, fy + (ty - fy) * e, 1.5 + (cell * 0.36 - 1.5) * e, seq[k] ? C.hot : C.neutral, top * (k < nSeen ? 1 : 0.16) * (0.4 + 0.6 * e));
      }
      const stripB = y0 + rowsNeeded * cell;
      withAlpha(top * phase(t, 0.6, 0.9), () => ctext(narrow ? 'Each dot is one link. Red ones are hostile.' : 'Each dot is one link from r/' + NAME[ia] + ' to r/' + NAME[ib] + ', in time order. Red ones are hostile.', L, stripB + (narrow ? 12 : 16), { color: C.ink2, size: narrow ? 11 : 12 }));

      const sy = Math.min(H - (narrow ? 72 : 115), stripB + (narrow ? 76 : 122)), SXs = (v) => L + (R - L - 10) * Math.min(v, 0.7) / 0.7;
      withAlpha(top * p1, () => {
        cline(L, sy, R - 10, sy, C.neutral);
        [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7].forEach((v) => { cline(SXs(v), sy - 4, SXs(v), sy + 4, C.neutral); ctext(pct(v), SXs(v), sy + 14, { align: 'center', color: C.muted, size: narrow ? 10 : 11 }); });
        cline(SXs(ref), sy - (narrow ? 18 : 26), SXs(ref), sy, C.ink2, 1.5, [2, 3]);
        ctext('all of Reddit ' + pct(ref, 1), SXs(ref) - 6, sy - (narrow ? 18 : 26), { align: 'right', color: C.ink2, size: narrow ? 10.5 : 11.5 });
        cline(SXs(thr), sy - (narrow ? 32 : 44), SXs(thr), sy + 6, C.flag, 2, [5, 4]);
        ctext('1.75 × usual = ' + pct(thr, 1), SXs(thr) + 6, sy - (narrow ? 32 : 44), { align: 'left', color: C.flag, size: narrow ? 10.5 : 11.5, weight: 600 });
        const share = cum[nSeen] / nSeen, x = t < 2 ? L + (SXs(share) - L) * ease(p1) : SXs(share);
        ctext(cum[nSeen] + ' of ' + nSeen + ' links hostile = ' + pct(share), L, stripB + (narrow ? 30 : 44), { color: C.ink, size: narrow ? 13 : 14.5, weight: 700 });
        if (t >= 2) {
          const iv = ivs[nSeen], ba = phase(t, 2, 2.12);
          withAlpha(top * ba, () => {
            ctx.fillStyle = statusColor(nSeen); ctx.globalAlpha = top * ba * 0.35;
            ctx.fillRect(SXs(iv[0]), sy - 9, Math.max(2, SXs(iv[1]) - SXs(iv[0])), 18);
            ctx.globalAlpha = top * ba;
            cline(SXs(iv[0]), sy - 12, SXs(iv[0]), sy + 12, statusColor(nSeen), 2.5);
            cline(SXs(iv[1]), sy - 12, SXs(iv[1]), sy + 12, statusColor(nSeen), 2.5);
            ctext('90% sure the share is between ' + pct(iv[0]) + ' and ' + pct(iv[1]), L, sy + (narrow ? 34 : 46), { color: C.ink2, size: narrow ? 11.5 : 12.5 });
            ctext(status(nSeen), L, sy + (narrow ? 52 : 68), { color: statusColor(nSeen), size: narrow ? 13.5 : 15.5, weight: 700 });
            if (nSeen >= firstConflict && firstConflict > 0) ctext('(a conflict from link ' + firstConflict + ' on)', L + ctx.measureText(status(nSeen)).width + 12, sy + (narrow ? 52 : 68), { color: C.muted, size: narrow ? 11 : 12 });
          });
        }
        dotAt(x, sy, 6.5, C.ink, top * p1);
      });

      if (t >= 3) {
        const b = planeBox(), pa = a * phase(t, 3, 3.3);
        withAlpha(a * phase(t, 4.6, 4.9), () => {
          ctext(fmt(s.conflicts) + ' conflicts above the line', b.R, b.T + 4, { align: 'right', color: C.hot, size: 14, weight: 700 });
          ctext(fmt(s.calm) + ' calm pairs below ' + pct(thr, 1), b.R, b.Y(0.02), { align: 'right', color: C.calm, size: 14, weight: 700 });
        });
        withAlpha(pa, () => {
          ctx.strokeStyle = C.ink; ctx.lineWidth = 1.5; ctx.beginPath();
          for (let n = 1; n <= nSeen; n++) (n > 1 ? ctx.lineTo(b.X(n), b.Y(cum[n] / n)) : ctx.moveTo(b.X(n), b.Y(cum[n] / n)));
          ctx.stroke();
          const iv = ivs[nSeen];
          cline(b.X(nSeen), b.Y(iv[0]), b.X(nSeen), b.Y(iv[1]), statusColor(nSeen), 4);
          dotAt(b.X(nSeen), b.Y(cum[nSeen] / nSeen), 6, C.ink, pa);
          const onRight = b.X(nSeen) > b.R - 260;
          ctext('r/' + NAME[ia] + ' → r/' + NAME[ib] + (t < 4 ? ', ' + nSeen + ' links: ' + status(nSeen) : ''), b.X(nSeen) + (onRight ? -10 : 10), b.Y(cum[nSeen] / nSeen) - 14, { color: C.ink, size: 12.5, weight: 600, align: onRight ? 'right' : 'left' });
        });
      }
    });
  }

  // ---------- the scene where conflicts move from 2014-15 to 2016-17 ----------
  function lastScene() {
    const P = D.persistence, n = P.a.length;
    const color = (c) => (c === 2 ? C.hot : C.calm);
    const order = range(n).sort((x, y) => (P.before[x] + P.after[x]) - (P.before[y] + P.after[y]));
    return makeScene(2, function (t, a) {
      const b = planeBox(), u = ease(phase(t, 1.05, 1.85)), show = a * phase(t, 0, 0.4);
      withAlpha(show * 0.14, () => ctext(u < 0.5 ? '2014–2015' : '2016–2017', b.R, b.T + 28, { align: 'right', color: C.ink, size: narrow ? 34 : 58, weight: 800 }));
      for (const k of order) {
        const x0 = b.X(P.n0[k]), y0 = b.Y(P.k0[k] / P.n0[k]), x1 = b.X(P.n1[k]), y1 = b.Y(P.k1[k] / P.n1[k]);
        const changed = P.before[k] !== P.after[k], c = u < 0.5 ? color(P.before[k]) : (changed ? (P.after[k] === 2 ? C.teal : C.ink2) : color(P.after[k]));
        const big = P.before[k] === 2 || P.after[k] === 2;
        if (big && u > 0) { ctx.globalAlpha = show * 0.42; cline(x0, y0, lerp(x0, x1, u), lerp(y0, y1, u), c, 1.1); }
        dotAt(lerp(x0, x1, u), lerp(y0, y1, u), big ? 3.6 : 1.9, c, show * (big ? 0.95 : 0.24));
      }
      const elsIdx = IDX.enoughlibertarianspam, libIdx = IDX.libertarian;
      const heroK = range(n).find((k) => P.a[k] === elsIdx && P.b[k] === libIdx);
      if (heroK !== undefined) {
        const hx0 = b.X(P.n0[heroK]), hy0 = b.Y(P.k0[heroK] / P.n0[heroK]);
        const hx1 = b.X(P.n1[heroK]), hy1 = b.Y(P.k1[heroK] / P.n1[heroK]);
        const hx = lerp(hx0, hx1, u), hy = lerp(hy0, hy1, u);
        withAlpha(show, () => {
          if (u > 0.02) cline(hx0, hy0, hx, hy, C.ink, 2);
          ctx.strokeStyle = C.ink; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(hx, hy, 6.5, 0, 6.2832); ctx.stroke();
          dotAt(hx, hy, 4, C.hot, show);
          ctext('r/enoughlibertarianspam → r/libertarian', hx + 10, hy - 10, { color: C.ink, size: 11.5, weight: 600 });
        });
      }
      const Pa = D.stats.answers.persistence;
      withAlpha(a * phase(t, 1.75, 1.95), () => {
        ctext(Pa.conflict_conflict + ' of ' + (Pa.conflict_conflict + Pa.conflict_calm) + ' conflicts are still conflicts', b.R, b.T + (narrow ? 62 : 76), { align: 'right', color: C.hot, size: 13.5, weight: 700 });
        ctext(Pa.calm_conflict + ' of ' + (Pa.calm_calm + Pa.calm_conflict) + ' calm pairs became one', b.R, b.T + (narrow ? 80 : 96), { align: 'right', color: C.teal, size: 12.5, weight: 600 });
      });
      drawLegend([
        { color: C.hot, label: 'stayed conflict' },
        { color: C.teal, label: 'became conflict' },
        { color: C.ink2, label: 'cooled down' },
        { color: C.calm, label: 'stayed calm' },
      ], a * phase(t, 1.0, 1.4));
    });
  }

  // ---------- the story ----------
  const STEPS = [];
  const S = (s) => STEPS.push(s);
  const all = () => range(NN);
  let exploreView = 'map', topicFocus = -1, randomGroup = [];
  const TOPIC_COLORS = ['#ee6677', '#4477aa', '#228833', '#ccbb44', '#aa3377', '#66ccee'];
  const kicker = (t) => '<span class="kicker">' + t + '</span>';
  const confCalm = (p) => (p.conflict ? [C.hot, 0.46] : [C.calm, 0.08]);
  const confCalmPlot = (p) => (p.conflict ? [C.hot, 0.9] : [C.calm, 0.26]);
  function iconSvg(neg) {
    const p = [[20, 4], [5, 30], [35, 30]];
    return '<svg class="icon" viewBox="0 0 40 34" aria-hidden="true">' + [[0, 1], [1, 2], [0, 2]].map(([u, v], e) => {
      const bad = e >= 3 - neg;
      return '<line x1="' + p[u][0] + '" y1="' + p[u][1] + '" x2="' + p[v][0] + '" y2="' + p[v][1] + '" stroke="' + (bad ? C.hot : C.calm) + '" stroke-width="2.4"' + (bad ? ' stroke-dasharray="4 3"' : '') + '/>';
    }).join('') + p.map(([x, y]) => '<circle cx="' + x + '" cy="' + y + '" r="3.4" fill="' + C.ink + '"/>').join('') + '</svg>';
  }
  function buildSteps() {
    const s = D.stats, N = D.nodes;
    const sim = s.similarity, ans = s.answers, B = s.balance, F = s.forecast, O = s.other;
    const linkLabels = s.labels['link is hostile (attack or criticism)'];
    const bar = (name, value, max, cls, text) => '<span>' + name + '</span><span class="track"><i class="' + (cls || '') + '" style="width:' + (100 * value / max).toFixed(1) + '%"></i></span><b>' + text + '</b>';
    const legend = (items) => '<div class="legend">' + items.map(([color, text, kind]) => '<span><i class="' + (kind || '') + '" style="background:' + color + '"></i>' + text + '</span>').join('') + '</div>';
    const mapAll = () => fitCamera(all(), { trim: 0.01 });
    const aggressive = range(NN).filter((i) => N[i].aggressive);
    const isAgg = new Uint8Array(NN); aggressive.forEach((i) => (isAgg[i] = 1));

    S({ id: 'title', cls: 'title', chapter: 'conflict', bar: 'Overview · Reddit user-embedding map',
      html: kicker('Overview') + '<h2>The Reddit network</h2>' +
        '<p>Each dot is one of the ' + fmt(s.analysis_set) + ' most active English-speaking subreddits, placed so communities that share many users sit close together. Red arrows are <span class="hot">conflicts</span> and blue lines are <span class="calm">calm pairs</span>.</p>' +
        '<p class="hint">Scroll through the cards (or click the step dots above) to step through each view. Hover any dotted <code>r/name</code> mention to highlight it on the map.</p>',
      camera: mapAll, base: { regions: 0.6 }, pairs: confCalm,
      overlay(a) { drawLegend([{ kind: 'line', color: C.hot, label: 'conflict' }, { kind: 'line', color: C.calm, label: 'calm pair' }], a); } });

    const rule = ruleScene(), pairCam = () => fitCamera([D.replay[0].a, D.replay[0].b], { minSide: 0.12, pad: 1.6 });
    const ruleText = [
      kicker('Defining conflict') + '<h2>When do we call it a conflict?</h2>' +
        '<p>Every arrow on the map is a pair of communities, and every pair is made of links. Let us open one arrow, from ' + r(D.replay[0].a) + ' to ' + r(D.replay[0].b) + '. Each dot is one of its ' + D.replay[0].n_ab + ' links, in the order they were posted, and the red ones are hostile (SNAP negative links labelled as attack or criticism).</p>',
      '<p>' + D.replay[0].seq_ab.reduce((x, y) => x + y, 0) + ' of these ' + D.replay[0].n_ab + ' links are hostile. Across our active Reddit set, only ' + pct(s.reference, 1) + ' of links are hostile, so this pair is far above usual.</p><p>We want a rule that says when a pair is <i>clearly</i> above usual. We call a pair a conflict when its share is above 1.75 times the usual share, which is ' + pct(s.threshold, 1) + '.</p>',
      '<p>However, a few links can be hostile by chance. Watch the links arrive one by one: with the first links, the band of likely shares is wide, so we cannot decide yet. As more links arrive, the band gets narrower.</p><p>We call the pair a <span class="hot">conflict</span> once we are 90% sure that its share is above ' + pct(s.threshold, 1) + ', and <span class="calm">calm</span> once we are 90% sure that it is below. The band comes from a beta-binomial model' + fn(1) + '.</p><div class="step-actions"><button type="button" class="step-btn" data-replay="rule-2">↻ Replay link arrival</button></div>',
      '<p>We can draw the same story on a plane, with the number of links across (log scale) and the share of hostile links up (square-root scale). The pair leaves a trail as its links arrive, and the vertical bar is its 90% band.</p><p>The amber curve is the smallest share that makes a pair a conflict. With few links a pair needs a very high share; with many links it only needs to be a little above ' + pct(s.threshold, 1) + '.</p>',
      '<h2>434 conflicts rise above the threshold</h2><p>Now we apply this rule to every pair on the map, turning each arrow into a dot on the plane.</p><p>We find <span class="num hot">' + fmt(s.conflicts) + '</span> conflicts above the amber curve and ' + fmt(s.calm) + ' calm pairs below. The other ' + fmt(s.undetermined) + ' pairs exchange too few links to decide. From now on, we return to this plane and to the map to answer each question.</p>'];
    ruleText.forEach((html, beat) => S({ id: 'rule-' + beat, html, scene: rule, beat,
      stagePost: () => ({ html: clipCard({ a: 'enoughlibertarianspam', b: 'libertarian', head: 'Our running example', flair: 'Hostile', metric: '54/213', metricLbl: 'hostile', title: titleOf('enoughlibertarianspam', 'libertarian', 0), meta: '54 of 213 links hostile (25%) · crosses 10.3% threshold' }) }),
      overlay: (a) => rule.draw(rule.t, a),
      camera: beat < 3 ? pairCam : mapAll,
      layout: beat >= 3 ? PLANE : null,
      curve: () => (beat === 3 ? phase(rule.t, 3.35, 3.7) : 1),
      base: { dots: beat === 0 ? 0.5 : 0.1 },
      pairs: beat === 4 ? confCalmPlot : beat === 0 ? () => null : () => false }));

    const hostileColor = (p) => { const q = Math.round(4 * p.h / p.hl) / 4; return mix('#8c99a6', C.hot, q); };
    S({ id: 'labels',
      html: kicker('Defining conflict') + '<h2>Are these links really hostile?</h2>' +
        '<p>A negative post is not always hostile to the other community, because it can also simply point to a bad post there. We used Claude Haiku to label each negative link as hostile or neutral with our own rules' + fn(2) + '. The plane now colours each pair by the share of its negative links that are hostile, from grey (none) to red (all).</p>' +
        '<p>In conflicts, <span class="num hot">' + pct(s.hostile.conflict) + '</span> of the negative links are hostile, compared to ' + pct(s.hostile.calm) + ' between calm pairs. So the pairs above the amber line are the hostile ones, and our rule does pick out hostility.</p>' +
        '<div class="bars"><span class="head">How often two labels agree, on 120 links that five of us labelled by hand</span>' + bar('Haiku and us', linkLabels.agree_model, 1, 'hot', pct(linkLabels.agree_model)) + bar('two of us', linkLabels.agree_us, 1, '', pct(linkLabels.agree_us)) + '</div>' +
        '<p>Haiku agrees with us more often than two of us agree with each other, so we trust these labels.</p>',
      camera: mapAll, layout: PLANE, base: { dots: 0.1 },
      pairs: (p) => (p.hl > 0 ? [hostileColor(p), 0.36 + 0.59 * (p.h / p.hl)] : null),
      overlay(a) { drawLegend([{ kind: 'ramp', color: ['#8c99a6', C.hot], label: '0% → 100% hostile' }, { kind: 'line', color: C.flag, label: 'conflict threshold' }], a); } });

    const topicRows = D.topics.names.map((name, t) => ({ name, t, n: D.topics.counts[t] })).sort((x, y) => y.n - x.n);
    const topicShort = (name) => ({
      'Gender and feminism': 'Gender',
      'Politics and the economy': 'Politics',
      'Games and their parodies': 'Games',
      'Karma and reposts': 'Reposts',
      'GMOs and science': 'Science',
      'Conspiracy theories': 'Conspiracy',
    }[name] || name);
    const topicCanvasLegend = topicRows.filter((r) => r.n >= 6).map((r) => ({ color: TOPIC_COLORS[r.t], label: topicShort(r.name) })).concat([{ color: C.neutral, label: 'other / unclear' }]);
    S({ id: 'topics',
      html: kicker('What conflicts are about') + '<h2>What do they fight about?</h2>' +
        '<p>The dots of the plane go back to the map, where communities that share users sit close together. We put together the post titles of each conflict and looked for topics, which are groups of words that often appear together (TF-IDF and NMF)' + fn(3) + '. Politics and gender are by far the largest topics. Tap a topic to filter the map, or click any community to read a real post. ' + readPost('topics') + '</p>' +
        '<div class="topics" role="group" aria-label="Topics">' + topicRows.map((r) => '<button type="button" class="topic" data-t="' + r.t + '" aria-pressed="false"><i style="background:' + TOPIC_COLORS[r.t] + '"></i><span>' + esc(r.name) + '</span><b>' + r.n + '</b></button>').join('') + '</div>' +
        '<p class="hint">The other ' + D.topics.unclear + ' conflicts have no clear topic (grey).</p>',
      stagePost: () => ({ html: topicClipHtml(topicFocus) }),
      camera: mapAll, base: { dots: 0.8, regions: 0.45 },
      enter() { setTopic(-1); },
      pairs: (p) => {
        if (!p.conflict) return false;
        const on = topicFocus < 0 || topicFocus === p.topic;
        return on ? (p.topic < 0 ? [C.neutral, topicFocus >= 0 ? 0.5 : 0.22] : [TOPIC_COLORS[p.topic], topicFocus >= 0 ? 0.92 : 0.58]) : null;
      },
      overlay(a) { drawLegend(topicCanvasLegend, a); } });

    const maxWordZ = Math.max(Math.abs(s.words.conflict_z[0]), Math.abs(s.words.calm_z[0]));
    const wordRows = (words, z, cls) => words.map((w, k) => '<span>' + esc(w) + '</span><span class="track"><i class="' + cls + '" style="width:' + (100 * Math.abs(z[k]) / maxWordZ).toFixed(1) + '%"></i></span><b>' + (z[k] > 0 ? '+' : '') + z[k].toFixed(1) + '</b>').join('');
    const G = s.groups, topicOf = (t) => (t >= 0 ? TOPIC_COLORS[t] : C.neutral);
    QX = Float32Array.from(N, (n) => n.lx); QY = Float32Array.from(N, (n) => n.ly);
    const groupTopic = N.map((n) => G.group_topic[n.louvain]);
    const groupShare = (() => {
      const total = {}, hit = {};
      PAIRS.forEach((p) => { if (!p.conflict || p.topic < 0) return; const g = N[p.a].louvain; total[g] = (total[g] || 0) + 1; if (G.group_topic[g] === p.topic) hit[g] = (hit[g] || 0) + 1; });
      return N.map((n) => (total[n.louvain] ? (hit[n.louvain] || 0) / total[n.louvain] : 0));
    })();
    const matches = (p) => p.topic >= 0 && groupTopic[p.a] === p.topic;
    const linkCam = () => fitCamera([0], { mode: 'groups', box: [0, 0, 1, 1], pad: 1.04 });
    const linkTopicCentroids = D.topics.names.map((name, t) => {
      const ids = range(NN).filter((i) => groupTopic[i] === t && groupShare[i] > 0.5);
      if (ids.length < 40) return null;
      const xs = ids.map((i) => QX[i]).sort((a, b) => a - b);
      const ys = ids.map((i) => QY[i]).sort((a, b) => a - b);
      return { t, label: topicShort(name).toUpperCase(), color: TOPIC_COLORS[t], x: xs[xs.length >> 1], y: ys[ys.length >> 1] };
    }).filter(Boolean);
    const drawLinkTopicLabels = (a) => {
      if (a <= 0.01) return;
      ctx.save();
      ctx.globalAlpha = Math.min(1, a);
      ctx.font = '700 ' + (narrow ? 11.5 : 13) + 'px ' + FONT;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      linkTopicCentroids.forEach((c) => {
        ctx.fillStyle = c.color;
        halo(c.label, toX(c.x), toY(c.y), 0.08);
      });
      ctx.restore();
    };
    const linkCanvasLegend = D.topics.names.map((n, t) => ({ color: TOPIC_COLORS[t], label: topicShort(n), n: D.topics.counts[t] })).filter((r) => r.n >= 10).concat([{ color: C.neutral, label: 'other / mixed' }]);
    const sameColour = (a) => {
      for (let i = 0; i < NN; i++) {
        const t = groupTopic[i];
        if (t === undefined) continue;
        ctx.globalAlpha = a * (t >= 0 && groupShare[i] > 0.5 ? 0.9 : 0.3); ctx.fillStyle = topicOf(t); ctx.beginPath(); ctx.arc(SX[i], SY[i], nodeR(i) + 0.6, 0, 6.2832); ctx.fill();
      }
    };
    const kia = IDX.kotakuinaction, mra = IDX.mensrights;
    S({ id: 'links-0',
      html: kicker('What conflicts are about') + '<h2>Do the links tell the same story?</h2>' +
        '<p>We gave each conflict a topic by reading the titles of its posts. Now we try to find the same topics with different data, without reading anything, only from who links to whom.</p>' +
        '<p>For this, the subreddits move to a second map. They are the same subreddits, but now two of them are close when they link to the same communities (t-SNE of the links), and not when they share users. The arrows keep the colour of their topic from the text.</p>',
      mode: 'groups', camera: linkCam, base: { dots: 0.5 },
      pairs: (p) => (p.conflict ? (p.topic >= 0 ? [topicOf(p.topic), 0.58] : [C.neutral, 0.2]) : false),
      overlay(a) { drawLinkTopicLabels(a * 0.85); drawLegend(linkCanvasLegend, a); } });
    S({ id: 'links-1',
      html: '<p>Then Louvain splits this map into groups of subreddits that link mostly to each other. It finds ' + G.louvain_groups + ' groups, and ' + pct(G.inside) + ' of all links stay inside a group, compared to ' + pct(G.inside_expected) + ' if links were random.</p>' +
        '<p>Louvain does not know the topics, so its groups have no names. To compare the two classifications, we give each group the topic of most of its conflicts, and we colour each subreddit with the topic of its group. The colour is pale when less than half of the conflicts of the group have that topic.</p>',
      mode: 'groups', camera: linkCam, base: { dots: 0.2 },
      pairs: (p) => (p.conflict ? [topicOf(p.topic), p.topic >= 0 ? 0.35 : 0.15] : false),
      overlay(a) { sameColour(a); drawLinkTopicLabels(a); drawLegend(linkCanvasLegend, a); } });
    S({ id: 'links-2',
      html: '<p>Now every conflict has two topics, one from the text (the colour of the arrow) and one from the links (the colour of its sender). The arrows that stay bright are the conflicts where both topics are the same.</p>' +
        '<p>This happens for <span class="num">' + pct(G.same.agreement) + '</span> of the conflicts, compared to ' + pct(G.same['agreement by chance']) + ' when we shuffle the topics (p = ' + G.same['p-value'].toFixed(3) + '). Gender conflicts start in the group of r/mensrights and r/thebluepill, and politics conflicts in the group of r/the_donald. So the text and the links find mostly the same classes, and the topics of the conflicts are part of the structure of Reddit.</p>',
      mode: 'groups', camera: linkCam, base: { dots: 0.2 },
      pairs: (p) => (p.conflict ? (matches(p) ? false : [C.neutral, 0.16]) : false),
      overlay(a) {
        sameColour(a * 0.30);
        D.topics.names.forEach((_, t) => {
          const list = PAIRS.filter((p) => p.conflict && p.topic === t && matches(p)).map((p) => [p.a, p.b]);
          if (list.length) arrows(list, TOPIC_COLORS[t], 0.82 * a, 1.35, { head: 4.5 });
        });
        drawLinkTopicLabels(a);
        drawLegend(linkCanvasLegend, a);
      } });
    const fanOf = (i) => G.fans[NAME[i]].filter(([j]) => j !== i);
    const nmfTopic = range(G.names.length).map((g) => { const n = G.names[g]; return n === 'Politics' ? 1 : n === 'Gaming' ? 2 : n === 'Relationships and gender' ? 0 : -1; });
    const pie = (i, rr, a) => {
      let start = -Math.PI / 2;
      N[i].groups.forEach((w, g) => {
        if (w < 0.03) return;
        const end = start + w * 2 * Math.PI;
        ctx.globalAlpha = a; ctx.fillStyle = topicOf(nmfTopic[g]); ctx.beginPath(); ctx.moveTo(SX[i], SY[i]); ctx.arc(SX[i], SY[i], rr, start, end); ctx.closePath(); ctx.fill();
        start = end;
      });
      ctx.strokeStyle = C.night; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(SX[i], SY[i], rr, 0, 6.2832); ctx.stroke();
    };
    const share = (i, name) => pct(N[i].groups[G.names.indexOf(name)]);
    const nmfStack = (i) => {
      const segs = N[i].groups.map((w, g) => ({ w, color: topicOf(nmfTopic[g]), name: nmfTopic[g] >= 0 ? topicShort(D.topics.names[nmfTopic[g]]) : 'Other' })).filter((x) => x.w >= 0.03);
      return '<div class="nmf-row"><span class="nmf-name">' + r(i) + '</span><div class="nmf-bar">' + segs.map((x) => '<i style="width:' + (x.w * 100).toFixed(1) + '%;background:' + x.color + '" title="' + esc(x.name) + ': ' + pct(x.w) + '"></i>').join('') + '</div></div>';
    };
    S({ id: 'links-3',
      html: '<h2>Half of subreddits bridge multiple groups</h2>' +
        '<p>However, Louvain puts each subreddit in only one group, and some sit between groups. The links of ' + r(kia) + ' and ' + r(mra) + ' fan out across several groups, coloured by the group at the other end.</p>' +
        '<p>NMF on the link matrix gives each subreddit a continuous share in every group: ' + r(kia) + ' is ' + share(kia, 'Politics') + ' politics, ' + share(kia, 'Gaming') + ' games and ' + share(kia, 'Relationships and gender') + ' gender, while ' + r(mra) + ' is ' + share(mra, 'Relationships and gender') + ' gender and ' + share(mra, 'Politics') + ' politics.</p>' +
        '<div class="nmf-stacks"><span class="head">NMF link-group shares (grey = other groups)</span>' + nmfStack(kia) + nmfStack(mra) + '</div>' +
        '<p>Half of all subreddits (' + pct(G.overlap['communities with at least 25% in a second NMF group']) + ') have at least a quarter of their links in a second group, so the fault lines overlap.</p>',
      mode: 'groups', camera: linkCam, base: { dots: 0.15 }, pairs: () => false,
      overlay(a) {
        sameColour(a * 0.35);
        [kia, mra].forEach((i) => {
          const fan = fanOf(i), most = Math.max.apply(null, fan.map((f) => f[1]));
          fan.forEach(([j, n]) => {
            const t = groupTopic[j];
            ctx.globalAlpha = a * (0.15 + 0.6 * n / most); ctx.strokeStyle = t >= 0 && groupShare[j] > 0.5 ? topicOf(t) : C.neutral; ctx.lineWidth = 0.6 + 1.6 * n / most;
            ctx.beginPath(); ctx.moveTo(SX[i], SY[i]); ctx.lineTo(SX[j], SY[j]); ctx.stroke();
          });
        });
        [kia, mra].forEach((i, k) => {
          ctx.globalAlpha = a;
          ctx.fillStyle = C.ink; ctx.strokeStyle = C.night; ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.arc(SX[i], SY[i], 7, 0, 6.2832); ctx.fill(); ctx.stroke();
          ctx.font = '600 12.5px ' + MONO; ctx.fillStyle = C.ink; ctx.textAlign = k ? 'left' : 'right'; ctx.textBaseline = 'middle';
          halo('r/' + NAME[i], SX[i] + (k ? 14 : -14), SY[i] + (k ? -8 : 8));
        });
        drawLinkTopicLabels(a * 0.65);
        drawLegend(linkCanvasLegend, a);
      } });

    S({ id: 'words',
      html: kicker('What conflicts are about') + '<h2>Is their negativity different?</h2>' +
        '<p>Back on the map of shared users, calm pairs (blue) also send each other negative links sometimes. To see if the negativity of conflicts (red) is different, we compared the words of their negative posts, with a log-odds ratio and a prior so that rare words do not dominate.</p>' +
        '<div class="words"><div><span class="head hot">typical of conflicts</span>' + wordRows(s.words.conflict.slice(0, 8), s.words.conflict_z, 'hot') + '</div><div><span class="head calm">typical of calm pairs</span>' + wordRows(s.words.calm.slice(0, 8), s.words.calm_z, 'calm') + '</div></div>' +
        '<p>Calm pairs mostly complain about games and sport, while conflicts are about who people are.</p>',
      camera: mapAll, base: { dots: 0.8, regions: 0.45 }, pairs: confCalm,
      overlay(a) { drawLegend([{ kind: 'line', color: C.hot, label: 'conflict' }, { kind: 'line', color: C.calm, label: 'calm pair' }], a); } });

    const exC = PAIRS.find((p) => p.conflict && NAME[p.a] === 'enoughlibertarianspam' && NAME[p.b] === 'worldnews');
    const exM = PAIRS.find((p) => !p.conflict && NAME[p.a] === 'enoughlibertarianspam' && NAME[p.b] === 'liberal');
    const tag = (p, color, a) => {
      const x = (SX[p.a] + SX[p.b]) / 2, y = (SY[p.a] + SY[p.b]) / 2;
      withAlpha(a, () => { ctx.font = '600 13px ' + FONT; ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; halo('similarity ' + dec(p.social), x, y + 16); });
    };
    S({ id: 'rq1a-0',
      html: kicker('RQ1 · Are rivals alike?') + '<h2>Do communities fight with the ones that are like them?</h2>' +
        '<p>Our first question is whether communities in conflict are more alike than calm pairs. We measure social similarity from the users that two communities share, and the map is built from the same users, so communities that share many users sit close together.</p>' +
        '<p>For example, ' + r(exC.a) + ' is in conflict with ' + r(exC.b) + ', and they share very few users (similarity ' + dec(exC.social) + '). On the other hand, ' + r(exM.a) + ' and ' + r(exM.b) + ' are a calm pair and share many users (' + dec(exM.social) + ').</p>',
      camera: () => fitCamera([exC.a, exC.b, exM.a, exM.b], { minSide: 0.2, pad: 1.4 }), base: { dots: 0.5 },
      pairs: (p) => (p === exC ? [C.hot, 1] : p === exM ? [C.calm, 1] : null),
      overlay(a) {
        arrows([[exC.a, exC.b]], C.hot, a, 2.4, { head: 8 }); arrows([[exM.a, exM.b]], C.calm, a, 2.4, { head: 8 });
        tag(exC, C.hot, a); tag(exM, C.calm, a);
        [exC.a, exC.b, exM.a, exM.b].forEach((i) => label(i, null, true));
      } });
    S({ id: 'rq1a-2',
      html: '<p>Now every pair leaves the map and moves to its social similarity, conflicts on top and calm pairs below. Conflicts have an average similarity of <span class="num hot">' + dec(sim.social.conflict) + '</span>, compared to ' + dec(sim.social.calm) + ' for calm pairs. Their writing style is also less alike (' + dec(sim.style.conflict) + ' compared to ' + dec(sim.style.calm) + ').</p>',
      camera: mapAll, layout: SIM, base: { dots: 0.1 }, pairs: (p) => (p.conflict ? [C.hot, 0.88] : [C.calm, 0.22]) });

    const hasConf = new Set(PAIRS.filter((p) => p.conflict).map((p) => p.a)), hasCalm = new Set(PAIRS.filter((p) => !p.conflict).map((p) => p.a));
    const sameSender = (p) => hasConf.has(p.a) && hasCalm.has(p.a) && p.social !== null;
    const mean = (xs) => xs.reduce((x, y) => x + y, 0) / xs.length;
    const within = PAIRS.filter(sameSender), nSenders = new Set(within.map((p) => p.a)).size;
    const withinMeans = [[mean(within.filter((p) => p.conflict).map((p) => p.social)), 0, 'same senders'], [mean(within.filter((p) => !p.conflict).map((p) => p.social)), 1, 'same senders']];
    const social4 = sim.models.filter((m) => m.measure === 'social')[3];
    const cElsLib = confOf('enoughlibertarianspam', 'libertarian');
    const cElsWn = confOf('enoughlibertarianspam', 'worldnews');
    const cElsTd = confOf('enoughlibertarianspam', 'the_donald');
    const elsIdx = IDX.enoughlibertarianspam, libIdx = IDX.libertarian;
    const pElsLibSim = PAIRS.find((p) => p.conflict && p.a === elsIdx && p.b === libIdx);
    S({ id: 'rq1a-3',
      html: '<h2>Simpson’s paradox: the gap shrinks within senders</h2>' +
        '<p>However, most conflicts come from a few senders that are far from almost everybody. To compare like with like, we keep only the ' + nSenders + ' senders that have both conflicts and calm pairs, so that each sender is compared with itself.</p>' +
        '<p>For these senders, the gap shrinks sharply (' + dec(withinMeans[0][0]) + ' compared to ' + dec(withinMeans[1][0]) + '). Take ' + r(elsIdx) + ': it has ' + N[elsIdx].out + ' conflicts and 3 calm pairs (avg similarity 0.62), with its main rival ' + r(libIdx) + ' right alongside (' + dec(cElsLib.social) + '). ' + readPost('rq1a-3') + ' In a regression with one effect per sender' + fn(4) + ', the social gap drops to ' + social4.estimate.toFixed(2) + ' (CI ' + social4.low.toFixed(2) + ' to ' + social4.high.toFixed(2) + '), and the writing-style gap disappears.</p>' +
        '<p>Rivals look more distant overall mostly because of <i>which</i> communities start conflicts. The one possible exception is parody/circlejerk senders (like r/nbacirclejerk → r/torontoraptors), whose conflicts share more users than their calm pairs (0.40 vs. 0.19), though the interaction is borderline (p = 0.049) and excluding parody senders widens the overall social gap to −0.20.</p>',
      stagePost: () => ({
        html: clipCard({ a: 'enoughlibertarianspam', b: 'libertarian', head: 'Within-sender example', closeable: true, flair: 'Close rival', tone: 'flag', metric: dec(cElsLib.social), metricLbl: 'sim', title: titleOf('enoughlibertarianspam', 'libertarian', 0), meta: cElsLib.k + ' of ' + cElsLib.n + ' links hostile · 3 calm pairs (0.62 avg)' }),
      }),
      camera: mapAll, layout: SIM, base: { dots: 0.1 }, means: () => withinMeans,
      pairs: (p) => (sameSender(p) ? [p.conflict ? C.hot : C.calm, p.conflict ? 0.92 : 0.55] : [C.neutral, 0.08]),
      overlay(a) {
        if (!pElsLibSim) return;
        const pos = SIM.pos(pElsLibSim, SIM.box());
        if (pos) withAlpha(a, () => {
          ctx.strokeStyle = C.night; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(pos[0], pos[1], 6.5, 0, 6.2832); ctx.stroke();
          ctx.strokeStyle = C.ink; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(pos[0], pos[1], 6.5, 0, 6.2832); ctx.stroke();
          dotAt(pos[0], pos[1], 3.5, C.hot, a);
        });
      } });

    S({ id: 'rq1b-0',
      html: kicker('RQ1 · Are rivals alike?') + '<h2>Who starts conflicts?</h2>' +
        '<p>Back on the map, we apply the same rule to whole communities, using all the links they send. <span class="num hot">' + sim.aggressive + '</span> communities are <span class="hot">aggressive</span> (red dots), which means that they are clearly more negative than usual with everybody.</p>' +
        '<p>Aggressive communities start most conflicts, since ' + sim.aggressive_conflict_senders + ' of the ' + sim.conflict_senders + ' senders are aggressive. The red arrows are their conflicts, and the few grey ones come from the other senders.</p>',
      camera: mapAll, base: { dots: 0.5, regions: 0.35 },
      pairs: (p) => (p.conflict ? (isAgg[p.a] ? [C.hot, 0.78] : [C.ink2, 0.82]) : false),
      overlay(a) {
        ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = C.hot; ctx.strokeStyle = C.night; ctx.lineWidth = 1.1;
        for (const i of aggressive) { ctx.beginPath(); ctx.arc(SX[i], SY[i], nodeR(i) + 0.5, 0, 6.2832); ctx.fill(); ctx.stroke(); }
        ctx.restore();
        drawLegend([{ color: C.hot, label: 'aggressive sender' }, { kind: 'line', color: C.ink2, label: 'other conflict sender' }], a);
      } });

    const perSender = {}; CONF.forEach((c) => (perSender[c.a] = (perSender[c.a] || 0) + 1));
    const senderList = Object.keys(perSender).map(Number).sort((x, y) => perSender[y] - perSender[x]);
    const topShare = senderList.slice(0, Math.floor(senderList.length / 10)).reduce((t, i) => t + perSender[i], 0) / CONF.length;
    const counts = senderList.map((i) => perSender[i]), meanC = counts.reduce((x, y) => x + y, 0) / counts.length, medianC = counts[Math.floor(counts.length / 2)];
    S({ id: 'rq1b-tail',
      html: '<p>Some senders start many more conflicts than others. Each dot now flies from a sender to a plot of the share of senders with at least x conflicts, on log-log axes. A straight, slowly falling line like this one is a heavy tail. Large values are rare, but not very rare.</p>' +
        '<p>The top 10% of senders start <span class="num hot">' + pct(topShare) + '</span> of the conflicts, and ' + r(senderList[0]) + ' alone starts ' + perSender[senderList[0]] + '. With a heavy tail the mean (' + meanC.toFixed(1) + ' conflicts) is a poor summary, and the median (' + medianC + ') is better.</p>',
      duration: 2400, camera: mapAll, base: { dots: 0.2 }, pairs: () => false,
      overlay: units({
        padL: 60, padB: 40,
        items: () => senderList.map((i, k) => ({ from: [i], n: perSender[i], share: (k + 1) / senderList.length, color: isAgg[i] ? C.hot : C.ink2 })),
        layout(b, items) {
          b.X = (n) => b.L + (b.R - b.L) * Math.log10(n) / Math.log10(30);
          b.Y = (q) => b.T + (b.B - b.T) * Math.log10(q) / Math.log10(1 / senderList.length);
          items.forEach((it) => { it.x = b.X(it.n); it.y = b.Y(it.share); it.r = 4; });
        },
        axes(b) {
          [1, 2, 5, 10, 20].forEach((n) => { cline(b.X(n), b.T, b.X(n), b.B, C.grid); ctext(String(n), b.X(n), b.B + 14, { align: 'center', color: C.muted, size: 11.5 }); });
          [1, 0.1, 0.01].forEach((q) => { cline(b.L, b.Y(q), b.R, b.Y(q), C.grid); ctext(pct(q), b.L - 8, b.Y(q), { align: 'right', color: C.muted, size: 11.5 }); });
          ctext('conflicts started (log scale)', (b.L + b.R) / 2, b.B + 32, { align: 'center', color: C.muted, size: 11.5 });
          ctext('share of senders with at least that many (log scale)', b.L, b.T - 20, { color: C.muted, size: 11.5 });
          ctext('red: aggressive senders', b.R, b.T, { align: 'right', color: C.hot, size: 12, weight: 600 });
        } }) });

    const CT = s.centrality.table, prSize = (i) => 1.6 + 6.8 * Math.sqrt(Math.max(0, N[i].pr));
    const ordinal = (k) => k + (k % 10 === 1 && k !== 11 ? 'st' : k % 10 === 2 && k !== 12 ? 'nd' : k % 10 === 3 && k !== 13 ? 'rd' : 'th');
    const targetSet = new Set(CONF.map((c) => c.b)), senderSet = new Set(senderList);
    S({ id: 'rq1b-up',
      html: '<h2>85% of conflicts punch up</h2>' +
        '<p>Where are senders and targets in the network? Each dot’s <b>area</b> is proportional to its PageRank percentile, which is high for a subreddit linked by many important subreddits. Senders shrink and targets grow.</p>' +
        '<p>The median sender (red) is at the ' + ordinal(Math.round(100 * CT.conflicts['PageRank percentile, sender'])) + ' percentile of PageRank, and its target (dark) at the ' + ordinal(Math.round(100 * CT.conflicts['PageRank percentile, target'])) + '. In <span class="num hot">' + pct(CT.conflicts['target more central than sender']) + '</span> of conflicts the target is more central than the sender, compared to ' + pct(CT['calm pairs']['target more central than sender']) + ' of calm pairs (p < 0.0001). Conflicts punch up — like ' + r(elsIdx) + ' (37th pct) attacking ' + r(libIdx) + ' (91st) and ' + r(IDX.worldnews) + ' (100th). ' + readPost('rq1b-up') + '</p>',
      stagePost: () => ({
        html: clipCard({ a: 'enoughlibertarianspam', b: 'worldnews', head: 'Punching up example', closeable: true, flair: 'Small → Hub', isVote: false, metric: '37→100', metricLbl: 'PR pct', title: titleOf('enoughlibertarianspam', 'worldnews', 0), meta: cElsWn.k + ' of ' + cElsWn.n + ' links hostile (' + pct(cElsWn.k / cElsWn.n) + ')' }),
      }),
      camera: mapAll, base: { dots: 0 }, pairs: (p) => (p.conflict ? [C.hot, 0.20] : false),
      overlay(a) {
        dots(range(NN).filter((i) => !targetSet.has(i) && !senderSet.has(i)), C.neutral, a * 0.25, 0.6);
        ctx.save(); ctx.strokeStyle = C.night; ctx.lineWidth = 1.25;
        ctx.fillStyle = '#1e293b'; ctx.globalAlpha = a * 0.78;
        targetSet.forEach((i) => { if (senderSet.has(i)) return; const rr = prSize(i); ctx.beginPath(); ctx.arc(SX[i], SY[i], rr, 0, 6.2832); ctx.fill(); ctx.stroke(); });
        ctx.fillStyle = C.hot; ctx.globalAlpha = a * 0.95;
        senderList.forEach((i) => { const rr = prSize(i) + 1; ctx.beginPath(); ctx.arc(SX[i], SY[i], rr, 0, 6.2832); ctx.fill(); ctx.stroke(); });
        ctx.restore();
        ['askreddit', 'news', 'worldnews', 'politics', 'enoughlibertarianspam', 'libertarian'].forEach((n) => IDX[n] !== undefined && label(IDX[n], n === 'enoughlibertarianspam' ? 'sender (37th pct)' : n === 'libertarian' ? 'target (91st pct)' : null, n === 'enoughlibertarianspam' || n === 'libertarian'));
        drawLegend([{ color: C.hot, label: 'conflict sender' }, { color: C.ink, label: 'target hub' }, { color: C.muted, label: 'dot size = PageRank' }], a);
      } });

    const g = sim.groups;
    const drawRandom = () => {
      const pool = range(NN).filter((i) => !isAgg[i]);
      randomGroup = range(aggressive.length).map(() => pool[Math.floor(Math.random() * pool.length)]);
    };
    S({ id: 'rq1b-1',
      html: '<h2>Aggressive senders cluster together</h2>' +
        '<p>The aggressive communities also sit close to each other on the map, so they share users. Compare them (red dots) against a random group of communities matched on activity (dark rings).</p>' +
        '<p>Aggressive communities that never link to each other have a social similarity of <span class="num hot">' + dec(g.aggressive.social.observed) + '</span> (vs. ' + dec(sim.aggressive_social_random) + ' for random groups) and an even clearer writing-style similarity (' + dec(g.aggressive.style.observed) + ' vs. 0.01). The resemblance is driven by regular aggressive communities and cross-type pairs, though k-means confirms they do not form an isolated cluster (at most 22% of any cluster).</p>' +
        '<div class="step-actions"><button type="button" class="step-btn" data-redraw-random="1">↻ Draw another random group</button></div>',
      camera: mapAll, base: { dots: 0.4, regions: 0.35 }, pairs: () => false,
      enter() { drawRandom(); },
      overlay(a) {
        dots(aggressive, C.hot, a);
        ctx.globalAlpha = a * 0.85; ctx.strokeStyle = C.ink; ctx.lineWidth = 1.4; ctx.beginPath();
        for (const i of randomGroup) { const rr = nodeR(i) + 2.5; ctx.moveTo(SX[i] + rr, SY[i]); ctx.arc(SX[i], SY[i], rr, 0, 6.2832); }
        ctx.stroke();
        drawLegend([{ color: C.hot, label: 'aggressive community' }, { kind: 'ring', color: C.ink, label: 'random matched group' }], a);
      } });

    S({ id: 'pair',
      html: kicker('RQ2 · The two sides') + '<h2>When a community is attacked, does it fight back?</h2>' +
        '<p>Our second question shifts focus to the target. Return to ' + r(elsIdx) + ' and ' + r(libIdx) + ': over three years, ' + r(elsIdx) + ' sent ' + cElsLib.n + ' links to ' + r(libIdx) + ', ' + cElsLib.k + ' of them negative (' + pct(cElsLib.k / cElsLib.n) + '). ' + readPost('pair') + '</p>' +
        '<p>' + r(libIdx) + ' almost never links back — only ' + cElsLib.back_n + ' times in three years, with ' + cElsLib.back_k + ' negative link (' + pct(cElsLib.back_k / cElsLib.back_n) + ' vs. its ' + pct(N[libIdx].base) + ' baseline). Does that one-sided pattern hold across all ' + fmt(s.conflicts) + ' conflicts?</p>',
      stagePost: () => ({
        html: clipCard({ a: 'enoughlibertarianspam', b: 'libertarian', head: 'One-sided feud', closeable: true, flair: 'Hostile', metric: cElsLib.k + '/' + cElsLib.n, metricLbl: 'neg', title: titleOf('enoughlibertarianspam', 'libertarian', 0), meta: 'target replied only ' + cElsLib.back_n + ' times (' + cElsLib.back_k + ' negative)' }),
      }),
      camera: () => fitCamera([elsIdx, libIdx], { minSide: 0.12, pad: 1.6 }), base: { dots: 0.5 }, pairs: () => null,
      overlay(a) {
        arrows([[elsIdx, libIdx]], C.hot, 0.95 * a, 2.8, { head: 9 });
        arrows([[libIdx, elsIdx]], C.hot2, 0.85 * a, 1.3, { head: 6, dash: [4, 3] });
        label(elsIdx, cElsLib.k + '/' + cElsLib.n + ' negative →', true);
        label(libIdx, '← ' + cElsLib.back_k + '/' + cElsLib.back_n + ' back', true);
      } });

    const answered = PAIRS.filter((p) => p.conflict && p.back_n > 0);
    S({ id: 'answers',
      html: '<p>Is this common? In ' + ans.conflict.linked_back + ' of the ' + fmt(s.conflicts) + ' conflicts, the target linked back at least once. The arrows now point from each target back to its attacker, in crimson when the reply contains a hostile link and blue when it stays calm.</p>' +
        '<div class="bars"><span class="head">Targets that sent a hostile link back</span>' + bar('conflicts', ans.conflict.negative, 0.6, 'hot', pct(ans.conflict.negative)) + bar('expected', ans.conflict.expected, 0.6, '', pct(ans.conflict.expected)) +
        bar('calm pairs', ans.calm.negative, 0.6, 'calm', pct(ans.calm.negative)) + bar('expected', ans.calm.expected, 0.6, '', pct(ans.calm.expected)) + '</div>' +
        '<p>"Expected" is what each target usually sends to everybody. Targets in conflicts answer more hostilely than usual, while targets in calm pairs do not. In a regression that takes into account the usual hostility of each target' + fn(5) + ', the odds of a hostile answer are <span class="num hot">' + ans.odds_ratio.toFixed(1) + '</span> times higher in a conflict than in a calm pair.</p>',
      camera: mapAll, base: { dots: 0.5 }, pairs: (p) => (p.conflict ? null : false),
      overlay(a) {
        arrows(answered.filter((p) => !p.back_k).map((p) => [p.b, p.a]), C.calm, 0.45 * a, 1.0, { head: 4 });
        arrows(answered.filter((p) => p.back_k).map((p) => [p.b, p.a]), C.hot2, 0.96 * a, 1.65, { head: 5.5 });
        drawLegend([{ kind: 'line', color: C.hot2, label: 'hostile reply' }, { kind: 'line', color: C.calm, label: 'calm reply' }], a);
      } });

    const pElsLib = PAIRS.find((p) => p.conflict && p.a === elsIdx && p.b === libIdx);
    S({ id: 'speed',
      html: '<h2>Replies take months, not days</h2>' +
        '<p>Each dot is a conflict where the target answered with a negative link after the first attack (58 pairs; in 22 other pairs the target had already linked negatively earlier), placed in 30-day bins.</p>' +
        '<p>Only ' + pct(ans.within_month) + ' of replies arrive in the first 30 days (teal), and half take more than <span class="num">' + Math.round(ans.lag_median) + '</span> days. For ' + r(elsIdx) + ' → ' + r(libIdx) + ' (circled), the target sent just one negative reply — ' + Math.round(cElsLib.lag) + ' days later. ' + readPost('speed') + ' Conflicts also do not escalate: hostility actually dips slightly from ' + pct(ans.first_half, 1) + ' in the first half to ' + pct(ans.second_half, 1) + ' in the second (p = ' + ans.halves_p.toFixed(3) + ', partly regression to the mean).</p>',
      stagePost: () => ({
        html: clipCard({ a: 'enoughlibertarianspam', b: 'libertarian', head: 'Slow, one-sided reply', closeable: true, flair: '394d lag', tone: 'flag', isVote: false, metric: Math.round(cElsLib.lag) + 'd', metricLbl: 'lag', title: titleOf('enoughlibertarianspam', 'libertarian', 0), meta: 'target replied ' + cElsLib.back_k + ' negative link out of ' + cElsLib.back_n + ' total' }),
      }),
      camera: mapAll, layout: LAG, base: { dots: 0.1 },
      pairs: (p) => (lagSlot && lagSlot[p.i] ? [p.lag <= 30 ? C.teal : C.hot2, 0.95] : false),
      enter() { LAG.box(); },
      overlay(a) {
        drawLegend([{ color: C.teal, label: 'reply ≤ 30 days' }, { color: C.hot2, label: 'reply > 30 days' }, { kind: 'line', color: C.ink, dash: [4, 3], label: 'median' }], a);
        if (!pElsLib || !lagSlot || !lagSlot[pElsLib.i]) return;
        const pos = LAG.pos(pElsLib, LAG.box());
        if (!pos) return;
        withAlpha(a, () => {
          ctx.strokeStyle = C.night; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(pos[0], pos[1], 6.5, 0, 6.2832); ctx.stroke();
          ctx.strokeStyle = C.ink; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(pos[0], pos[1], 6.5, 0, 6.2832); ctx.stroke();
          dotAt(pos[0], pos[1], 3.5, C.hot2, a);
          if (!narrow) { ctx.font = '600 11px ' + MONO; ctx.fillStyle = C.ink; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; halo('r/enoughlibertarianspam (' + Math.round(cElsLib.lag) + 'd)', pos[0] + 10, pos[1] - 10); }
        });
      } });

    const last = lastScene(), P = ans.persistence;
    const lastText = [
      '<p>Do conflicts last? We go back to the plane, but this time we only use the links from 2014 and 2015. Each dot is a pair that we could classify both before and after 2016, red for conflicts and blue for calm pairs.</p>',
      '<h2>92% of conflicts persist two years later</h2><p>Every pair now moves to its position in 2016–2017. Most red dots stay above the line — including ' + r(elsIdx) + ' → ' + r(libIdx) + ' (circled, 33/127 → 21/86). <span class="num hot">' + P.conflict_conflict + ' of the ' + (P.conflict_conflict + P.conflict_calm) + '</span> conflicts are still conflicts two years later, and only ' + P.calm_conflict + ' of ' + (P.calm_calm + P.calm_conflict) + ' calm pairs became one (teal).</p>' +
        '<p>So the answer to RQ2 is that targets fight back a little and slowly, and that most conflicts are long-standing relations that last for years.</p><div class="step-actions"><button type="button" class="step-btn" data-replay="last-1">↻ Replay 2014→2017 shift</button></div>'];
    lastText.forEach((html, beat) => S({ id: 'last-' + beat, html, scene: last, beat,
      overlay: (a) => last.draw(last.t, a), camera: mapAll, layout: PLANE, curve: () => 0, base: { dots: 0.1 }, pairs: () => false }));

    const SN = s.social, SP = SN.properties, cols = ['Reddit', 'random, same edges', 'random, same degrees'];
    const row = (name, key, f) => '<tr><th>' + name + '</th>' + cols.map((c) => '<td>' + f(SP[c][key]) + '</td>').join('') + '</tr>';
    const ask = IDX.askreddit;
    S({ id: 'social',
      html: kicker('RQ3 · Conflicts in the network') + '<h2>Is Reddit a typical social network?</h2>' +
        '<p>Social networks are very different from random networks. They have hubs, many triangles because the friends of a friend are often friends, short paths and one giant component. We check this on the network of all links between subreddits.</p>' +
        '<table class="props"><thead><tr><th></th><th>Reddit</th><th>random, same number of links</th><th>random, same neighbours per subreddit</th></tr></thead><tbody>' +
        row('largest number of neighbours', 'largest degree', fmt) + row('median number of neighbours', 'median degree', fmt) +
        row('clustering (triangles)', 'clustering', dec) + row('average shortest path', 'average shortest path', (v) => v.toFixed(1)) +
        row('in the giant component', 'largest component', (v) => pct(v)) + '</tbody></table>' +
        '<p>Reddit has all of them. ' + r(ask) + ' is a hub that links with ' + fmt(SP.Reddit['largest degree']) + ' subreddits, while no subreddit has more than ' + fmt(SP['random, same edges']['largest degree']) + ' neighbours in a random network with the same number of links. Reddit also has 14 times more triangles. This matters for what follows, because a network with many triangles can produce triangles of conflicts by itself.</p>',
      camera: mapAll, base: { dots: 0.6 }, pairs: (p) => (p.conflict ? [C.hot, 0.35] : [C.calm, 0.35]),
      overlay(a) { label(ask, 'a hub', true); } });

    S({ id: 'theory',
      html: '<h2>Is the enemy of my enemy my friend?</h2>' +
        '<p>Our third question looks at groups of three communities. On the map, blue lines are friends (calm pairs) and red arrows are enemies (conflicts). Balance theory (Heider, 1946) says that the relations in a triangle should fit together.</p>' +
        '<div class="icons">' + [[0, 'all friends'], [1, 'a friend of a friend is an enemy'], [2, 'the enemy of my enemy is a friend'], [3, 'three enemies']].map(([k, t]) => '<span>' + iconSvg(k) + t + '</span>').join('') + '</div>' +
        '<p>The theory expects few triangles where a friend of a friend is an enemy, and many where the enemy of my enemy is a friend. A weaker version (Davis, 1967) only asks for the first, and allows three enemies.</p>',
      camera: mapAll, base: { dots: 0.5 }, pairs: confCalm,
      overlay(a) { drawLegend([{ kind: 'line', color: C.hot, label: 'enemies (conflict)' }, { kind: 'line', color: C.calm, label: 'friends (calm pair)' }], a); } });

    S({ id: 'balance',
      html: '<h2>Full structural balance holds on Reddit</h2>' +
        '<p>Each conflict-containing triangle on the map now flies to its type, compared against our strictest random network (AUC 0.999) that preserves how much each community attacks and is attacked (dark vertical lines). The ' + fmt(B.observed[0]) + ' all-friend triangles (' + fmt(B.strict[0]) + ' expected, z = +2.4) are summarized at the top so the three conflict types are clearly visible.</p>' +
        '<p>Both halves of Heider’s balance theory hold. Unstable "friend of a friend is an enemy" triangles are far rarer than expected: <span class="num">' + B.observed[1] + '</span> vs. ' + Math.round(B.strict[1]) + ' expected (z = −3.9). Meanwhile, "enemy of my enemy is a friend" triangles are significantly more common than expected (' + B.observed[2] + ' vs. ' + Math.round(B.strict[2]) + ', z = +2.9), while three-enemy triangles (' + B.observed[3] + ' vs. ' + Math.round(B.strict[3]) + ', z = +0.5) are explained by a few aggressive senders.</p>',
      duration: 2400, camera: mapAll, base: { dots: 0.15 }, pairs: () => null,
      overlay: units({
        padL: 16, padB: 16,
        items: () => signedTriangles().filter((t) => t.kind > 0).sort((x, y) => x.kind - y.kind).map((t) => ({ from: t.nodes, kind: t.kind, color: [C.calm, C.flag, C.calm, C.hot][t.kind], alpha: 0.95 })),
        layout(b, items) {
          const topOff = 44, bandH = (b.B - b.T - topOff) / 3, rows = narrow ? 5 : 6;
          const maxCount = Math.max(B.observed[1], B.strict[1], B.observed[2], B.strict[2], B.observed[3], B.strict[3]) * 1.08;
          const w = Math.max(120, b.R - b.L - 8);
          const cell = Math.min(w / Math.ceil(maxCount / rows), (bandH - 36) / rows, 8.5);
          b.topOff = topOff; b.bandH = bandH; b.cell = cell; b.rows = rows; b.maxCount = maxCount;
          const seen = [0, 0, 0, 0];
          items.forEach((it) => {
            const k = seen[it.kind]++, rowIdx = it.kind - 1;
            const yBase = b.T + topOff + rowIdx * bandH + 28;
            it.x = b.L + (Math.floor(k / rows) + 0.5) * cell;
            it.y = yBase + (k % rows + 0.5) * cell;
            it.r = Math.max(1.6, cell * 0.40);
          });
        },
        axes(b) {
          const shortNames = ['All friends', 'Friend of friend = enemy', 'Enemy of enemy = friend', 'Three enemies'];
          const r0 = (B.observed[0] / B.strict[0]).toFixed(2);
          ctext('All-friend triangles (not shown to scale): ' + fmt(B.observed[0]) + ' observed vs. ' + fmt(B.strict[0]) + ' expected (' + r0 + '×)', b.L, b.T + 14, { size: narrow ? 10.5 : 12, color: C.muted, weight: 500 });
          cline(b.L, b.T + 28, b.R, b.T + 28, C.grid);
          [1, 2, 3].forEach((k, rowIdx) => {
            const yHead = b.T + b.topOff + rowIdx * b.bandH + 12;
            const yBar = b.T + b.topOff + rowIdx * b.bandH + 28;
            const barH = b.rows * b.cell;
            const ratio = (B.observed[k] / B.strict[k]).toFixed(2) + '×';
            triangleIcon(b.L + 10, yHead, 7.5, k);
            ctext(shortNames[k], b.L + 26, yHead, { size: narrow ? 11.5 : 12.5, color: k === 1 ? C.flag : C.ink, weight: 600 });
            ctext(fmt(B.observed[k]) + ' obs. / ' + fmt(B.strict[k]) + ' exp. (' + ratio + ')', b.R, yHead, { align: 'right', size: narrow ? 10.5 : 11.5, color: k === 1 ? C.flag : C.ink2, weight: 600 });
            const xe = b.L + (B.strict[k] / b.rows) * b.cell;
            cline(xe, yBar - 4, xe, yBar + barH + 4, C.ink, 2);
            if (rowIdx === 0) ctext('expected under null', Math.min(xe + 6, b.R - 110), yBar + barH + 12, { size: 10.5, color: C.ink, weight: 500 });
          });
        } }) });

    const tri = ['shiteuropeanssay', 'shitamericanssay', 'todayilearned'].map((n) => IDX[n]);
    const threeWay = D.triangles.filter((t) => t[3] === 3), dirs = new Set(CONF.map((c) => c.a * 1e5 + c.b));
    const inTriangle = new Set(); D.triangles.forEach((t) => { for (const x of t.slice(0, 3)) for (const y of t.slice(0, 3)) if (dirs.has(x * 1e5 + y)) inTriangle.add(x * 1e5 + y); });
    S({ id: 'enemies',
      html: '<h2>Do communities attack the same targets?</h2>' +
        '<p>Next, we keep only the conflicts and look for triangles where every pair is in conflict. There are <span class="num hot">' + s.conflict_triangles + '</span> of them (filled in red), compared to ' + Math.round(s.configuration_mean) + ' in random networks where every community keeps its number of conflicts.</p>' +
        '<p>However, these triangles are not three-way wars. Usually two rivals attack the same giant hub — just like ' + r(elsIdx) + ' and ' + r(IDX.the_donald) + ' both attacking ' + r(IDX.worldnews) + '. ' + readPost('enemies') + ' Only ' + threeWay.length + ' triangles have all three communities attacking (amber): close rivals around ' + r(IDX.conspiracy) + ' and around ' + r(IDX.the_donald) + '.</p>',
      stagePost: () => ({
        html: clipCard({ a: 'enoughlibertarianspam', b: 'worldnews', head: 'Shared-target triangle', closeable: true, flair: 'Triangle leg', metric: pct(cElsWn.k / cElsWn.n), metricLbl: 'hostile', title: titleOf('enoughlibertarianspam', 'worldnews', 0), meta: 'closes triangle [r/enoughlibertarianspam, r/the_donald, r/worldnews]' }),
      }),
      camera: mapAll, base: { dots: 0.5 },
      pairs: (p) => (p.conflict ? (inTriangle.has(p.a * 1e5 + p.b) ? [C.hot, 0.9] : null) : false),
      overlay(a) {
        fillTriangles(D.triangles.filter((t) => t[3] < 3).map((t) => t.slice(0, 3)), C.hot, 0.09 * a, 0.42 * a, 0.85);
        fillTriangles(threeWay.map((t) => t.slice(0, 3)), C.flag, 0.55 * a, 0.95 * a, 2.0, '#a16207');
        fillTriangles([[elsIdx, IDX.the_donald, IDX.worldnews]], C.hot, 0.22 * a, 0.95 * a, 2.0, C.ink);
        ['enoughlibertarianspam', 'the_donald', 'worldnews', 'conspiracy', 'conspiratard'].forEach((n) => IDX[n] !== undefined && label(IDX[n], null, n === 'enoughlibertarianspam' || n === 'the_donald' || n === 'worldnews'));
        drawLegend([{ color: C.hot, label: '2-attacker triangle' }, { color: C.flag, label: '3-way war' }], a);
      } });

    S({ id: 'enemies-null',
      html: '<h2>Shared enemies occur far beyond chance</h2><p>The ' + s.conflict_triangles + ' conflict triangles now pile up next to the counts of 500 random networks where every subreddit keeps its number of conflicts (grey bars, average ' + s.configuration_mean.toFixed(1) + '). Only ' + Math.max(0, Math.round(s.configuration_p * 501 - 1)) + ' of 500 random networks have as many triangles as the real one (p = ' + s.configuration_p.toFixed(3) + ')' + fn(6) + '.</p>' +
        '<p>So communities do share enemies far more often than chance — and the shared enemy is usually a large subreddit.</p>',
      duration: 2400, camera: mapAll, base: { dots: 0.15 }, pairs: () => null,
      overlay: units({
        padL: 10, padB: 40,
        items: () => D.triangles.map((t) => ({ from: t.slice(0, 3), color: t[3] === 3 ? C.flag : C.hot })),
        layout(b, items) {
          const hist = s.random_triangles;
          const lo = Math.floor(Math.min(hist.edges[0], s.conflict_triangles) / 10) * 10 - 5;
          const hi = Math.ceil(Math.max(hist.edges[hist.edges.length - 1], s.conflict_triangles) / 10) * 10 + 5;
          b.lo = lo; b.hi = hi;
          b.X = (v) => b.L + (b.R - b.L) * (v - lo) / (hi - lo);
          const per = 3, cell = Math.min(10, (b.B - b.T - 36) / Math.ceil(items.length / per));
          const x0 = b.X(s.conflict_triangles);
          items.forEach((it, k) => { it.x = x0 + ((k % per) - 1) * cell; it.y = b.B - (Math.floor(k / per) + 0.5) * cell; it.r = cell * 0.4; });
          b.hist = hist; b.maxCount = Math.max.apply(null, hist.counts); b.cell = cell;
        },
        axes(b) {
          const h = b.hist, hmax = (b.B - b.T) * 0.48;
          ctx.fillStyle = C.neutral;
          h.counts.forEach((c, k) => { const x1 = b.X(h.edges[k]), x2 = b.X(h.edges[k + 1]), hh = hmax * c / b.maxCount; ctx.fillRect(x1 + 0.5, b.B - hh, Math.max(1, x2 - x1 - 1), hh); });
          cline(b.L, b.B, b.R, b.B, C.neutral);
          const step = b.hi - b.lo <= 60 ? 10 : 20;
          for (let v = Math.ceil(b.lo / step) * step; v <= b.hi; v += step) ctext(String(v), b.X(v), b.B + 14, { align: 'center', color: C.muted, size: 11.5 });
          ctext('triangles of conflicts', (b.L + b.R) / 2, b.B + 32, { align: 'center', color: C.muted, size: 11.5 });
          ctext('random networks: ' + s.configuration_mean.toFixed(1) + ' avg', b.L + 6, b.T + 8, { align: 'left', color: C.muted, size: 12, weight: 600 });
          ctext('real network: ' + s.conflict_triangles, b.R - 4, b.T + 8, { align: 'right', color: C.hot, size: 12.5, weight: 700 });
        } }) });

    const fpairs = D.forecast.a.map((a, j) => ({ a, b: D.forecast.b[j], y: D.forecast.y[j], p: D.forecast.p[j], n: D.forecast.new[j] }));
    const topNew = fpairs.filter((p) => p.n).sort((x, y) => y.p - x.p).slice(0, F.top_new);
    const groups = [['Sender and target', 'Sender and target'], ['Pair history', 'Pair history'], ['Triads', 'Triangles around the pair'], ['Closeness', 'Closeness'], ['Everything', 'Everything']];
    const dotRow = (name, val, cls) => '<span>' + name + '</span><span class="dot-track"><i class="' + (cls || '') + '" style="left:' + (200 * (val - 0.5)).toFixed(1) + '%"></i></span><b>' + val.toFixed(2) + '</b>';
    S({ id: 'forecast-0',
      html: '<h2>Can we predict new conflicts?</h2>' +
        '<p>Finally, we stop the clock at the start of 2016. From the links before that date, we predicted which of the ' + fmt(F.pairs) + ' pairs active in 2016 and 2017 would be conflicts. The pairs of a community were never in both the training and the test data.</p>' +
        '<p>The amber arrows are the ' + F.top_new + ' pairs with no conflict before 2016 that the model was most sure about.</p>' +
        '<div class="dots-plot"><span class="head">Predictive accuracy by feature group (AUC, 0.50 = chance)</span>' +
        '<span class="dot-axis-spacer"></span><span class="dot-axis"><span>0.50</span><span>0.75</span><span>1.00</span></span><span class="dot-axis-spacer"></span>' +
        groups.map(([key, name]) => dotRow(name, F.auc[key], key === 'Everything' ? 'hot' : '')).join('') + '</div>',
      camera: mapAll, base: { dots: 0.5 }, pairs: () => false,
      overlay(a) {
        lines(fpairs.map((p) => [p.a, p.b]), C.neutral, 0.05 * a, 0.5);
        arrows(topNew.map((p) => [p.a, p.b]), C.flag, 0.98 * a, 2.3, { head: 7.5 });
        drawLegend([{ kind: 'line', color: C.flag, label: 'top 20 predicted new conflicts' }, { kind: 'line', color: C.neutral, label: 'other active pairs' }], a);
      } });
    const elsTdFc = fpairs.find((p) => p.a === elsIdx && p.b === IDX.the_donald);
    S({ id: 'forecast-1',
      html: '<h2>Sender baseline drives 0.96 AUC</h2><p>Then we open the data of 2016 and 2017. <span class="num hot">' + pct(F.top_new_hits) + '</span> of these ' + F.top_new + ' pairs became conflicts (red), compared to ' + pct(F.new_base) + ' of new pairs on average. Since conflicts are rare, we also check precision and recall: average precision is ' + dec(F.average_precision) + ' vs. ' + dec(F.base_rate) + ' at random.</p>' +
        '<p>The sender and target alone give an AUC of ' + F.auc['Sender and target'].toFixed(2) + ', driven by how negative the sender already was with everybody else — which is how the model predicts ' + r(elsIdx) + ' → ' + r(IDX.the_donald) + ' (' + dec(elsTdFc ? elsTdFc.p : 0.68) + ') before they ever fight. ' + readPost('forecast-1') + '</p>',
      stagePost: () => ({
        html: clipCard({ a: 'enoughlibertarianspam', b: 'the_donald', head: 'Predicted 2016–17 conflict', closeable: true, flair: 'Forecast hit', tone: 'flag', isVote: false, metric: dec(elsTdFc ? elsTdFc.p : 0.68), metricLbl: 'prob', title: titleOf('enoughlibertarianspam', 'the_donald', 1), meta: cElsTd.k + ' of ' + cElsTd.n + ' links negative (' + cElsTd.h + '/' + cElsTd.hl + ' hostile)' }),
      }),
      camera: mapAll, base: { dots: 0.5 }, pairs: () => false,
      overlay(a) {
        lines(fpairs.map((p) => [p.a, p.b]), C.neutral, 0.05 * a, 0.5);
        arrows(topNew.filter((p) => !p.y).map((p) => [p.a, p.b]), C.neutral, 0.9 * a, 1.8, { head: 6.5 });
        arrows(topNew.filter((p) => p.y).map((p) => [p.a, p.b]), C.hot, a, 2.3, { head: 7.5 });
        if (elsTdFc) {
          arrows([[elsTdFc.a, elsTdFc.b]], C.ink, a, 2.8, { head: 8.5 });
          label(elsTdFc.a, null, true); label(elsTdFc.b, 'predicted (' + dec(elsTdFc.p) + ')', true);
        }
        drawLegend([{ kind: 'line', color: C.hot, label: 'became conflict' }, { kind: 'line', color: C.neutral, label: 'stayed calm' }, { kind: 'line', color: C.ink, label: 'highlighted example' }], a);
      } });

    const fa = O.friends.a, fb = O.friends.b;
    S({ id: 'other',
      html: kicker('Other analyses') + '<h2>Do friends join, and do communities change?</h2>' +
        '<p>When A starts a conflict with B, the friends of A might join in. We compared each friend with a similar community that was not a friend (propensity-score matching), before and after the first attack (difference-in-differences). The friends of A sent slightly more links to B afterwards (+' + fa.links.toFixed(2) + ' per community) and slightly more hostile links (+' + fa.negative.toFixed(2) + ', 95% CI ' + fa.negative_lo.toFixed(3) + ' to ' + fa.negative_hi.toFixed(3) + '). B\'s friends do not change. So friends follow a conflict and some join in, though the effect is small.</p>' +
        '<p>Both communities also become much more active around the start of a conflict. However, calm pairs show the same jump around their first contact, so most of this increase is just what happens when two communities meet.</p>',
      camera: mapAll, base: { dots: 0.6 }, pairs: confCalm });

    S({ id: 'negative',
      html: kicker('What we did not find') + '<h2>What did not work</h2>' +
        '<p>Our original RQ2 asked whether two communities start to write more alike after a conflict. Only ' + O.original.matched_pairs + ' pairs had enough posts before and after, and their change was not different from zero (p = ' + O.original['t-test_p'].toFixed(2) + ').</p>' +
        '<p>Our original RQ3 asked whether close communities answer with less hostility. The effect goes in the same direction, but we cannot tell it apart from chance (permutation p = ' + ans.closeness_p.toFixed(2) + '). For this reason, we changed these two questions, and we report the original analyses in the appendix of our notebook.</p>',
      camera: mapAll, base: { dots: 0.6 }, pairs: confCalm });

    S({ id: 'summary',
      html: kicker('Summary') + '<h2>What we learned</h2>' +
        '<ul class="summary"><li>Conflicts are about identity. Most of them are about politics and gender, while negativity between calm communities is about everyday posts and hobbies.</li>' +
        '<li>Rivals are less similar than calm pairs (except borderline parody/circlejerk conflicts), and aggressive communities resemble each other mostly in style without forming an isolated cluster (RQ1).</li>' +
        '<li>Most targets never answer; those that do answer more hostilely than usual (1.6× odds) and slowly (median 133 days), while conflicts do not escalate and ' + pct(P.conflict_conflict / (P.conflict_conflict + P.conflict_calm)) + ' persist two years later (RQ2).</li>' +
        '<li>Reddit follows full structural balance (both halves of Heider’s theory hold), communities share large targets, and new conflicts can be predicted two years ahead with an AUC of ' + F.auc.Everything.toFixed(2) + ' (0.97 with gradient boosting) (RQ3).</li></ul>',
      camera: mapAll, base: { regions: 0.6 }, pairs: confCalm });

    S({ id: 'explore', cls: 'explore', explore: true,
      get mode() { return exploreView; },
      get base() { return exploreView === 'map' ? { regions: 0.6 } : { dots: 0.6, axes: 1 }; },
      html: kicker('Explore') + '<p>Hover or tap a community to see its conflicts, and click it for details and example posts. Drag to move, and use the buttons or ctrl + scroll to zoom.</p>' +
        '<div class="row" role="group" aria-label="View"><button class="btn" id="v-map" type="button" aria-pressed="true">Map</button><button class="btn" id="v-temper" type="button" aria-pressed="false">Negativity plot</button></div>' +
        '<input class="search" id="search" list="names" placeholder="Find a subreddit, e.g. libertarian" aria-label="Find a subreddit" autocomplete="off"><datalist id="names"></datalist>' +
        '<div class="row"><button class="btn" id="zin" type="button">Zoom in</button><button class="btn" id="zout" type="button">Zoom out</button><button class="btn" id="zfit" type="button">Reset view</button></div>',
      camera: () => (exploreView === 'map' ? mapAll() : wholePlot('temper')),
      pairs: (p) => (p.conflict ? [C.hot, 0.48] : [C.calm, 0.08]),
      overlay(a) {
        dots(aggressive, C.hot, a * 0.9);
        drawLegend([{ kind: 'line', color: C.hot, label: 'conflict' }, { kind: 'line', color: C.calm, label: 'calm pair' }, { color: C.hot, label: 'aggressive community' }], a);
      } });
  }
  let pinnedNode = -1, pinnedIdx = 0;
  const isNodeChart = (s) => !!(s && !s.layout && !s.scene && !['rq1b-tail', 'balance', 'enemies-null'].includes(s.id));
  const isMapInteractive = (s) => isNodeChart(s) && !s.explore;
  function nodePosts(i) {
    if (i < 0) return [];
    const seen = new Set();
    return outOf[i].concat(inOf[i]).filter((c) => {
      if (!c.titles || !c.titles.length) return false;
      const k = c.a * 1e5 + c.b;
      if (seen.has(k)) return false;
      seen.add(k); return true;
    }).sort((a, b) => b.k - a.k);
  }
  function closeStagePost() {
    pinnedNode = -1; pinnedIdx = 0;
    const el = $('#stage-post');
    if (el) { el.hidden = true; el.innerHTML = ''; }
    dirty = true;
  }
  function openCuratedStagePost(stepObj) {
    const el = $('#stage-post');
    if (!el || !stepObj || !stepObj.stagePost) return;
    pinnedNode = -1;
    const res = stepObj.stagePost();
    if (!res || !res.html) return;
    el.innerHTML = res.html;
    el.hidden = false;
    dirty = true;
  }
  function updateStagePost(s) {
    const el = $('#stage-post');
    if (!el) return;
    if (!s || s.explore || !isMapInteractive(s) || pinnedNode < 0) {
      el.hidden = true; el.innerHTML = '';
      dirty = true;
      return;
    }
    const list = nodePosts(pinnedNode);
    if (!list.length) { closeStagePost(); return; }
    const idx = ((pinnedIdx % list.length) + list.length) % list.length;
    pinnedIdx = idx;
    const c = list[idx];
    const bp = c.body_post;
    const postTitle = bp ? bp.title : c.titles[0];
    const postBody = bp ? bp.body : '';
    const postDate = bp && bp.date ? day(bp.date) + ' · ' : '';
    const ctrls = '<span class="sp-ctrls">' +
      (list.length > 1 ? '<button type="button" class="sp-btn" data-sp-nav="-1" aria-label="Previous conflict">‹</button><span class="sp-count">' + (idx + 1) + '/' + list.length + '</span><button type="button" class="sp-btn" data-sp-nav="1" aria-label="Next conflict">›</button>' : '') +
      '<button type="button" class="sp-btn" data-sp-close="1" aria-label="Close post">×</button></span>';
    el.innerHTML = '<div class="r-clip">' +
      '<div class="r-clip-head"><span>r/' + esc(NAME[pinnedNode]) + '</span>' + ctrls + '</div>' +
      '<div class="r-clip-body">' +
        '<div class="r-clip-vote" aria-hidden="true"><span class="r-clip-tri">▲</span><span class="r-clip-score">' + pct(c.k / c.n) + '</span><span class="r-clip-lbl">hostile</span><span class="r-clip-tri dn">▼</span></div>' +
        '<div>' +
          '<div class="r-clip-route"><span class="r-clip-route-from">Posted in ' + r(c.a) + '</span><span class="r-clip-route-arrow" aria-hidden="true">→</span><span class="r-clip-route-to">linking to ' + r(c.b) + '</span></div>' +
          '<div class="r-clip-title"><span class="r-clip-flair">' + (bp ? (bp.neg ? 'Hostile' : 'Conflict post') : (c.hl ? pct(c.h / c.hl) + ' hostile' : 'Conflict')) + '</span>' + esc(postTitle) + '</div>' +
          (postBody ? '<div class="r-clip-selftext"><span class="r-clip-selftext-tag">Aa</span>' + esc(postBody) + '</div>' : '') +
          '<div class="r-clip-meta">' + postDate + c.k + ' of ' + c.n + ' links hostile' + (c.back_n ? ' · replied ' + c.back_k + '/' + c.back_n : '') + '</div>' +
        '</div>' +
      '</div></div>';
    el.hidden = false;
    dirty = true;
  }
  function drawPinnedConflict() {
    if (pinnedNode < 0 || !isMapInteractive(cur)) return;
    const list = nodePosts(pinnedNode);
    if (!list.length) return;
    const c = list[pinnedIdx % list.length];
    arrows([[c.a, c.b]], C.ink, 0.95, 2.8, { head: 8 });
    label(c.a, null, true); label(c.b, null, true);
  }
  function setTopic(t) {
    topicFocus = t;
    document.querySelectorAll('.topic').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.t === t)));
    if (cur && cur.id === 'topics') updateStagePost(cur);
    dirty = true;
  }
  function lines(pairs, color, alpha, width) {
    if (!pairs.length || alpha <= 0.004) return;
    ctx.globalAlpha = Math.min(1, alpha); ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath();
    for (const [a, b] of pairs) { ctx.moveTo(SX[a], SY[a]); ctx.lineTo(SX[b], SY[b]); }
    ctx.stroke();
  }
  function fillTriangles(list, color, alpha, strokeAlpha, strokeWidth, strokeColor) {
    if (!list.length || alpha <= 0.004) return;
    ctx.beginPath();
    for (const t of list) { ctx.moveTo(SX[t[0]], SY[t[0]]); ctx.lineTo(SX[t[1]], SY[t[1]]); ctx.lineTo(SX[t[2]], SY[t[2]]); ctx.closePath(); }
    ctx.globalAlpha = Math.min(1, alpha); ctx.fillStyle = color; ctx.fill();
    if (strokeAlpha && strokeAlpha > 0.004) {
      ctx.globalAlpha = Math.min(1, strokeAlpha); ctx.strokeStyle = strokeColor || color; ctx.lineWidth = strokeWidth || 1; ctx.stroke();
    }
  }

  // ---------- multi-exhibit docking, pinned copy & scroll-scrubbing ----------
  const canvasHost = $('#canvas-host');
  let cur = null, prev = null, k = 1, activeHostSlot = null, activeExhibit = null;

  const EXHIBIT_GROUPS = {
    conflict: ['title', 'rule-0', 'rule-1', 'rule-2', 'rule-3', 'rule-4', 'labels'],
    topics: ['topics', 'links-0', 'links-1', 'links-2', 'links-3'],
    rq1: ['rq1a-0', 'rq1a-2', 'rq1a-3', 'rq1b-0', 'rq1b-tail', 'rq1b-up', 'rq1b-1'],
    rq2: ['pair', 'answers', 'speed', 'last-0', 'last-1'],
    rq3: ['theory', 'balance', 'enemies', 'enemies-null', 'forecast-0', 'forecast-1'],
  };
  const EXHIBITS = [];
  let exploreStep = null;

  function dockCanvas(slot, isExplore) {
    if (activeHostSlot === slot) return;
    activeHostSlot = slot;
    canvasHost.hidden = false;
    slot.appendChild(canvasHost);
    canvasHost.classList.toggle('exploring', !!isExplore);
    resize();
    dirty = true;
  }

  function setActiveStepBlock(ex, idx) {
    ex.curIdx = idx;
    if (ex.stepCount) ex.stepCount.textContent = (idx + 1) + ' / ' + ex.steps.length;
    if (ex.dots) ex.dots.forEach((d, i) => { d.classList.toggle('active', i === idx); d.setAttribute('aria-current', i === idx ? 'step' : 'false'); });
    ex.blocks.forEach((b, i) => b.classList.toggle('active', i === idx));
    const st = ex.steps[idx];
    if (st && cv) {
      const h = ex.blocks[idx] && ex.blocks[idx].querySelector('h2');
      cv.setAttribute('aria-label', (h ? h.textContent + ' — ' : '') + 'Exhibit step ' + (idx + 1) + ' of ' + ex.steps.length);
    }
  }

  function applyState(s, instant) {
    const m = s.mode || 'map';
    if (m !== mode) setMode(m, instant);
    Object.assign(baseFrom, base);
    baseTo = Object.assign({}, BASE_DEFAULT, s.base);
    baseK = instant || reduce ? 1 : 0; if (baseK === 1) Object.assign(base, baseTo);
    aimCamera(s, instant);
    dirty = true;
  }

  function activate(s, instant) {
    if (cur === s) return;
    prev = cur; cur = s;
    const sameScene = !!(prev && prev.scene && prev.scene === s.scene);
    kFixed = instant || reduce || sameScene; k = kFixed ? 1 : 0;
    sp = instant || reduce || !prev ? 1 : 0; layerFrom = prev;
    if (s.scene) {
      s.scene.target = s.beat + 0.99;
      if (instant || reduce) {
        s.scene.t = s.scene.target;
      } else if (!sameScene || Math.abs(s.beat - prev.beat) > 1 || s.beat < prev.beat) {
        s.scene.t = s.beat;
      }
    }
    applyState(s, instant);
    closeStagePost();
    if (s.enter) s.enter();
    canvasHost.classList.toggle('exploring', !!s.explore);
    if (!s.explore) { selected = -1; $('#inspector').hidden = true; }
  }

  function updateNavHighlight() {
    const vh = innerHeight;
    let activeSec = 'conflict';
    document.querySelectorAll('[data-nav]').forEach((el) => {
      if (el.getBoundingClientRect().top <= vh * 0.45) activeSec = el.dataset.nav;
    });
    document.querySelectorAll('#nav-tabs a[data-sec]').forEach((a) => {
      a.classList.toggle('active', a.dataset.sec === activeSec);
    });
  }

  function onScroll() {
    const vh = innerHeight, mid = vh * 0.5;
    updateNavHighlight();

    const exploreStage = $('#explore-stage');
    const candidates = EXHIBITS.map((ex) => ({ ex, el: ex.el, slot: ex.slot, isExplore: false }))
      .concat([{ ex: null, el: exploreStage, slot: exploreStage, isExplore: true }]);

    let best = candidates[0], bestDist = Infinity;
    for (const c of candidates) {
      const r = c.el.getBoundingClientRect();
      const dist = r.top <= mid && r.bottom >= mid ? 0 : Math.min(Math.abs(r.top - mid), Math.abs(r.bottom - mid));
      if (dist < bestDist) { bestDist = dist; best = c; }
    }

    if (best.isExplore) {
      activeExhibit = null;
      dockCanvas(best.slot, true);
      activate(exploreStep, true);
      return;
    }

    const ex = best.ex;
    const switchedExhibit = activeExhibit !== ex;
    activeExhibit = ex;
    dockCanvas(ex.slot, false);

    // Pick whichever scrolling text card is closest to the comfortable reading line (42% down viewport)
    const readLine = vh * (narrow ? 0.65 : 0.42);
    let idx = 0, bestCardDist = Infinity;
    ex.blocks.forEach((b, i) => {
      const r = b.getBoundingClientRect();
      const center = (r.top + r.bottom) / 2;
      const d = Math.abs(center - readLine);
      if (d < bestCardDist) { bestCardDist = d; idx = i; }
    });

    const st = ex.steps[idx];
    if (cur !== st || switchedExhibit) {
      setActiveStepBlock(ex, idx);
      activate(st, false);
    }
  }

  let scrollQueued = false;
  function scheduleScroll() {
    if (scrollQueued) return;
    scrollQueued = true;
    requestAnimationFrame(() => { scrollQueued = false; onScroll(); });
  }

  // ---------- loop ----------
  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(64, now - last); last = now;
    if (!D || !cur) return;
    let busy = tween(dt);
    busy = stepBase(dt) || busy;
    if (cur.tick) busy = cur.tick(dt) || busy;
    if (sp < 1) {
      const dur = cur.duration ? cur.duration * 0.65 : 850;
      sp = Math.min(1, sp + dt / dur);
      busy = true;
    }
    if (!kFixed) k = sp;
    if (cur.scene) {
      const sc = cur.scene, d = sc.target - sc.t;
      if (Math.abs(d) > 0.001) {
        const stepSize = dt / 950;
        sc.t = Math.abs(d) <= stepSize ? sc.target : sc.t + Math.sign(d) * stepSize;
        busy = true;
      } else sc.t = sc.target;
    }
    if (!busy && !dirty) return;
    dirty = false;
    project();
    ctx.globalAlpha = 1; ctx.clearRect(0, 0, W, H);
    drawBase();
    const e = ease(k);
    labels = [];
    if (prev && prev.overlay && k < 0.4) prev.overlay(1 - k / 0.4);
    labels = [];
    if (cur.overlay && k >= 0.35) cur.overlay(k < 1 ? (k - 0.35) / 0.65 : 1);
    drawFocus();
    drawPinnedConflict();
    drawLabels(1);
    ctx.globalAlpha = 1;
  }
  function drawFocus() {
    if (!isNodeChart(cur)) return;
    const f = focusNode();
    if (f < 0) return;
    arrows(outOf[f].map((c) => [c.a, c.b]), C.hot, 0.95, 1.8, { head: 6 });
    arrows(inOf[f].map((c) => [c.a, c.b]), C.hot2, 0.9, 1.5, { head: 6, dash: [4, 3] });
    ctx.globalAlpha = 1; ctx.strokeStyle = C.flag; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(SX[f], SY[f], nodeR(f) + 3, 0, 6.2832); ctx.stroke();
  }

  // ---------- pointer ----------
  const tip = $('#tip');
  function nearest(mx, my, isTouch) {
    let best = -1, bd = isTouch ? 484 : 144;
    for (let i = 0; i < NN; i++) { const dx = SX[i] - mx, dy = SY[i] - my, d = dx * dx + dy * dy - nodeR(i) * nodeR(i); if (d < bd) { bd = d; best = i; } }
    return best;
  }
  const local = (e) => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  let drag = null;
  cv.addEventListener('pointerdown', (e) => { if (cur && cur.explore) { drag = { x: e.clientX, y: e.clientY, cx: cam.cx, cy: cam.cy, moved: false }; cv.setPointerCapture(e.pointerId); } });
  cv.addEventListener('pointermove', (e) => {
    if (!D || !cur) return;
    const [mx, my] = local(e);
    if (drag) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true;
      if (drag.moved) { cam.cx = drag.cx - dx / cam.s; cam.cy = drag.cy - dy / cam.s; camK = 1; tip.hidden = true; dirty = true; return; }
    }
    if (!isNodeChart(cur)) {
      if (hover >= 0) { hover = -1; dirty = true; }
      cv.classList.remove('pointing');
      tip.hidden = true;
      return;
    }
    const i = nearest(mx, my);
    if (i !== hover) { hover = i; dirty = true; }
    cv.classList.toggle('pointing', i >= 0);
    if (i < 0) { tip.hidden = true; return; }
    const n = D.nodes[i];
    const canRead = isMapInteractive(cur) && nodePosts(i).length > 0;
    tip.innerHTML = '<b>r/' + esc(n.id) + '</b><span>' + pct(n.neg, 1) + ' of its ' + fmt(n.sent) + ' links negative · ' + fmt(n.received) + ' received' + (n.out + n.in ? '<br>conflicts: starts ' + n.out + ', receives ' + n.in : '<br>in no conflict') + (canRead ? '<br><i>Click to read a real post</i>' : '') + '</span>';
    tip.hidden = false;
    tip.style.left = clamp(mx + 14, 4, W - tip.offsetWidth - 4) + 'px'; tip.style.top = clamp(my + 14, 4, H - tip.offsetHeight - 4) + 'px';
  });
  cv.addEventListener('pointerup', (e) => {
    if (drag && !drag.moved && cur && cur.explore) { const [mx, my] = local(e); select(nearest(mx, my, e.pointerType === 'touch')); }
    drag = null;
  });
  cv.addEventListener('click', (e) => {
    if (!cur || !isMapInteractive(cur)) return;
    const [mx, my] = local(e);
    const i = nearest(mx, my, e.pointerType === 'touch');
    if (i >= 0 && nodePosts(i).length) {
      if (pinnedNode === i) pinnedIdx++;
      else { pinnedNode = i; pinnedIdx = 0; }
      updateStagePost(cur);
    } else if (pinnedNode >= 0) {
      closeStagePost();
    }
  });
  cv.addEventListener('pointerleave', () => { if (hover >= 0) { hover = -1; dirty = true; } tip.hidden = true; });
  cv.addEventListener('wheel', (e) => { if (!cur || !cur.explore || !e.ctrlKey) return; e.preventDefault(); zoomBy(Math.exp(-e.deltaY * 0.004)); }, { passive: false });
  function zoomBy(f) { cam.s = clamp(cam.s * f, 200, 60000); camK = 1; dirty = true; }

  const insp = $('#inspector');
  function select(i) {
    selected = i; dirty = true;
    if (i < 0) { insp.hidden = true; return; }
    const n = D.nodes[i];
    const rows = outOf[i].map((c) => ({ o: c.b, arrow: c.mutual ? '↔' : '→', c })).concat(inOf[i].filter((c) => !c.mutual).map((c) => ({ o: c.a, arrow: '←', c }))).sort((a, b) => b.c.k - a.c.k);
    const q = outOf[i].find((c) => c.body_post || c.titles.length);
    const qTitle = q ? (q.body_post ? q.body_post.title : q.titles[0]) : '';
    const qBody = q && q.body_post ? q.body_post.body : '';
    insp.innerHTML = '<header><h3><a href="https://www.reddit.com/r/' + encodeURIComponent(n.id) + '/" target="_blank" rel="noopener">r/' + esc(n.id) + '</a></h3><button class="close" type="button" aria-label="Close">×</button></header>' +
      '<div class="meta">' + (n.type !== 'regular' ? (n.type === 'opposition' ? 'against ' + esc(n.about || 'another community') : esc(n.type) + (n.about ? ' of ' + esc(n.about) : '')) + ' · ' : '') + pct(n.neg) + ' of its ' + fmt(n.sent) + ' links negative · ' + fmt(n.received) + ' links received</div>' +
      (rows.length ? '<ul>' + rows.map((x) => '<li><button type="button" data-n="' + x.o + '"><span class="arrow">' + x.arrow + '</span><span class="name">r/' + esc(NAME[x.o]) + '</span><span class="n">' + x.c.k + ' of ' + x.c.n + ' negative</span></button></li>').join('') + '</ul>' : '<div class="meta">In no conflict.</div>') +
      (q ? '<q>' + esc(qTitle) + '</q>' + (qBody ? '<div class="r-clip-selftext"><span class="r-clip-selftext-tag">Aa</span>' + esc(qBody) + '</div>' : '') + '<div class="meta">Posted in r/' + esc(n.id) + ' → linking to r/' + esc(NAME[q.b]) + '</div>' : '');
    insp.hidden = false;
    insp.querySelector('.close').onclick = () => select(-1);
    insp.querySelectorAll('[data-n]').forEach((b) => (b.onclick = () => focusOn(+b.dataset.n)));
  }
  function focusOn(i) {
    select(i);
    const t = fitCamera([i].concat(outOf[i].map((c) => c.b), inOf[i].map((c) => c.a)), { minSide: 0.1, pad: 1.3, mode: mode });
    Object.assign(camFrom, cam); Object.assign(camTo, { cx: t.cx, cy: t.cy, s: t.s }); camK = reduce ? 1 : 0; if (camK === 1) Object.assign(cam, camTo);
  }
  function setView(v) {
    exploreView = v;
    const vt = $('#v-temper'), vm = $('#v-map');
    if (vt) vt.setAttribute('aria-pressed', String(v === 'temper'));
    if (vm) vm.setAttribute('aria-pressed', String(v === 'map'));
    if (cur && cur.explore) applyState(cur);
  }

  // ---------- unified Technical Notes drawer ----------
  const notesBackdrop = $('#notes-backdrop'), notesDrawer = $('#notes-drawer');
  function openNote(id) {
    notesBackdrop.hidden = false; notesDrawer.hidden = false;
    document.querySelectorAll('.note-entry').forEach((el) => el.classList.toggle('active', el.id === id));
    const target = id && $('#' + id);
    if (target) target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'nearest' });
  }
  function closeNotes() { notesBackdrop.hidden = true; notesDrawer.hidden = true; }
  $('#open-notes-btn').addEventListener('click', () => openNote('note-1'));
  $('#notes-close').addEventListener('click', closeNotes);
  notesBackdrop.addEventListener('click', closeNotes);
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!notesDrawer.hidden) closeNotes();
      if (pinnedNode >= 0) closeStagePost();
    }
  });

  // ---------- curated editorial SNAP examples (prose transitions only, never on charts) ----------
  function archiveRow(o, rank) {
    const ia = IDX[o.a], ib = IDX[o.b];
    const cls = o.tone === 'calm' ? ' is-calm' : o.tone === 'flag' ? ' is-flag' : '';
    const arrowUp = o.tone === 'calm' ? '' : ' is-hot';
    const arrowDn = o.tone === 'calm' ? ' is-calm' : '';
    const isVote = o.isVote !== false && (o.lbl === 'hostile' || o.lbl === 'neg' || /%$/.test(o.metric || ''));
    const gutter = isVote
      ? '<div class="rl-vote" aria-hidden="true">' +
          '<span class="rl-arrow' + arrowUp + '">▲</span>' +
          '<span class="rl-score' + cls + '">' + esc(o.metric) + '</span>' +
          '<span class="rl-score-lbl">' + esc(o.lbl) + '</span>' +
          '<span class="rl-arrow' + arrowDn + '">▼</span>' +
        '</div>'
      : '<div class="rl-badge" aria-hidden="true">' +
          '<span class="rl-score' + cls + '">' + esc(o.metric) + '</span>' +
          '<span class="rl-score-lbl">' + esc(o.lbl) + '</span>' +
        '</div>';
    return '<li class="rl-item">' +
      '<span class="rl-rank">' + rank + '</span>' +
      gutter +
      '<div class="rl-main">' +
        '<div class="rl-route"><span class="rl-route-from">Posted in ' + r(ia) + '</span><span class="rl-route-arrow" aria-hidden="true">→</span><span class="rl-route-to">linking to ' + r(ib) + '</span></div>' +
        '<div class="rl-title-row"><span class="rl-flair' + cls + '">' + esc(o.flair) + '</span><span class="rl-title">' + esc(o.title) + '</span></div>' +
        (o.body ? '<div class="r-clip-selftext"><span class="r-clip-selftext-tag">Aa</span>' + esc(o.body) + '</div>' : '') +
        '<div class="rl-tagline">' + esc(o.meta) + '</div>' +
      '</div>' +
    '</li>';
  }
  function archiveBox(head, sub, rows) {
    return '<div class="reddit-list">' +
      '<div class="rl-head"><span>' + esc(head) + '</span><span class="rl-head-sub">' + esc(sub) + '</span></div>' +
      '<ol class="rl-items">' + rows.map((o, i) => archiveRow(o, i + 1)).join('') + '</ol></div>';
  }
  function renderStoryHook() {
    const q1 = D.quotes.find((q) => NAME[q.a] === 'the_donald' && NAME[q.b] === 'hillaryclinton');
    const q2 = D.quotes.find((q) => NAME[q.a] === 'hillaryclinton' && NAME[q.b] === 'the_donald');
    if (!q1 || !q2) return '';
    return archiveBox('From the SNAP Archive · One Real Exchange', '2016', [
      { a: 'the_donald', b: 'hillaryclinton', metric: 'Jan', lbl: '2016', flair: 'Attack', title: q1.title, meta: day(q1.date) + ' · one of 53 links from r/the_donald to r/hillaryclinton' },
      { a: 'hillaryclinton', b: 'the_donald', metric: '+146d', lbl: 'later', flair: 'Reply', tone: 'flag', title: q2.title, meta: day(q2.date) + ' · 146 days later, r/hillaryclinton answers back' },
    ]);
  }
  function renderEditorialExamples() {
    const cLib = confOf('enoughlibertarianspam', 'libertarian');
    const cWn = confOf('enoughlibertarianspam', 'worldnews');
    const cGcj = confOf('gamingcirclejerk', 'games');
    const qSas = D.quotes.find((q) => NAME[q.a] === 'shiteuropeanssay' && NAME[q.b] === 'shitamericanssay');
    const qTil = D.quotes.find((q) => NAME[q.a] === 'shiteuropeanssay' && NAME[q.b] === 'todayilearned');

    const conflictEx = '<p class="prose">Why separate hostile links from SNAP\'s raw negative tone? A negative score often just reflects a gross or heavy topic — not an attack on the other community:</p>' +
      archiveBox('SNAP Archive · Hostile vs. Negative Tone', 'Why Haiku labels matter', [
        { a: 'enoughlibertarianspam', b: 'libertarian', metric: '96%', lbl: 'hostile', flair: 'Hostile', title: titleOf('enoughlibertarianspam', 'libertarian', 0), meta: cLib.k + ' of ' + cLib.n + ' links hostile · 54/56 negative links attack the target' },
        { a: 'askreddit', b: 'wtf', metric: '0%', lbl: 'hostile', flair: 'Non-hostile', tone: 'calm', title: 'Hair dressers of Reddit, who was your most disgusting client?', meta: '9 of 25 links had negative tone, 0/9 hostile · classified as calm' },
      ]);

    const topicsEx = archiveBox('SNAP Archive · Identity Conflict vs. Gaming Parody', 'What the words sound like', [
      { a: 'enoughlibertarianspam', b: 'worldnews', metric: pct(cWn.k / cWn.n), lbl: 'hostile', flair: 'Politics', title: titleOf('enoughlibertarianspam', 'worldnews', 0), meta: cWn.k + ' of ' + cWn.n + ' links hostile · ideological critique' },
      { a: 'gamingcirclejerk', b: 'games', metric: pct(cGcj.k / cGcj.n), lbl: 'hostile', flair: 'Games & parody', tone: 'flag', title: cGcj.body_post ? cGcj.body_post.title : titleOf('gamingcirclejerk', 'games', 0), body: cGcj.body_post ? cGcj.body_post.body : '', meta: 'parody mocking gaming culture rather than political identity' },
    ]);

    const triangleEx = (qSas && qTil) ? '<p class="prose">In practice, most conflict triangles look like this: two rival communities both mocking threads on the same giant front-page hub, which never fights back.</p>' +
      archiveBox('SNAP Archive · A Shared-Target Triangle', 'r/shiteuropeanssay · r/shitamericanssay · r/todayilearned', [
        { a: 'shiteuropeanssay', b: 'shitamericanssay', metric: 'Leg 1', lbl: 'rival', flair: 'Rival → Rival', title: qSas.title, meta: day(qSas.date) + ' · one smaller community attacks the other' },
        { a: 'shiteuropeanssay', b: 'todayilearned', metric: 'Leg 2', lbl: 'hub', flair: 'Shared hub', tone: 'flag', title: qTil.title, meta: day(qTil.date) + ' · both rivals also attack r/todayilearned' },
      ]) : '';

    return { conflictEx, topicsEx, triangleEx };
  }

  // ---------- start ----------
  function init(data) {
    prepare(data); computeRegions(); preparePairs(); buildSteps();
    const byId = Object.fromEntries(STEPS.map((s) => [s.id, s]));
    exploreStep = byId.explore;

    // Populate opening hook + interleaved blog prose blocks with curated non-intrusive examples
    const stripKicker = (html) => html.replace(/<span class="kicker">[^<]*<\/span>/g, '');
    const hookEl = $('#story-hook');
    if (hookEl) hookEl.innerHTML = renderStoryHook();
    const exs = renderEditorialExamples();
    const pcEl = $('#prose-conflict');
    if (pcEl) pcEl.innerHTML = exs.conflictEx;
    $('#prose-topics').innerHTML = stripKicker(byId.words.html) + exs.topicsEx;
    $('#prose-rq3-pre').innerHTML = stripKicker(byId.social.html);
    $('#prose-rq3-post').innerHTML = exs.triangleEx + stripKicker(byId.other.html) + stripKicker(byId.negative.html) + stripKicker(byId.summary.html);

    // Initialize each focused exhibit with naturally scrolling left step cards + sticky right canvas
    document.querySelectorAll('.exhibit[data-exhibit]').forEach((el) => {
      const key = el.dataset.exhibit;
      const steps = (EXHIBIT_GROUPS[key] || []).map((id) => byId[id]).filter(Boolean);
      const isHot = key === 'conflict' || key === 'rq2';
      const stepsWrap = el.querySelector('.exhibit-steps');
      stepsWrap.innerHTML = steps.map((s) => '<article class="step-block' + (isHot ? ' is-hot' : '') + '" data-id="' + s.id + '">' + s.html + '</article>').join('');
      const stepCountEl = el.querySelector('.ex-step-count');
      const dotsWrap = document.createElement('span');
      dotsWrap.className = 'ex-step-dots';
      dotsWrap.setAttribute('role', 'navigation');
      dotsWrap.setAttribute('aria-label', 'Jump to step');
      dotsWrap.innerHTML = steps.map((s, i) => '<button type="button" class="ex-dot" data-jump-step="' + i + '" aria-label="Step ' + (i + 1) + ' of ' + steps.length + '"></button>').join('');
      if (stepCountEl && stepCountEl.parentNode) {
        const rightGroup = document.createElement('span');
        rightGroup.className = 'ex-bar-right';
        stepCountEl.parentNode.insertBefore(rightGroup, stepCountEl);
        rightGroup.appendChild(dotsWrap);
        rightGroup.appendChild(stepCountEl);
      }
      const ex = {
        key, el, steps,
        blocks: Array.from(stepsWrap.querySelectorAll('.step-block')),
        dots: Array.from(dotsWrap.querySelectorAll('.ex-dot')),
        slot: el.querySelector('.canvas-slot'),
        stepCount: stepCountEl,
        curIdx: -1,
      };
      ex.dots.forEach((btn, i) => {
        btn.onclick = () => {
          const blk = ex.blocks[i];
          if (blk) blk.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
        };
      });
      setActiveStepBlock(ex, 0);
      EXHIBITS.push(ex);
    });
    document.querySelectorAll('.topic').forEach((b) => {
      b.onclick = () => setTopic(topicFocus === +b.dataset.t ? -1 : +b.dataset.t);
    });

    // Standalone Explorer controls
    $('#names').innerHTML = NAME.map((n) => '<option value="' + esc(n) + '">').join('');
    $('#search').addEventListener('change', (e) => {
      const i = IDX[e.target.value.trim().toLowerCase().replace(/^\/?r\//, '')];
      if (i !== undefined) { dockCanvas($('#explore-stage'), true); activate(exploreStep, true); focusOn(i); e.target.value = ''; }
    });
    $('#zin').onclick = () => zoomBy(1.6);
    $('#zout').onclick = () => zoomBy(1 / 1.6);
    $('#zfit').onclick = () => aimCamera(cur);
    $('#v-temper').onclick = () => setView('temper');
    $('#v-map').onclick = () => setView('map');

    // Fill inline data-s stats
    const formats = { int: fmt, pct1: (x) => pct(x, 1), dec1: (x) => x.toFixed(1) };
    document.querySelectorAll('[data-s]').forEach((el) => { el.textContent = formats[el.dataset.f](D.stats[el.dataset.s]); });

    // Dock canvas into Exhibit 1 initially and boot
    dockCanvas(EXHIBITS[0].slot, false);
    setMode('map', true);
    $('#loading').hidden = true;
    activeExhibit = EXHIBITS[0];
    activate(EXHIBITS[0].steps[0], true);
    onScroll();
    addEventListener('scroll', scheduleScroll, { passive: true });

    // Global delegated hover ping for r/subreddit mentions and interactive controls
    document.body.addEventListener('pointerover', (e) => { const el = e.target.closest('.r[data-i]'); if (el) { hover = +el.dataset.i; dirty = true; } });
    document.body.addEventListener('pointerout', (e) => { if (e.target.closest('.r[data-i]')) { hover = -1; dirty = true; } });
    document.body.addEventListener('click', (e) => {
      const noteLink = e.target.closest('[data-note]');
      if (noteLink) { e.preventDefault(); openNote(noteLink.dataset.note); return; }
      const replayBtn = e.target.closest('[data-replay]');
      if (replayBtn) {
        const targetStep = byId[replayBtn.dataset.replay];
        if (targetStep && targetStep.scene) { targetStep.scene.t = targetStep.beat; targetStep.scene.target = targetStep.beat + 0.99; dirty = true; }
        return;
      }
      const redrawBtn = e.target.closest('[data-redraw-random]');
      if (redrawBtn) {
        const st = byId['rq1b-1'];
        if (st && st.enter) { st.enter(); dirty = true; }
        return;
      }
      const openPostBtn = e.target.closest('[data-open-stage-post]');
      if (openPostBtn) {
        const stepObj = byId[openPostBtn.dataset.openStagePost] || cur;
        openCuratedStagePost(stepObj);
        return;
      }
      const jumpChip = e.target.closest('[data-jump-sub]');
      if (jumpChip) {
        const subName = jumpChip.dataset.jumpSub.toLowerCase();
        const i = IDX[subName];
        if (i !== undefined) { dockCanvas($('#explore-stage'), true); activate(exploreStep, true); focusOn(i); }
        return;
      }
      const rMention = e.target.closest('.r[data-i]');
      if (rMention && e.pointerType === 'touch') {
        hover = +rMention.dataset.i; dirty = true;
      }
      const navBtn = e.target.closest('[data-sp-nav]');
      if (navBtn && pinnedNode >= 0) { pinnedIdx += +navBtn.dataset.spNav; updateStagePost(cur); return; }
      if (e.target.closest('[data-sp-close]')) { closeStagePost(); return; }
      const inspectBtn = e.target.closest('[data-inspect]');
      if (inspectBtn) {
        const i = +inspectBtn.dataset.inspect;
        const sec = $('#explore');
        if (sec) sec.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
        dockCanvas($('#explore-stage'), true);
        activate(exploreStep, true);
        focusOn(i);
      }
    });

    // Optional deep-link ?sub=libertarian into Explorer
    const initSub = new URLSearchParams(location.search).get('sub');
    if (initSub) {
      const i = IDX[initSub.trim().toLowerCase().replace(/^\/?r\//, '')];
      if (i !== undefined) {
        const sec = $('#explore');
        if (sec) sec.scrollIntoView({ behavior: 'auto', block: 'start' });
        dockCanvas($('#explore-stage'), true);
        activate(exploreStep, true);
        focusOn(i);
      }
    }
  }
  addEventListener('resize', resize);
  requestAnimationFrame(frame);
  fetch('network.json?v=31').then((res) => { if (!res.ok) throw new Error(res.status); return res.json(); }).then(init).catch((err) => {
    $('#loading').textContent = 'Could not load network.json (' + err.message + '). Serve this folder over HTTP, for example with python -m http.server.';
  });
})();
