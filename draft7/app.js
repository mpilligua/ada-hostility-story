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
  const TOPIC_SHORT = { 'Government and the economy': 'Economy', 'Gender and feminism': 'Gender', 'Race and Trump': 'Race and Trump', 'Mockery and parodies': 'Parodies', 'Conspiracies': 'Conspiracies' };
  const topicShort = (name) => TOPIC_SHORT[name] || name;
  function topicSpec(t) {
    const withTitle = CONF.filter((c) => c.titles && c.titles.length && (t < 0 || c.topic === t));
    const c = withTitle.sort((x, y) => y.k - x.k)[0] || CONF[0];
    return { a: NAME[c.a], b: NAME[c.b], flair: c.topic >= 0 ? topicShort(D.topics.names[c.topic]) : 'Hostile', title: c.titles[0] || '' };
  }
  function topicClipHtml(t) {
    const sp = topicSpec(t);
    const c = confOf(sp.a, sp.b);
    return clipCard({
      a: sp.a, b: sp.b,
      head: t < 0 ? 'A post from the largest conflict' : 'A post about ' + topicShort(D.topics.names[t]).toLowerCase(),
      closeable: true,
      flair: sp.flair,
      metric: c ? pct(c.k / c.n) : '',
      metricLbl: 'hostile',
      title: sp.title,
      meta: c ? c.k + ' of ' + c.n + ' links hostile' : '',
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
    ctx.fillText((pre ? 'Share of its links that are hostile, before 2016' : 'Share of its links that are hostile') + ' (log scale) →', right, bottom + 24);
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
        ctext('days from first attack to first hostile reply (30-day bins)', (b.L + b.R) / 2, b.B + 32, { align: 'center', color: C.muted, size: small });
        ctext(LAG.nPos + ' pairs where attacker struck first (' + LAG.targetFirst + ' others had target hostile earlier)', b.L, b.T - 10, { color: C.muted, size: small });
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

      arrows([[ia, ib]], C.hot, Math.max(0.3 * top * (1 - phase(t, 1, 1.3)), (1 - p0) * a), 2.6, { head: 9 });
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
        ctext('usual share ' + pct(ref, 1), SXs(ref) - 6, sy - (narrow ? 18 : 26), { align: 'right', color: C.ink2, size: narrow ? 10.5 : 11.5 });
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
        withAlpha(pa * (1 - phase(t, 4.05, 4.45)), () => {
          ctx.strokeStyle = C.ink; ctx.lineWidth = 1.5; ctx.beginPath();
          for (let n = 1; n <= nSeen; n++) (n > 1 ? ctx.lineTo(b.X(n), b.Y(cum[n] / n)) : ctx.moveTo(b.X(n), b.Y(cum[n] / n)));
          ctx.stroke();
          const iv = ivs[nSeen];
          cline(b.X(nSeen), b.Y(iv[0]), b.X(nSeen), b.Y(iv[1]), statusColor(nSeen), 4);
        });
        withAlpha(pa, () => {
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
  let exploreView = 'map', topicFocus = -1, randomGroup = [], ruleSceneRef = null;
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
    const sim = s.similarity, ans = s.answers, B = s.balance, F = s.forecast;
    const linkLabels = s.labels['link is hostile (attack or criticism)'];
    const bar = (name, value, max, cls, text) => '<span>' + name + '</span><span class="track"><i class="' + (cls || '') + '" style="width:' + (100 * Math.max(0, value) / max).toFixed(1) + '%"></i></span><b>' + text + '</b>';
    const so = (text) => '<p>' + text + '</p>';
    const pval = (p) => (p < 0.001 ? 'p < 0.001' : 'p = ' + p.toFixed(3));
    const ci = (lo, hi, d) => '95% CI ' + lo.toFixed(d === undefined ? 2 : d) + ' to ' + hi.toFixed(d === undefined ? 2 : d);
    const mapAll = () => fitCamera(all(), { trim: 0.01 });
    const aggressive = range(NN).filter((i) => N[i].aggressive);
    const isAgg = new Uint8Array(NN); aggressive.forEach((i) => (isAgg[i] = 1));
    const elsIdx = IDX.enoughlibertarianspam, libIdx = IDX.libertarian;
    const cEls = confOf('enoughlibertarianspam', 'libertarian');
    const R0 = D.replay[0], r0k = R0.seq_ab.reduce((x, y) => x + y, 0);
    const ordinal = (k) => k + (k % 10 === 1 && k !== 11 ? 'st' : k % 10 === 2 && k !== 12 ? 'nd' : k % 10 === 3 && k !== 13 ? 'rd' : 'th');
    const prPct = (i) => ordinal(Math.round(100 * N[i].pr));

    // ---------- 1. the rule ----------
    S({ id: 'title', cls: 'title',
      html: '<h2>The map of Reddit</h2>' +
        '<p>Each dot is one of the ' + fmt(s.analysis_set) + ' most active English-speaking subreddits. Two subreddits are close on the map when many of the same users post in both.</p>' +
        '<p>The red arrows are <span class="hot">conflicts</span> and the blue lines are <span class="calm">calm pairs</span>. We explain below how we decide which is which.</p>' +
        '<p class="hint">Scroll to follow the story. If you hover a subreddit name in the text, you can find it on the map.</p>',
      camera: mapAll, base: { regions: 0.6 }, pairs: confCalm,
      overlay(a) { drawLegend([{ kind: 'line', color: C.hot, label: 'conflict' }, { kind: 'line', color: C.calm, label: 'calm pair' }], a); } });

    const rule = ruleScene(); ruleSceneRef = rule; const pairCam = () => fitCamera([R0.a, R0.b], { minSide: 0.12, pad: 1.6 });
    const ruleText = [
'<h2>We start with one pair</h2>' +
        '<p>Every arrow on the map is made of links, so we open one to see what is inside. This is the arrow from ' + r(R0.a) + ' to ' + r(R0.b) + '. It has ' + R0.n_ab + ' links, and each dot is one of them, in the order they were posted.</p>' +
        '<p>The red dots are the hostile links, where the post attacks or criticises the other community. The dataset only tells us if the tone of a post is negative, so we used an LLM to read every negative post and say if it is really against the other community.</p>' +
        '<p class="hint">Can we trust the LLM? We compared it with our own hand labels, and <a href="#note-3" data-note="note-3">we explain it here</a>.</p>' +
        '<div class="step-actions"><button type="button" class="step-btn" data-replay="rule-0">↻ Replay</button></div>',
      '<p>' + r0k + ' of these ' + R0.n_ab + ' links are hostile, which is ' + pct(r0k / R0.n_ab) + '. To know if that is a lot, we need something to compare it with. Over all our communities only ' + pct(s.reference, 1) + ' of links are hostile, so this pair is clearly above what is normal.</p>' +
        '<p>We decided that a pair has to be above 1.75 times the normal share to count as a conflict, which is ' + pct(s.threshold, 1) + '.</p>',
      '<p>The problem is that a percentage can be misleading when there are few links. A pair with 2 links, one of them hostile, is already at 50%, and nobody would call that a conflict.</p>' +
        '<p>So we also need to know how sure we are. The red bar shows this uncertainty. It covers the shares that are still believable with the links that we have seen so far. With a handful of links the bar is very wide, and it gets narrower with every new link.</p>' +
        '<p>We call the pair a <span class="hot">conflict</span> when the whole bar is above ' + pct(s.threshold, 1) + ', and <span class="calm">calm</span> when the whole bar is below.</p>' +
        '<p>To compute the bar we use a beta-binomial model' + fn(4) + '. We chose it because a link is either hostile or not, which is what a binomial describes, and because it lets us start from the normal share when a pair still has few links.</p>' +
        '<div class="step-actions"><button type="button" class="step-btn" data-replay="rule-2">↻ Replay the links</button></div>',
      '<p>We can show the same thing in one plot. The horizontal axis is the number of links of the pair, and the vertical axis is its share of hostile links. The black line is our pair as its links arrive, and the vertical bar is the same uncertainty as before.</p>' +
        '<p>The amber curve is the lowest share that a pair needs to be a conflict. It is high on the left, because with few links we need a very high share to be sure. On the right it gets close to ' + pct(s.threshold, 1) + '.</p>',
      '<h2>' + fmt(s.conflicts) + ' conflicts</h2>' +
        '<p>Now we do this for every pair, and each pair becomes a dot. We find <span class="num hot">' + fmt(s.conflicts) + '</span> conflicts above the amber curve, and ' + fmt(s.calm) + ' calm pairs that are clearly below it.</p>' +
        '<p>The other ' + fmt(s.undetermined) + ' pairs do not have enough links for us to decide, so we do not use them.</p>'];
    ruleText.forEach((html, beat) => S({ id: 'rule-' + beat, html, scene: rule, beat,
      overlay: (a) => rule.draw(rule.t, a),
      camera: beat < 3 ? pairCam : mapAll,
      layout: beat >= 3 ? PLANE : null,
      curve: () => (beat === 3 ? phase(rule.t, 3.35, 3.7) : 1),
      base: { dots: beat === 0 ? 0.5 : 0.1 },
      pairs: beat === 4 ? confCalmPlot : beat === 0 ? () => null : () => false }));

    const calmEx = PAIRS.find((p) => !p.conflict && NAME[p.a] === 'writingprompts' && NAME[p.b] === 'askreddit');
    const hostileColor = (p) => { const q = Math.round(4 * p.h / p.hl) / 4; return mix('#8c99a6', C.hot, q); };
    const LN = s.label_noise;
    S({ id: 'labels',
      html: '<h2>Why we count hostile links and not all negative links</h2>' +
        '<p>The dataset already comes with a label that says if a post is negative, so we could have counted those. The problem is that a negative post is often not against the community that it links to.</p>' +
        (calmEx ? '<p>For example, ' + r(calmEx.a) + ' sent ' + calmEx.hl + ' negative links to ' + r(calmEx.b) + '. The LLM found that none of them is hostile, because the negative tone comes from the stories that people write there.</p>' : '') +
        '<div class="bars"><span class="head">Negative links that are really hostile</span>' + bar('in conflicts', s.hostile.conflict, 1, 'hot', pct(s.hostile.conflict)) + bar('in calm pairs', s.hostile.calm, 1, 'calm', pct(s.hostile.calm)) + '</div>' +
        so('If we counted all negative links, many calm pairs would look like conflicts when they are not.'),
      camera: mapAll, layout: PLANE, base: { dots: 0.1 }, pairs: confCalmPlot,
      overlay(a) { drawLegend([{ color: C.hot, label: 'conflict' }, { color: C.calm, label: 'calm pair' }], a); } });

    // ---------- 2. what conflicts are about ----------
    const topicRows = D.topics.names.map((name, t) => ({ name, t, n: D.topics.counts[t] })).sort((x, y) => y.n - x.n);
    const bigTopics = topicRows.filter((x) => x.n >= 40);
    const lower = (name) => (/^(Trump|Race and Trump)/.test(name) ? 'race and Trump' : name.charAt(0).toLowerCase() + name.slice(1));
    const listNames = (rows) => rows.map((x, k) => (k === rows.length - 1 && k > 0 ? 'and ' : '') + lower(x.name) + ' (' + x.n + ')').join(', ');
    const topicCanvasLegend = topicRows.filter((x) => x.n >= 6).map((x) => ({ color: TOPIC_COLORS[x.t], label: topicShort(x.name) })).concat([{ color: C.neutral, label: 'no clear theme' }]);
    S({ id: 'topics',
      html: '<h2>' + ['One', 'Two', 'Three', 'Four', 'Five'][bigTopics.length - 1] + ' themes cover most conflicts</h2>' +
        '<p>To find out what a conflict is about, we took the titles of all its hostile posts and looked for words that tend to appear together' + fn(5) + '. Each group of words is a theme.</p>' +
        '<p>The largest themes are ' + listNames(bigTopics) + '. Click a theme to see only its conflicts on the map. ' + readPost('topics') + '</p>' +
        '<div class="topics" role="group" aria-label="Themes">' + topicRows.map((x) => '<button type="button" class="topic" data-t="' + x.t + '" aria-pressed="false"><i style="background:' + TOPIC_COLORS[x.t] + '"></i><span>' + esc(x.name) + '</span><b>' + x.n + '</b></button>').join('') + '</div>' +
        so('Almost all of these themes are about who people are or what they believe. The parodies are different, because there a community makes fun of the hobby that it comes from.'),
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
    S({ id: 'words',
      html: '<h2>Conflicts use different words</h2>' +
        '<p>Calm pairs also send each other negative posts sometimes. We wanted to know if conflicts are just more of the same, so we compared the words in the negative posts of both groups. The bars show the words that are most typical of each one.</p>' +
        '<div class="words"><div><span class="head hot">typical of conflicts</span>' + wordRows(s.words.conflict.slice(0, 8), s.words.conflict_z, 'hot') + '</div><div><span class="head calm">typical of calm pairs</span>' + wordRows(s.words.calm.slice(0, 8), s.words.calm_z, 'calm') + '</div></div>' +
        so('In calm pairs the typical words come from normal posts, like questions or crossposts. In conflicts they are words for groups of people. So the negativity of a conflict is of a different kind, and it is about identity.'),
      camera: mapAll, base: { dots: 0.8, regions: 0.45 }, pairs: confCalm,
      overlay(a) { drawLegend([{ kind: 'line', color: C.hot, label: 'conflict' }, { kind: 'line', color: C.calm, label: 'calm pair' }], a); } });

    // ---------- 3. who starts conflicts ----------
    const exC = PAIRS.find((p) => p.conflict && NAME[p.a] === 'enoughlibertarianspam' && NAME[p.b] === 'worldnews');
    const exM = PAIRS.find((p) => !p.conflict && NAME[p.a] === 'enoughlibertarianspam' && NAME[p.b] === 'liberal');
    const tag = (p, color, a) => {
      const x = (SX[p.a] + SX[p.b]) / 2, y = (SY[p.a] + SY[p.b]) / 2;
      withAlpha(a, () => { ctx.font = '600 13px ' + FONT; ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; halo('similarity ' + dec(p.social), x, y + 16); });
    };
    if (exC && exM) S({ id: 'rq1a-0',
      html: '<h2>Are rivals neighbours?</h2>' +
        '<p>On this map two communities are close when they have many users in common. We measure this with a number that we call social similarity. If rivals were neighbours, the red arrows would be short.</p>' +
        '<p>In our example it is the opposite. ' + r(exC.a) + ' is in conflict with ' + r(exC.b) + ' and they have almost no users in common, with a similarity of ' + dec(exC.social) + '. With ' + r(exM.b) + ' it is calm, and their similarity is ' + dec(exM.social) + '.</p>',
      camera: () => fitCamera([exC.a, exC.b, exM.a, exM.b], { minSide: 0.2, pad: 1.4 }), base: { dots: 0.5 },
      pairs: (p) => (p === exC ? [C.hot, 1] : p === exM ? [C.calm, 1] : null),
      overlay(a) {
        arrows([[exC.a, exC.b]], C.hot, a, 2.4, { head: 8 }); arrows([[exM.a, exM.b]], C.calm, a, 2.4, { head: 8 });
        tag(exC, C.hot, a); tag(exM, C.calm, a);
        [exC.a, exC.b, exM.a, exM.b].forEach((i) => label(i, null, true));
      } });

    const model = (measure, k) => sim.models.filter((m) => m.measure === measure)[k];
    const m2 = model('social', 1), m2style = model('style', 1), m4 = model('social', 3);
    S({ id: 'rq1a-2',
      html: '<h2>Conflicts are between communities that are far apart</h2>' +
        '<p>Here every pair is placed by its social similarity, with conflicts in the top row and calm pairs in the bottom row. On average the similarity of a conflict is <span class="num hot">' + dec(sim.social.conflict) + '</span>. For calm pairs it is ' + dec(sim.social.calm) + '.</p>' +
        '<p>We see the same in how they write. The style similarity is ' + dec(sim.style.conflict) + ' for conflicts and ' + dec(sim.style.calm) + ' for calm pairs.</p>' +
        '<p>One thing could explain this gap by itself. The communities that start conflicts are much more active than the rest, and a very active community links to many others that are far from it. So we controlled for activity with a linear regression' + fn(6) + '. In this regression, the similarity of each pair depends on whether it is a conflict, on the number of links between the two communities and on the activity of each one. Its conflict coefficient is the gap between a conflict and a calm pair with the same links and the same activity. This gap is still there, at ' + m2.estimate.toFixed(2) + ', and its 95% interval goes from ' + m2.low.toFixed(2) + ' to ' + m2.high.toFixed(2) + '.</p>' +
        so('This means that the idea that rivals are similar does not hold on Reddit. In fact we find the opposite, and most conflicts happen between communities that have very few users in common.'),
      camera: mapAll, layout: SIM, base: { dots: 0.1 }, pairs: (p) => (p.conflict ? [C.hot, 0.88] : [C.calm, 0.22]) });

    const hasConf = new Set(PAIRS.filter((p) => p.conflict).map((p) => p.a)), hasCalm = new Set(PAIRS.filter((p) => !p.conflict).map((p) => p.a));
    const sameSender = (p) => hasConf.has(p.a) && hasCalm.has(p.a) && p.social !== null && p.social !== undefined;
    const W = sim.within_senders;
    const sentBy = {}; CONF.forEach((c) => (sentBy[c.a] = (sentBy[c.a] || 0) + 1));
    const topSender = +Object.keys(sentBy).sort((x, y) => sentBy[y] - sentBy[x])[0];
    const withinMeans = [[W.social.conflict, 0, 'same senders'], [W.social.calm, 1, 'same senders']];
    S({ id: 'rq1a-3',
      html: '<h2>Is it the pair, or the sender?</h2>' +
        '<p>The comparison of the previous step has a problem. Conflicts and calm pairs are not sent by the same communities. Most conflicts come from a few communities such as ' + r(topSender) + ', and these communities have few users in common with anybody. So their conflicts would look distant even if they picked their targets at random.</p>' +
        '<p>A fairer test is to look inside one sender. If a community really fights with the ones that are far from it, its targets in conflicts should be farther than its targets in calm pairs. ' + W.senders + ' senders have both kinds, so we can check. For them the two are almost the same. The similarity is ' + dec(W.social.conflict) + ' with the targets of their conflicts and ' + dec(W.social.calm) + ' with the targets of their calm pairs.</p>' +
        '<p>We can do the same for all senders at once. We add to the regression one constant per sender, so that it only compares pairs of the same sender, and the links from the target back to the sender' + fn(6) + '. The conflict coefficient then goes from ' + m2.estimate.toFixed(2) + ' to ' + m4.estimate.toFixed(2) + '.</p>' +
        so('In other words, a community is not much farther from its enemies than from the others that it links to. Conflicts look distant mainly because the communities that start them are far from everybody, and this is why we now look at the senders.'),
      camera: mapAll, layout: SIM, base: { dots: 0.1 }, means: () => withinMeans,
      pairs: (p) => (sameSender(p) ? [p.conflict ? C.hot : C.calm, p.conflict ? 0.92 : 0.55] : [C.neutral, 0.08]) });

    const parodyRow = sim.by_sender_type.find((x) => x.group === 'parody senders' && x.measure === 'social');
    const parodyTerm = sim.interaction.find((x) => x.measure === 'social' && /parody/.test(x.term));
    const parodyTest = s.tests.find((t) => /Parody senders are different \(social\)/.test(t.test));
    const isParody = (p) => N[p.a].type === 'parody';
    const parodyEx = PAIRS.filter((p) => p.conflict && isParody(p) && p.social !== null && p.social !== undefined).sort((x, y) => y.social - x.social)[0];
    S({ id: 'rq1a-parody',
      html: '<h2>Parodies are an exception</h2>' +
        '<p>Some communities are created by the members of another one to make fun of it, and we call them parodies. ' + r(parodyEx.a) + ' and ' + r(parodyEx.b) + ' are an example.</p>' +
        '<p>For parodies the result is reversed. Their conflicts, in amber, are with communities that share more users with them than their calm pairs do. The average similarity is ' + dec(parodyRow['raw mean similarity, conflicts']) + ' for their conflicts and ' + dec(parodyRow['raw mean similarity, calm pairs']) + ' for their calm pairs.</p>' +
        '<p>We are careful with this result, because there are few parodies. The difference from regular senders has a p-value of ' + parodyTerm.p.toFixed(2) + (parodyTest && !parodyTest.survives ? ', and it is no longer significant once we correct for the number of tests that we ran' : '') + '.</p>' +
        so('For parodies the similar rival may exist, but we only take it as a hint. A parody is also a special case, because it attacks the community that it comes from.'),
      camera: mapAll, layout: SIM, base: { dots: 0.1 },
      pairs: (p) => (isParody(p) ? [p.conflict ? C.flag : C.calm, p.conflict ? 0.95 : 0.6] : [C.neutral, 0.08]),
      means: () => [[parodyRow['raw mean similarity, conflicts'], 0, 'parody senders'], [parodyRow['raw mean similarity, calm pairs'], 1, 'parody senders']] });

    const byAgg = CONF.filter((c) => isAgg[c.a]).length;
    const aggDots = (a) => {
      ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = C.hot; ctx.strokeStyle = C.night; ctx.lineWidth = 1.1;
      for (const i of aggressive) { ctx.beginPath(); ctx.arc(SX[i], SY[i], nodeR(i) + 0.5, 0, 6.2832); ctx.fill(); ctx.stroke(); }
      ctx.restore();
    };
    S({ id: 'rq1b-0',
      html: '<h2>A small group starts most conflicts</h2>' +
        '<p>We can use the same rule for a whole community, with all the links that it sends to anyone. When a community is clearly above the normal share with everybody, we call it <span class="hot">aggressive</span>. There are <span class="num hot">' + sim.aggressive + '</span> of them, in red on the map.</p>' +
        '<p>They are only ' + pct(sim.aggressive / sim.senders) + ' of the communities, but they send ' + pct(byAgg / CONF.length) + ' of the conflicts. The red arrows are theirs, and the grey ones come from other senders.</p>' +
        so('This changes how we read a conflict. In most of them the sender is hostile to many communities, and this target is just one of them.'),
      camera: mapAll, base: { dots: 0.5, regions: 0.35 },
      pairs: (p) => (p.conflict ? (isAgg[p.a] ? [C.hot, 0.78] : [C.ink2, 0.82]) : false),
      overlay(a) { aggDots(a); drawLegend([{ color: C.hot, label: 'aggressive community' }, { kind: 'line', color: C.ink2, label: 'conflict from another sender' }], a); } });

    const perSender = {}; CONF.forEach((c) => (perSender[c.a] = (perSender[c.a] || 0) + 1));
    const senderList = Object.keys(perSender).map(Number).sort((x, y) => perSender[y] - perSender[x]);
    const TL = s.tail, PW = TL.power;
    S({ id: 'rq1b-tail',
      html: '<h2>A few senders have many conflicts</h2>' +
        '<p>Here each dot is a sender, placed by how many conflicts it starts. Both axes are logarithmic, and on these axes the dots fall almost on a straight line. This is the shape of a power law. We find the same shape in the size of cities or in the number of followers on social networks, where most are small and a few are huge.</p>' +
        '<p>Half of the senders start ' + (TL.median <= 1 ? 'only one conflict' : TL.median + ' conflicts or fewer') + '. At the other end, ' + r(senderList[0]) + ' starts ' + TL.max + ' on its own, and the top 10% of senders start <span class="num hot">' + pct(TL.top_share) + '</span> of all conflicts.</p>' +
        '<p>We fitted a power law to check it, and its exponent is ' + PW.alpha.toFixed(1) + ' (the grey line). It describes the data better than an exponential, where senders with many conflicts would almost never happen (p = ' + PW.p_exponential.toFixed(2) + '). However, the largest senders fall below the line, and with only ' + PW.senders + ' senders we cannot tell a power law apart from other shapes with a long tail, like a lognormal. So we say that the data is close to a power law, and we do not claim more.</p>' +
        so('With a tail like this the average, ' + TL.mean.toFixed(1) + ' conflicts per sender, depends on a few extreme senders, and the median is a better summary.'),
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
          ctext('red: aggressive communities', b.R, b.T, { align: 'right', color: C.hot, size: 12, weight: 600 });
          ctx.save(); ctx.strokeStyle = C.neutral; ctx.lineWidth = 2; ctx.setLineDash([6, 4]); ctx.beginPath();
          PW.ccdf.forEach((q, k) => { if (k + 1 > 30 || q < 1 / senderList.length) return; const x = b.X(k + 1), y = b.Y(q); if (k) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
          ctx.stroke(); ctx.restore();
          ctext('power law, exponent ' + PW.alpha.toFixed(1), b.X(6), b.Y(PW.ccdf[5]) - 14, { color: C.muted, size: 11.5, weight: 600 });
        } }) });

    const R2 = s.sender_r2;
    S({ id: 'sender-r2',
      html: '<h2>The sender tells us more than the target</h2>' +
        '<p>If hostility depends on the sender, we should be able to guess how hostile a pair is just by knowing who sends. We tried it on the ' + fmt(R2.pairs) + ' pairs with at least 10 links. We predicted the share of hostile links of each pair knowing only the sender, only the target, or both, and we always tested on pairs that the model had not seen' + fn(7) + '.</p>' +
        '<div class="bars"><span class="head">How much of the difference between pairs each one explains (R²)</span>' +
        bar('sender only', R2.sender, 1, 'hot', pct(R2.sender)) + bar('target only', R2.target, 1, '', pct(R2.target)) + bar('both', R2['sender and target'], 1, '', pct(R2['sender and target'])) + '</div>' +
        so('The sender alone explains ' + (R2.sender / Math.max(R2.target, 0.001)).toFixed(1) + ' times more than the target, and adding the target to the sender changes almost nothing. So how hostile a pair is depends mostly on the community that sends the links.'),
      camera: mapAll, base: { dots: 0.5, regions: 0.35 },
      pairs: (p) => (p.conflict ? (isAgg[p.a] ? [C.hot, 0.5] : [C.ink2, 0.5]) : false),
      overlay(a) { aggDots(a); } });

    const g = sim.groups, AP = sim.all_pairs;
    const drawRandom = () => {
      const pool = range(NN).filter((i) => !isAgg[i]);
      randomGroup = range(aggressive.length).map(() => pool[Math.floor(Math.random() * pool.length)]);
    };
    S({ id: 'rq1b-1',
      html: '<h2>Aggressive communities look like each other</h2>' +
        '<p>Do aggressive communities have something else in common? We take all the pairs that we can make with the ' + sim.aggressive + ' aggressive communities and we measure how similar they are. Then we compare them with random groups of communities that are equally active, which are the rings on the map' + fn(6) + '.</p>' +
        '<p>Aggressive communities share more users. Their social similarity is <span class="num hot">' + dec(AP.social.observed) + '</span>, and for the random groups it is ' + dec(AP.social.random) + '. They also write more alike, with a style similarity of ' + dec(AP.style.observed) + ' compared to ' + dec(AP.style.random) + '.</p>' +
        '<p>We drew 1,000 random groups and none of them reached these values. This means that a similarity like this would be very unlikely if being aggressive had nothing to do with it, with a probability below 1 in 1,000. So it is not something that any group of active communities has.</p>' +
        so('This tells us that the hostility on Reddit comes from a group of communities that are related to each other.') +
        '<div class="step-actions"><button type="button" class="step-btn" data-redraw-random="1">↻ Draw another random group</button></div>',
      camera: mapAll, base: { dots: 0.4, regions: 0.35 }, pairs: () => false,
      enter() { drawRandom(); },
      overlay(a) {
        dots(aggressive, C.hot, a);
        ctx.globalAlpha = a * 0.85; ctx.strokeStyle = C.ink; ctx.lineWidth = 1.4; ctx.beginPath();
        for (const i of randomGroup) { const rr = nodeR(i) + 2.5; ctx.moveTo(SX[i] + rr, SY[i]); ctx.arc(SX[i], SY[i], rr, 0, 6.2832); }
        ctx.stroke();
        drawLegend([{ color: C.hot, label: 'aggressive community' }, { kind: 'ring', color: C.ink, label: 'random group, same activity' }], a);
      } });

    // ---------- 4. the targets ----------
    const CT = s.centrality.table, prSize = (i) => 1.6 + 6.8 * Math.sqrt(Math.max(0, N[i].pr));
    const targetSet = new Set(CONF.map((c) => c.b)), senderSet = new Set(senderList);
    S({ id: 'rq1b-up',
      html: '<h2>The targets are the big hubs</h2>' +
        '<p>Now we look at who receives the conflicts. The size of each dot shows its PageRank' + fn(7) + ', which is high when a community gets links from many important communities. Senders are in red and targets in dark.</p>' +
        '<p>The typical sender is at the ' + ordinal(Math.round(100 * CT.conflicts['PageRank percentile, sender'])) + ' percentile of PageRank, and the typical target at the ' + ordinal(Math.round(100 * CT.conflicts['PageRank percentile, target'])) + '. In <span class="num hot">' + pct(CT.conflicts['target more central than sender']) + '</span> of conflicts the target is more central than the sender. For calm pairs this happens in ' + pct(CT['calm pairs']['target more central than sender']) + '.</p>' +
        so('Conflicts therefore go from the edge of Reddit towards its centre. Our sender ' + r(elsIdx) + ' is at the ' + prPct(elsIdx) + ' percentile. Its targets ' + r(libIdx) + ' and ' + r(IDX.worldnews) + ' are at the ' + prPct(libIdx) + ' and the ' + prPct(IDX.worldnews) + '.'),
      camera: mapAll, base: { dots: 0 }, pairs: (p) => (p.conflict ? [C.hot, 0.20] : false),
      overlay(a) {
        dots(range(NN).filter((i) => !targetSet.has(i) && !senderSet.has(i)), C.neutral, a * 0.25, 0.6);
        ctx.save(); ctx.strokeStyle = C.night; ctx.lineWidth = 1.25;
        ctx.fillStyle = '#1e293b'; ctx.globalAlpha = a * 0.78;
        targetSet.forEach((i) => { if (senderSet.has(i)) return; const rr = prSize(i); ctx.beginPath(); ctx.arc(SX[i], SY[i], rr, 0, 6.2832); ctx.fill(); ctx.stroke(); });
        ctx.fillStyle = C.hot; ctx.globalAlpha = a * 0.95;
        senderList.forEach((i) => { const rr = prSize(i) + 1; ctx.beginPath(); ctx.arc(SX[i], SY[i], rr, 0, 6.2832); ctx.fill(); ctx.stroke(); });
        ctx.restore();
        ['askreddit', 'news', 'worldnews', 'politics', 'enoughlibertarianspam', 'libertarian'].forEach((n) => IDX[n] !== undefined && label(IDX[n], null, n === 'enoughlibertarianspam' || n === 'libertarian'));
        drawLegend([{ color: C.hot, label: 'conflict sender' }, { color: C.ink, label: 'target' }, { color: C.muted, label: 'area = PageRank' }], a);
      } });

    const threeWay = D.triangles.filter((t) => t[3] === 3), dirs = new Set(CONF.map((c) => c.a * 1e5 + c.b));
    const inTriangle = new Set(); D.triangles.forEach((t) => { for (const x of t.slice(0, 3)) for (const y of t.slice(0, 3)) if (dirs.has(x * 1e5 + y)) inTriangle.add(x * 1e5 + y); });
    const exTri = [elsIdx, IDX.the_donald, IDX.worldnews];
    const hasExTri = D.triangles.some((t) => exTri.every((x) => t.slice(0, 3).includes(x)));
    const triNames = (t) => t.slice(0, 3).map((i) => r(i)).join(', ');
    S({ id: 'enemies',
      html: '<h2>Different senders pick the same targets</h2>' +
        '<p>If senders go for the hubs, some of them should end up attacking the same one. To see this we look for triangles, which are three communities where every pair is in conflict. We find <span class="num hot">' + s.conflict_triangles + '</span>, filled in red.</p>' +
        '<p>In ' + (s.conflict_triangles - threeWay.length) + ' of them, two communities attack the same third one, and one of the two also attacks the other.' + (hasExTri ? ' An example is ' + r(elsIdx) + ' and ' + r(IDX.the_donald) + ', which both attack ' + r(IDX.worldnews) + '.' : '') + ' Only ' + threeWay.length + ' triangles are fights where all three attack, in amber.</p>' +
        so('A triangle is therefore usually two rivals with a target in common, and that target is often a hub.'),
      camera: mapAll, base: { dots: 0.5 },
      pairs: (p) => (p.conflict ? (inTriangle.has(p.a * 1e5 + p.b) ? [C.hot, 0.9] : null) : false),
      overlay(a) {
        fillTriangles(D.triangles.filter((t) => t[3] < 3).map((t) => t.slice(0, 3)), C.hot, 0.09 * a, 0.42 * a, 0.85);
        fillTriangles(threeWay.map((t) => t.slice(0, 3)), C.flag, 0.55 * a, 0.95 * a, 2.0, '#a16207');
        if (hasExTri) { fillTriangles([exTri], C.hot, 0.22 * a, 0.95 * a, 2.0, C.ink); exTri.forEach((i) => label(i, null, true)); }
        drawLegend([{ color: C.hot, label: 'two attackers, one target' }, { color: C.flag, label: 'all three attack' }], a);
      } });

    const SN = s.social;
    const holds = (name) => { const row = s.tests.find((x) => x.test.indexOf(name) === 0); return !!(row && row.survives); };
    const strictClear = holds('Shared targets (conflicts only') && holds('Shared targets (same number');
    S({ id: 'enemies-null',
      html: '<h2>' + (strictClear ? 'More shared targets than by chance' : 'More than by chance? Only a hint') + '</h2>' +
        '<p>' + s.conflict_triangles + ' triangles sounds like a lot, but we have to compare it with what happens by chance. The grey bars are 500 random networks where every community keeps its number of conflicts. They have ' + s.configuration_mean.toFixed(0) + ' triangles on average, and only ' + Math.max(0, Math.round(s.configuration_p * 501 - 1)) + ' of the 500 have as many as the real network' + fn(8) + '.</p>' +
        '<p>However, this comparison is too easy, because it lets a conflict appear between communities that never link to each other. So we ran a stricter one, where conflicts can only move between pairs that already link. It expects ' + SN.linked_mean.toFixed(0) + ' triangles, and the p-value goes up to ' + SN.linked_p.toFixed(2) + '.</p>' +
        so(strictClear
          ? 'So communities share targets more often than by chance, also when we take into account who links to whom.'
          : 'For this reason we cannot say that communities share targets more than by chance. The first comparison also stops being significant when we correct for multiple tests, so we keep this result as a tendency.'),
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
          const xs = b.X(SN.linked_mean);
          cline(xs, b.B - hmax * 0.9, xs, b.B, C.ink, 2, [4, 3]);
          ctext('stricter test: ' + SN.linked_mean.toFixed(0), xs, b.B - hmax * 0.9 - 10, { align: 'center', color: C.ink, size: 11.5, weight: 600 });
          const step = b.hi - b.lo <= 60 ? 10 : 20;
          for (let v = Math.ceil(b.lo / step) * step; v <= b.hi; v += step) ctext(String(v), b.X(v), b.B + 14, { align: 'center', color: C.muted, size: 11.5 });
          ctext('triangles of conflicts', (b.L + b.R) / 2, b.B + 32, { align: 'center', color: C.muted, size: 11.5 });
          ctext('random networks: ' + s.configuration_mean.toFixed(0) + ' on average', b.L + 6, b.T + 8, { align: 'left', color: C.muted, size: 12, weight: 600 });
          ctext('real network: ' + s.conflict_triangles, b.R - 4, b.T + 8, { align: 'right', color: C.hot, size: 12.5, weight: 700 });
        } }) });

    S({ id: 'pair',
      html: '<h2>Does the target answer?</h2>' +
        '<p>We go back to our pair. In three years ' + r(elsIdx) + ' sent ' + cEls.n + ' links to ' + r(libIdx) + ', and ' + cEls.k + ' of them were hostile. ' + readPost('pair') + '</p>' +
        '<p>' + r(libIdx) + ' only linked back ' + cEls.back_n + ' times, and ' + (cEls.back_k === 1 ? 'one of those links was' : cEls.back_k + ' of those links were') + ' hostile. For comparison, ' + pct(N[libIdx].base, 1) + ' of all the links that ' + r(libIdx) + ' sends are hostile.</p>' +
        so('In this pair almost all the hostility goes in one direction. Next we check if this is normal.'),
      stagePost: () => ({ html: clipCard({ a: 'enoughlibertarianspam', b: 'libertarian', head: 'A post from this conflict', closeable: true, flair: 'Hostile', metric: cEls.k + '/' + cEls.n, metricLbl: 'hostile', title: titleOf('enoughlibertarianspam', 'libertarian', 0), meta: 'the target linked back ' + cEls.back_n + ' times' }) }),
      camera: () => fitCamera([elsIdx, libIdx], { minSide: 0.12, pad: 1.6 }), base: { dots: 0.5 }, pairs: () => null,
      overlay(a) {
        arrows([[elsIdx, libIdx]], C.hot, 0.95 * a, 2.8, { head: 9 });
        arrows([[libIdx, elsIdx]], C.hot2, 0.85 * a, 1.3, { head: 6, dash: [4, 3] });
        label(elsIdx, cEls.k + ' of ' + cEls.n + ' hostile →', true);
        label(libIdx, '← ' + cEls.back_k + ' of ' + cEls.back_n + ' back', true);
      } });

    const answered = PAIRS.filter((p) => p.conflict && p.back_n > 0);
    const calmBack = PAIRS.filter((p) => !p.conflict && p.back_n > 0).length;
    S({ id: 'answers',
      html: '<h2>Most targets do not answer</h2>' +
        '<p>In most conflicts the target never links back. It happens in only ' + ans.conflict.linked_back + ' of the ' + fmt(s.conflicts) + ' conflicts, which is ' + pct(ans.conflict.linked_back / s.conflicts) + '. In calm pairs the other side links back in ' + pct(calmBack / s.calm) + ' of the cases. The arrows on the map are these answers, in red when at least one of them is hostile.</p>' +
        '<p>The targets that do answer are more hostile than usual. We know how hostile each target is with everybody, so we know what to expect from it. The bars compare this with what we see.</p>' +
        '<div class="bars"><span class="head">Targets that sent at least one hostile link back</span>' + bar('conflicts', ans.conflict.negative, 0.6, 'hot', pct(ans.conflict.negative)) + bar('expected', ans.conflict.expected, 0.6, '', pct(ans.conflict.expected)) +
        bar('calm pairs', ans.calm.negative, 0.6, 'calm', pct(ans.calm.negative)) + bar('expected', ans.calm.expected, 0.6, '', pct(ans.calm.expected)) + '</div>' +
        '<p>When we take the usual hostility of each target into account, a hostile answer is <span class="num hot">' + ans.odds_ratio.toFixed(1) + '</span> times more likely in a conflict than in a calm pair' + fn(9) + '.</p>' +
        so('The targets that answer do react to the attack. However, they are a minority, and most conflicts go only one way.'),
      camera: mapAll, base: { dots: 0.5 }, pairs: (p) => (p.conflict ? null : false),
      overlay(a) {
        arrows(answered.filter((p) => !p.back_k).map((p) => [p.b, p.a]), C.calm, 0.45 * a, 1.0, { head: 4 });
        arrows(answered.filter((p) => p.back_k).map((p) => [p.b, p.a]), C.hot2, 0.96 * a, 1.65, { head: 5.5 });
        drawLegend([{ kind: 'line', color: C.hot2, label: 'answer with a hostile link' }, { kind: 'line', color: C.calm, label: 'answer without' }], a);
      } });

    S({ id: 'speed',
      html: '<h2>The answers take months</h2>' +
        '<p>How fast do targets answer? Each dot is a conflict where the target sent a hostile link after being attacked, placed by how many days it took. Only ' + pct(ans.within_month) + ' of the answers come in the first month, in teal. Half of them take more than <span class="num">' + Math.round(ans.lag_median) + '</span> days.</p>' +
        '<p>We also checked if conflicts get worse with time, and they do not. In the first half of a conflict ' + pct(ans.first_half, 1) + ' of the links are hostile, and in the second half ' + pct(ans.second_half, 1) + '.</p>' +
        so('An answer that arrives ' + Math.round(ans.lag_median / 30) + ' months later does not look like an angry reply. It looks more like the target slowly changing its opinion of the attacker. The small drop in hostility is partly expected, because we picked these pairs for having many hostile links.'),
      camera: mapAll, layout: LAG, base: { dots: 0.1 },
      pairs: (p) => (lagSlot && lagSlot[p.i] ? [p.lag <= 30 ? C.teal : C.hot2, 0.95] : false),
      enter() { LAG.box(); },
      overlay(a) { drawLegend([{ color: C.teal, label: 'within 30 days' }, { color: C.hot2, label: 'later' }, { kind: 'line', color: C.ink, dash: [4, 3], label: 'median' }], a); } });

    const last = lastScene(), P = ans.persistence;
    const stay = P.conflict_conflict, wasConf = P.conflict_conflict + P.conflict_calm, wasCalm = P.calm_calm + P.calm_conflict;
    const lastText = [
'<h2>Do conflicts last?</h2><p>To see if conflicts last, we split the data in two. This is the same plot as before, but only with the links from 2014 and 2015. We show the pairs that we could classify both before and after 1 January 2016. Conflicts are red and calm pairs are blue.</p>',
      '<h2>' + pct(stay / wasConf) + ' of conflicts are still there two years later</h2>' +
        '<p>Now each pair moves to where it is in 2016 and 2017. Of the ' + wasConf + ' pairs that were conflicts, <span class="num hot">' + stay + '</span> are still conflicts. Of the ' + wasCalm + ' calm pairs, only ' + P.calm_conflict + ' became a conflict.</p>' +
        so('This shows that a conflict is very stable. When a community is hostile to another one it stays like that for years, and it does not matter if the target answers.') +
        '<div class="step-actions"><button type="button" class="step-btn" data-replay="last-1">↻ Replay</button></div>'];
    lastText.forEach((html, beat) => S({ id: 'last-' + beat, html, scene: last, beat,
      overlay: (a) => last.draw(last.t, a), camera: mapAll, layout: PLANE, curve: () => 0, base: { dots: 0.1 }, pairs: () => false }));

    // ---------- 5. the pattern ----------
    S({ id: 'theory',
      html: '<h2>Friends, enemies and triangles</h2>' +
        '<p>Until now we looked at one pair at a time. However, communities also have friends, and that could matter. From here on we call a calm pair friends, in blue, and a conflict enemies, in red. Then we look at groups of three communities.</p>' +
        '<div class="icons">' + [[0, 'all friends'], [1, 'a friend of a friend is an enemy'], [2, 'the enemy of my enemy is a friend'], [3, 'three enemies']].map(([k, t]) => '<span>' + iconSvg(k) + t + '</span>').join('') + '</div>' +
        '<p>There is an old idea in sociology called balance theory. It says that the second triangle is uncomfortable, because two friends disagree about a third one. If the idea is right, we should find few triangles like that.</p>',
      camera: mapAll, base: { dots: 0.5 }, pairs: confCalm,
      overlay(a) { drawLegend([{ kind: 'line', color: C.hot, label: 'enemies (conflict)' }, { kind: 'line', color: C.calm, label: 'friends (calm pair)' }], a); } });

    const ratio = (k) => (B.observed[k] / B.strict[k]);
    const zs = (k) => 'z = ' + (B.z_strict[k] > 0 ? '+' : '−') + Math.abs(B.z_strict[k]).toFixed(1);
    S({ id: 'balance',
      html: '<h2>Friends of friends rarely fight</h2>' +
        '<p>Every triangle moves to its type. The dark lines show how many we would expect by chance, in random networks where each community attacks and is attacked as much as in reality.</p>' +
        '<p>We find <span class="num">' + B.observed[1] + '</span> triangles where a friend of a friend is an enemy. By chance we would expect ' + Math.round(B.strict[1]) + ', so we see only ' + pct(ratio(1)) + ' of them.</p>' +
        '<p>The saying that the enemy of my enemy is my friend is also a bit more common than expected, with ' + B.observed[2] + ' triangles compared to ' + Math.round(B.strict[2]) + '. Triangles of three enemies are about as common as by chance.</p>' +
        so('Communities seem to avoid fighting with the friends of their friends. We got the same result with every random network' + fn(8) + ' and every definition of conflict that we tried' + fn(10) + '. Conflicts happen between groups of friends, and rarely inside one.'),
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
          const shortNames = ['All friends', 'A friend of a friend is an enemy', 'The enemy of my enemy is a friend', 'Three enemies'];
          ctext('All friends (not drawn): ' + fmt(B.observed[0]) + ' observed, ' + fmt(B.strict[0]) + ' expected', b.L, b.T + 14, { size: narrow ? 10.5 : 12, color: C.muted, weight: 500 });
          cline(b.L, b.T + 28, b.R, b.T + 28, C.grid);
          [1, 2, 3].forEach((k, rowIdx) => {
            const yHead = b.T + b.topOff + rowIdx * b.bandH + 12;
            const yBar = b.T + b.topOff + rowIdx * b.bandH + 28;
            const barH = b.rows * b.cell;
            triangleIcon(b.L + 10, yHead, 7.5, k);
            ctext(shortNames[k], b.L + 26, yHead, { size: narrow ? 11.5 : 12.5, color: k === 1 ? C.flag : C.ink, weight: 600 });
            ctext(fmt(B.observed[k]) + ' observed, ' + fmt(B.strict[k]) + ' expected', b.R, yHead, { align: 'right', size: narrow ? 10.5 : 11.5, color: k === 1 ? C.flag : C.ink2, weight: 600 });
            const xe = b.L + (B.strict[k] / b.rows) * b.cell;
            cline(xe, yBar - 4, xe, yBar + barH + 4, C.ink, 2);
            if (rowIdx === 0) ctext('expected', Math.min(xe + 6, b.R - 60), yBar + barH + 12, { size: 10.5, color: C.ink, weight: 500 });
          });
        } }) });

    const fpairs = D.forecast.a.map((a, j) => ({ a, b: D.forecast.b[j], y: D.forecast.y[j], p: D.forecast.p[j], n: D.forecast.new[j] }));
    const topNew = fpairs.filter((p) => p.n).sort((x, y) => y.p - x.p).slice(0, F.top_new);
    const groups = [['Sender and target', 'Sender and target'], ['Pair history', 'Past links of the pair'], ['Triads', 'Triangles around the pair'], ['Closeness', 'Similarity'], ['Everything', 'Everything']];
    const dotRow = (name, val, cls) => '<span>' + name + '</span><span class="dot-track"><i class="' + (cls || '') + '" style="left:' + (200 * (val - 0.5)).toFixed(1) + '%"></i></span><b>' + val.toFixed(2) + '</b>';
    S({ id: 'forecast-0',
      html: '<h2>Can we predict new conflicts?</h2>' +
        '<p>Everything so far says that conflicts are regular. The senders are hostile in general, the targets are central, and conflicts last. If this is true, we should be able to see a new conflict coming.</p>' +
        '<p>We tested it by stopping the clock at the start of 2016. With the links before that date, we predicted which of the ' + fmt(F.pairs) + ' pairs of 2016 and 2017 would be conflicts. We made sure that the model is never tested on a sender that it saw during training' + fn(11) + '.</p>' +
        '<div class="dots-plot"><span class="head">How well each type of information predicts (AUC, where 0.50 is chance)</span>' +
        '<span class="dot-axis-spacer"></span><span class="dot-axis"><span>0.50</span><span>0.75</span><span>1.00</span></span><span class="dot-axis-spacer"></span>' +
        groups.map(([key, name]) => dotRow(name, F.auc[key], key === 'Everything' ? 'hot' : '')).join('') + '</div>' +
        '<p class="hint">The amber arrows are the ' + F.top_new + ' pairs with no conflict before 2016 that the model is most sure about.</p>',
      camera: mapAll, base: { dots: 0.5 }, pairs: () => false,
      overlay(a) {
        lines(fpairs.map((p) => [p.a, p.b]), C.neutral, 0.05 * a, 0.5);
        arrows(topNew.map((p) => [p.a, p.b]), C.flag, 0.98 * a, 2.3, { head: 7.5 });
        drawLegend([{ kind: 'line', color: C.flag, label: 'predicted new conflicts' }, { kind: 'line', color: C.neutral, label: 'other pairs' }], a);
      } });
    S({ id: 'forecast-1',
      html: '<h2>Knowing the sender is almost enough</h2>' +
        '<p>Then we looked at what really happened in 2016 and 2017. Of the ' + F.top_new + ' new pairs that the model was most sure about, <span class="num hot">' + Math.round(F.top_new_hits * F.top_new) + '</span> became conflicts, in red. Among all new pairs only ' + pct(F.new_base) + ' do.</p>' +
        '<p>Over all pairs the model has an AUC of ' + F.auc.Everything.toFixed(2) + '. Conflicts are rare, so we also looked at the average precision. It is ' + dec(F.average_precision) + ', and a random guess would get ' + dec(F.base_rate) + '.</p>' +
        '<p>Most of this comes from knowing the sender and the target, which alone give an AUC of ' + F.auc['Sender and target'].toFixed(2) + '. What counts the most is how hostile the sender already was with everybody else.</p>' +
        so('This means that we can see a conflict coming two years ahead, mostly by knowing who the sender is. A prediction does not tell us the cause, but it confirms that the regularity is in the sender.'),
      camera: mapAll, base: { dots: 0.5 }, pairs: () => false,
      overlay(a) {
        lines(fpairs.map((p) => [p.a, p.b]), C.neutral, 0.05 * a, 0.5);
        arrows(topNew.filter((p) => !p.y).map((p) => [p.a, p.b]), C.neutral, 0.9 * a, 1.8, { head: 6.5 });
        arrows(topNew.filter((p) => p.y).map((p) => [p.a, p.b]), C.hot, a, 2.3, { head: 7.5 });
        drawLegend([{ kind: 'line', color: C.hot, label: 'became a conflict' }, { kind: 'line', color: C.neutral, label: 'did not' }], a);
      } });

    const elsBefore = D.persistence.a.findIndex((a, j) => a === elsIdx && D.persistence.b[j] === libIdx);
    const facts = [
      ['The sender is hostile in general', N[elsIdx].aggressive ? r(elsIdx) + ' is one of the ' + sim.aggressive + ' aggressive communities, and it starts ' + N[elsIdx].out + ' conflicts.' : r(elsIdx) + ' starts ' + N[elsIdx].out + ' conflicts.'],
      ['The target is central', r(libIdx) + ' is at the ' + prPct(libIdx) + ' percentile of PageRank, and its attacker at the ' + prPct(elsIdx) + '.'],
      cEls.social < sim.social.calm - 0.1
        ? ['The two share few users', 'Their social similarity is ' + dec(cEls.social) + ', compared to ' + dec(sim.social.calm) + ' for the average calm pair.']
        : ['One result does not fit', 'Their social similarity is ' + dec(cEls.social) + ', which is higher than in most conflicts (' + dec(sim.social.conflict) + ' on average). Conflicts are distant on average, and this pair is one of the exceptions. The other targets of ' + r(elsIdx) + ', such as ' + r(IDX.worldnews) + ', are far from it.'],
      ['The target rarely answers', cEls.back_n + ' links back, compared to ' + cEls.n + ' links received.'],
      ['It lasts', elsBefore >= 0 ? D.persistence.k0[elsBefore] + ' hostile links of ' + D.persistence.n0[elsBefore] + ' before 2016, and ' + D.persistence.k1[elsBefore] + ' of ' + D.persistence.n1[elsBefore] + ' after.' : 'It is a conflict in both periods.'],
    ];
    S({ id: 'anatomy',
      html: '<h2>Back to our pair</h2>' +
        '<p>We finish with the pair that we started with, ' + r(elsIdx) + ' and ' + r(libIdx) + '. Most of what we found can be seen in it.</p>' +
        '<dl class="facts">' + facts.map(([t, d]) => '<dt>' + t + '</dt><dd>' + d + '</dd>').join('') + '</dl>',
      camera: () => fitCamera([elsIdx, libIdx].concat(outOf[elsIdx].map((c) => c.b)), { minSide: 0.2, pad: 1.25 }), base: { dots: 0.5 },
      pairs: (p) => (p.conflict && p.a === elsIdx ? [C.hot, 0.55] : null),
      overlay(a) {
        arrows([[elsIdx, libIdx]], C.hot, 0.95 * a, 2.8, { head: 9 });
        arrows([[libIdx, elsIdx]], C.hot2, 0.85 * a, 1.3, { head: 6, dash: [4, 3] });
        label(elsIdx, null, true); label(libIdx, null, true);
      } });

    S({ id: 'explore', cls: 'explore', explore: true,
      get mode() { return exploreView; },
      get base() { return exploreView === 'map' ? { regions: 0.6 } : { dots: 0.6, axes: 1 }; },
      html: '',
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
    topics: ['topics', 'words'],
    attackers: ['rq1a-0', 'rq1a-2', 'rq1a-3', 'rq1a-parody', 'rq1b-0', 'rq1b-tail', 'sender-r2', 'rq1b-1'],
    targets: ['rq1b-up', 'enemies', 'enemies-null', 'pair', 'answers', 'speed', 'last-0', 'last-1'],
    pattern: ['theory', 'balance', 'forecast-0', 'forecast-1', 'anatomy'],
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
        s.scene.t = s.beat - (s.beat === 0 ? 0.25 : 0);
      } else if (s.scene.t < s.beat) s.scene.t = s.beat;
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
        const stepSize = dt / (sc === ruleSceneRef && cur.beat === 0 ? 2800 : 950);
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
    tip.innerHTML = '<b>r/' + esc(n.id) + '</b><span>' + pct(n.neg, 1) + ' of its ' + fmt(n.sent) + ' links hostile · ' + fmt(n.received) + ' received' + (n.out + n.in ? '<br>conflicts: starts ' + n.out + ', receives ' + n.in : '<br>in no conflict') + (canRead ? '<br><i>Click to read a real post</i>' : '') + '</span>';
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
      '<div class="meta">' + (n.type !== 'regular' ? (n.type === 'opposition' ? 'against ' + esc(n.about || 'another community') : esc(n.type) + (n.about ? ' of ' + esc(n.about) : '')) + ' · ' : '') + pct(n.neg) + ' of its ' + fmt(n.sent) + ' links hostile · ' + fmt(n.received) + ' links received</div>' +
      (rows.length ? '<ul>' + rows.map((x) => '<li><button type="button" data-n="' + x.o + '"><span class="arrow">' + x.arrow + '</span><span class="name">r/' + esc(NAME[x.o]) + '</span><span class="n">' + x.c.k + ' of ' + x.c.n + ' hostile</span></button></li>').join('') + '</ul>' : '<div class="meta">In no conflict.</div>') +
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
    if (target) target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  }
  function closeNotes() { notesBackdrop.hidden = true; notesDrawer.hidden = true; }
  function buildNotes() {
    const list = $('#notes-list');
    list.innerHTML = '';
    document.querySelectorAll('#methods dt').forEach((dt) => {
      const entry = document.createElement('div');
      entry.className = 'note-entry';
      if (dt.dataset.n) entry.id = 'note-' + dt.dataset.n;
      entry.innerHTML = '<div class="note-entry-head">' + (dt.dataset.n ? '<span>[' + dt.dataset.n + ']</span>' : '') + dt.innerHTML + '</div>' +
        '<div class="note-body">' + dt.nextElementSibling.innerHTML + '</div>';
      entry.querySelectorAll('.note-body [id]').forEach((el) => el.removeAttribute('id'));
      list.appendChild(entry);
    });
  }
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
    const days = Math.round((new Date(q2.date) - new Date(q1.date)) / 864e5);
    return archiveBox('One real exchange', '2016', [
      { a: 'the_donald', b: 'hillaryclinton', metric: MONTHS[+q1.date.split('-')[1] - 1], lbl: q1.date.split('-')[0], flair: 'Attack', title: q1.title, meta: day(q1.date) },
      { a: 'hillaryclinton', b: 'the_donald', metric: '+' + days + 'd', lbl: 'later', flair: 'Answer', tone: 'flag', title: q2.title, meta: day(q2.date) + ' · ' + days + ' days later' },
    ]);
  }
  function renderSummary() {
    const s = D.stats, sim = s.similarity, ans = s.answers, P = ans.persistence, F = s.forecast, CT = s.centrality.table, R2 = s.sender_r2;
    const byAgg = CONF.filter((c) => D.nodes[c.a].aggressive).length;
    const items = [
      'We call a pair a conflict only when we are sure that its share of hostile links is well above normal. This gives ' + fmt(s.conflicts) + ' conflicts. They are lasting relations, because ' + pct(P.conflict_conflict / (P.conflict_conflict + P.conflict_calm)) + ' of the ones that we can follow are still conflicts two years later.',
      'Conflicts are about identity. Their posts talk about politics, race and gender, while the negative posts between calm communities are normal everyday posts.',
      'Conflicts start in a small group of communities. The ' + sim.aggressive + ' aggressive communities send ' + pct(byAgg / CONF.length) + ' of them. Knowing the sender explains ' + pct(R2.sender) + ' of how hostile a pair is, and knowing the target only ' + pct(R2.target) + '. These communities also share users and write alike.',
      'The targets are central communities and they rarely answer. In ' + pct(CT.conflicts['target more central than sender']) + ' of conflicts the target is more central than the sender. Only ' + pct(ans.conflict.linked_back / s.conflicts) + ' of targets link back, and half of their hostile answers take more than ' + Math.round(ans.lag_median) + ' days.',
      'Conflicts follow the structure of the network. Communities rarely attack the friends of their friends, and a model that mostly knows the sender predicts new conflicts two years ahead with an AUC of ' + F.auc.Everything.toFixed(2) + '.',
    ];
    return '<ol class="summary">' + items.map((d) => '<li>' + d + '</li>').join('') + '</ol>' +
      '<p class="prose">Overall, most hostility between subreddits comes from a set of related communities. They attack large subreddits that are different from them, and since these subreddits rarely answer, the conflicts stay in place for years.</p>';
  }
  function renderMethodTables() {
    const s = D.stats, O = s.other, fa = O.friends.a;
    const p3 = (p) => (p < 0.001 ? '< 0.001' : p.toFixed(3));
    $('#tests-table').innerHTML = '<table class="mt"><thead><tr><th>Test</th><th class="num">p</th><th class="num">p after Holm</th><th></th></tr></thead><tbody>' +
      s.tests.map((t) => '<tr' + (t.survives ? '' : ' class="weak"') + '><td>' + esc(t.test) + '</td><td class="num">' + p3(t.p) + '</td><td class="num">' + p3(t.holm) + '</td><td>' + (t.survives ? 'holds' : 'does not hold') + '</td></tr>').join('') + '</tbody></table>';
    const names = { 'Ours (1.75x, 90%)': 'Ours (1.75 times, 90% band)', 'Looser (1.5x, 80%)': 'Looser (1.5 times, 80% band)', 'A singles B out': 'Stricter (the sender is more hostile to this target than to its others)' };
    $('#defs-table').innerHTML = '<table class="mt"><thead><tr><th>Definition</th><th class="num">Conflicts</th><th class="num">Odds of a hostile answer</th><th class="num">Friend of a friend is an enemy (z)</th></tr></thead><tbody>' +
      Object.keys(s.definitions).map((k) => { const d = s.definitions[k]; return '<tr><td>' + esc(names[k] || k) + '</td><td class="num">' + fmt(d.conflicts) + '</td><td class="num">' + d['odds of a hostile answer'].toFixed(2) + '</td><td class="num">' + d['friend of a friend is an enemy (z)'].toFixed(1) + '</td></tr>'; }).join('') + '</tbody></table>';
    const T = D.topics.found_with;
    $('#weak-results').innerHTML =
      '<p>We asked if the friends of the sender join a conflict. When A starts a conflict with B, the friends of A could join in. We matched each friend with a similar community that was not a friend (propensity score) and compared their links to B in the 180 days before and after the first attack (difference-in-differences). The friends send B ' + fa.hostile.toFixed(2) + ' more hostile links each (95% CI ' + fa.hostile_lo.toFixed(3) + ' to ' + fa.hostile_hi.toFixed(3) + '). The effect is small and it does not survive the correction for multiple tests.</p>' +
      '<p>We also asked if close targets answer less. In Milestone 2 close communities seemed to answer with less hostility. On the answered conflicts the effect goes in the same direction, but a permutation test cannot tell it apart from chance (p = ' + s.answers.closeness_p.toFixed(2) + ').</p>' +
      '<p>Finally, our original second question asked whether two communities write more alike after a conflict. Only ' + O.original.matched_pairs + ' pairs had enough posts before and after, and their change was not different from zero (p = ' + O.original['t-test_p'].toFixed(2) + '), so we replaced the question.</p>';
    $('#topic-note').textContent = 'The four large themes appear with ' + [6, 7, 8].filter((k) => T[k].length >= 4).join(', ').replace(/, (\d)$/, ' and $1') + ' topics. From 7 topics on, race and Trump separate from the economy, so we use ' + D.topics.n_topics + '. ' + D.topics.unclear + ' conflicts fall in topics without a clear theme.';
    const AG = s.similarity;
    $('#unlinked-note').textContent = AG.all_pairs.linked_pairs + ' of these ' + fmt(AG.all_pairs.social.pairs) + ' pairs link to each other. Without them the result is the same, with a social similarity of ' + dec(AG.groups.aggressive.social.observed) + ' compared to ' + dec(AG.aggressive_social_random) + '.';
    const LN = s.label_noise;
    $('#noise-note').textContent = 'Haiku and our hand labels disagree on ' + pct(LN.flip) + ' of the links. When we flip this share of the hostile labels at random (' + LN.draws + ' times), the rule finds ' + Math.round(LN.found) + ' conflicts on average instead of ' + fmt(s.conflicts) + '. ' + pct(LN.kept * s.conflicts / LN.found) + ' of them are in our list, and they are ' + pct(LN.kept) + ' of it. So label errors make us miss conflicts, but they rarely create false ones.';
  }

  // ---------- start ----------
  function init(data) {
    prepare(data); computeRegions(); preparePairs(); buildSteps();
    const byId = Object.fromEntries(STEPS.map((s) => [s.id, s]));
    exploreStep = byId.explore;

    const hookEl = $('#story-hook');
    if (hookEl) hookEl.innerHTML = renderStoryHook();
    $('#summary-body').innerHTML = renderSummary();
    renderMethodTables();

    // Initialize each focused exhibit with naturally scrolling left step cards + sticky right canvas
    document.querySelectorAll('.exhibit[data-exhibit]').forEach((el) => {
      const key = el.dataset.exhibit;
      const steps = (EXHIBIT_GROUPS[key] || []).map((id) => byId[id]).filter(Boolean);
      const isHot = false;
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
    buildNotes();

    // Dock canvas into Exhibit 1 initially and boot
    dockCanvas(EXHIBITS[0].slot, false);
    resize();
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
        if (targetStep && targetStep.scene) { targetStep.scene.t = targetStep.beat - (targetStep.beat === 0 ? 0.1 : 0); targetStep.scene.target = targetStep.beat + 0.99; dirty = true; }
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
  const firstSlot = $('.canvas-slot');
  if (firstSlot) dockCanvas(firstSlot, false);
  fetch('network.json?v=62').then((res) => { if (!res.ok) throw new Error(res.status); return res.json(); }).then(init).catch((err) => {
    canvasHost.hidden = false;
    $('#loading').hidden = false;
    $('#loading').textContent = 'Could not load network.json (' + err.message + '). Serve this folder over HTTP, for example with python -m http.server.';
  });
})();
