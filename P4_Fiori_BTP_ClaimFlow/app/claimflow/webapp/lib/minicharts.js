/*
 * MiniCharts - tiny dependency-free SVG charts (donut, bar, line, gauge).
 * Written for the SAP course projects so that no CDN chart library is needed.
 * Usage:  MiniCharts.donut(element, [{label:'Open', value:4}], {center:'Orders'})
 *         MiniCharts.bar(element, [{label:'ACME', value:1200}], {format: v => v + ' EUR'})
 *         MiniCharts.line(element, {labels:['Jan','Feb'], series:[{name:'Revenue', values:[1,2]}]})
 *         MiniCharts.gauge(element, 72, {max:100, label:'Match score'})
 */
(function (root) {
  "use strict";
  // Validated categorical order (fixed, never cycled) and status colours.
  const SERIES = ["#2a78d6", "#eb6834", "#1baf7a", "#eda100", "#e87ba4", "#008300", "#6250d6", "#e34948"];
  const STATUS = { good: "#0ca30c", warning: "#fab219", serious: "#ec835a", critical: "#d03b3b", neutral: "#8a8a85" };
  const INK = "#1d2d3e", INK2 = "#556b82", GRID = "#e5e9ee", SURFACE = "#ffffff";
  const NS = "http://www.w3.org/2000/svg";

  let tip;
  function tooltip() {
    if (tip) return tip;
    tip = document.createElement("div");
    tip.setAttribute("role", "tooltip");
    tip.style.cssText = "position:fixed;pointer-events:none;z-index:9999;background:#1d2d3e;color:#fff;" +
      "font:12px/1.35 '72','Segoe UI',Arial,sans-serif;padding:6px 9px;border-radius:6px;box-shadow:0 4px 14px rgba(0,0,0,.18);" +
      "opacity:0;transition:opacity .12s";
    document.body.appendChild(tip);
    return tip;
  }
  function showTip(evt, html) { const t = tooltip(); t.innerHTML = html; t.style.opacity = "1"; moveTip(evt); }
  function moveTip(evt) { const t = tooltip(); t.style.left = (evt.clientX + 14) + "px"; t.style.top = (evt.clientY + 12) + "px"; }
  function hideTip() { if (tip) tip.style.opacity = "0"; }
  function el(name, attrs, parent) {
    const n = document.createElementNS(NS, name);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
  function resolve(target) { return typeof target === "string" ? document.querySelector(target) : target; }
  function colorFor(d, i, opts) { return d.color || (opts.colors && opts.colors[i]) || SERIES[i % SERIES.length]; }
  function fmtDefault(v) { return Number(v).toLocaleString(undefined, { maximumFractionDigits: 1 }); }
  function hover(node, html) {
    node.addEventListener("mouseenter", e => showTip(e, html));
    node.addEventListener("mousemove", moveTip);
    node.addEventListener("mouseleave", hideTip);
  }
  function legend(container, items, opts) {
    const box = document.createElement("div");
    box.style.cssText = "display:flex;flex-wrap:wrap;gap:6px 14px;margin-top:8px;font:12px '72','Segoe UI',Arial,sans-serif;color:" + INK2;
    items.forEach((d, i) => {
      const s = document.createElement("span");
      s.style.cssText = "display:inline-flex;align-items:center;gap:6px";
      s.innerHTML = '<i style="width:10px;height:10px;border-radius:3px;display:inline-block;background:' + colorFor(d, i, opts) + '"></i>' +
        esc(d.label || d.name) + (opts.legendValues ? ' <b style="color:' + INK + '">' + (opts.format || fmtDefault)(d.value) + "</b>" : "");
      box.appendChild(s);
    });
    container.appendChild(box);
  }

  function donut(target, data, opts = {}) {
    const host = resolve(target); if (!host) return; host.innerHTML = "";
    const size = opts.size || 200, r = size / 2, thick = opts.thickness || Math.round(size * 0.16);
    const total = data.reduce((a, d) => a + Math.max(0, d.value), 0);
    const fmt = opts.format || fmtDefault;
    const svg = el("svg", { viewBox: `0 0 ${size} ${size}`, width: "100%", height: size, role: "img", "aria-label": opts.title || "Donut chart" }, host);
    svg.style.maxWidth = size + "px"; svg.style.display = "block"; svg.style.margin = "0 auto";
    const rr = r - thick / 2 - 2, C = 2 * Math.PI * rr;
    el("circle", { cx: r, cy: r, r: rr, fill: "none", stroke: GRID, "stroke-width": thick }, svg);
    let offset = 0;
    data.forEach((d, i) => {
      if (!total || d.value <= 0) return;
      const len = (d.value / total) * C;
      const gap = data.length > 1 ? Math.min(2, len / 3) : 0; // 2px surface gap between segments
      const seg = el("circle", {
        cx: r, cy: r, r: rr, fill: "none", stroke: colorFor(d, i, opts), "stroke-width": thick,
        "stroke-dasharray": `${Math.max(0, len - gap)} ${C}`, "stroke-dashoffset": -offset,
        transform: `rotate(-90 ${r} ${r})`, style: "cursor:pointer;transition:stroke-width .15s"
      }, svg);
      hover(seg, `<b>${esc(d.label)}</b><br>${fmt(d.value)} (${Math.round(d.value / total * 100)}%)`);
      seg.addEventListener("mouseenter", () => seg.setAttribute("stroke-width", thick + 4));
      seg.addEventListener("mouseleave", () => seg.setAttribute("stroke-width", thick));
      offset += len;
    });
    const t1 = el("text", { x: r, y: r - 2, "text-anchor": "middle", "font-size": size * 0.15, "font-weight": 700, fill: INK, "font-family": "'72','Segoe UI',Arial" }, svg);
    t1.textContent = opts.centerValue != null ? opts.centerValue : fmt(total);
    const t2 = el("text", { x: r, y: r + size * 0.1, "text-anchor": "middle", "font-size": size * 0.065, fill: INK2, "font-family": "'72','Segoe UI',Arial" }, svg);
    t2.textContent = opts.center || "Total";
    legend(host, data, Object.assign({ legendValues: true }, opts));
  }

  function bar(target, data, opts = {}) {
    const host = resolve(target); if (!host) return; host.innerHTML = "";
    const fmt = opts.format || fmtDefault;
    const max = Math.max(1e-9, ...data.map(d => d.value), opts.max || 0);
    if (opts.horizontal !== false) {
      // Horizontal bars: best for long category names.
      const rowH = opts.rowHeight || 30, labelW = opts.labelWidth || 120, W = 520, valueW = 90;
      const H = data.length * rowH + 4;
      const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, width: "100%", role: "img", "aria-label": opts.title || "Bar chart" }, host);
      const plotW = W - labelW - valueW;
      data.forEach((d, i) => {
        const y = i * rowH + 4, w = Math.max(3, (d.value / max) * plotW), barH = Math.min(18, rowH - 10);
        const lab = el("text", { x: labelW - 8, y: y + barH / 2 + 4, "text-anchor": "end", "font-size": 12, fill: INK2, "font-family": "'72','Segoe UI',Arial" }, svg);
        lab.textContent = d.label.length > 18 ? d.label.slice(0, 17) + "…" : d.label;
        el("rect", { x: labelW, y, width: plotW, height: barH, rx: 4, fill: "#f2f4f7" }, svg);
        const b = el("rect", { x: labelW, y, width: w, height: barH, rx: 4, fill: colorFor(d, opts.singleColor ? 0 : i, opts), style: "cursor:pointer" }, svg);
        hover(b, `<b>${esc(d.label)}</b><br>${fmt(d.value)}`);
        const v = el("text", { x: labelW + plotW + 8, y: y + barH / 2 + 4, "font-size": 12, "font-weight": 600, fill: INK, "font-family": "'72','Segoe UI',Arial" }, svg);
        v.textContent = fmt(d.value);
      });
    } else {
      const W = 520, H = opts.height || 220, padL = 44, padB = 28, padT = 10;
      const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, width: "100%", role: "img", "aria-label": opts.title || "Column chart" }, host);
      const plotH = H - padB - padT, plotW = W - padL - 6, slot = plotW / data.length, bw = Math.min(42, slot * 0.6);
      for (let g = 0; g <= 4; g++) {
        const y = padT + plotH - (g / 4) * plotH;
        el("line", { x1: padL, x2: W - 4, y1: y, y2: y, stroke: GRID, "stroke-width": 1 }, svg);
        const t = el("text", { x: padL - 6, y: y + 4, "text-anchor": "end", "font-size": 10, fill: INK2, "font-family": "'72','Segoe UI',Arial" }, svg);
        t.textContent = (opts.axisFormat || fmtDefault)(max * g / 4);
      }
      data.forEach((d, i) => {
        const h = Math.max(2, (d.value / max) * plotH), x = padL + i * slot + (slot - bw) / 2, y = padT + plotH - h;
        const path = `M${x},${padT + plotH} L${x},${y + 4} Q${x},${y} ${x + 4},${y} L${x + bw - 4},${y} Q${x + bw},${y} ${x + bw},${y + 4} L${x + bw},${padT + plotH} Z`;
        const b = el("path", { d: path, fill: colorFor(d, opts.singleColor ? 0 : i, opts), style: "cursor:pointer" }, svg);
        hover(b, `<b>${esc(d.label)}</b><br>${fmt(d.value)}`);
        const t = el("text", { x: x + bw / 2, y: H - 10, "text-anchor": "middle", "font-size": 11, fill: INK2, "font-family": "'72','Segoe UI',Arial" }, svg);
        t.textContent = d.label;
      });
    }
  }

  function line(target, cfg, opts = {}) {
    const host = resolve(target); if (!host) return; host.innerHTML = "";
    const fmt = opts.format || fmtDefault;
    const W = 560, H = opts.height || 230, padL = 52, padR = 26, padT = 12, padB = 28;
    const all = cfg.series.flatMap(s => s.values);
    const max = Math.max(1e-9, ...all) * 1.1;
    const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, width: "100%", role: "img", "aria-label": opts.title || "Line chart" }, host);
    const plotW = W - padL - padR, plotH = H - padT - padB, n = cfg.labels.length;
    const X = i => padL + (n === 1 ? plotW / 2 : (i / (n - 1)) * plotW), Y = v => padT + plotH - (v / max) * plotH;
    for (let g = 0; g <= 4; g++) {
      const y = padT + plotH - (g / 4) * plotH;
      el("line", { x1: padL, x2: W - padR, y1: y, y2: y, stroke: GRID }, svg);
      const t = el("text", { x: padL - 6, y: y + 4, "text-anchor": "end", "font-size": 10, fill: INK2, "font-family": "'72','Segoe UI',Arial" }, svg);
      t.textContent = (opts.axisFormat || fmtDefault)(max * g / 4);
    }
    cfg.labels.forEach((l, i) => {
      const t = el("text", { x: X(i), y: H - 8, "text-anchor": "middle", "font-size": 11, fill: INK2, "font-family": "'72','Segoe UI',Arial" }, svg);
      t.textContent = l;
    });
    cfg.series.forEach((s, si) => {
      const c = s.color || SERIES[si];
      const pts = s.values.map((v, i) => [X(i), Y(v)]);
      if (opts.area !== false) {
        const id = "g" + Math.random().toString(36).slice(2);
        const defs = el("defs", {}, svg), lg = el("linearGradient", { id, x1: 0, x2: 0, y1: 0, y2: 1 }, defs);
        el("stop", { offset: "0%", "stop-color": c, "stop-opacity": 0.22 }, lg);
        el("stop", { offset: "100%", "stop-color": c, "stop-opacity": 0 }, lg);
        el("path", { d: `M${pts[0][0]},${padT + plotH} L` + pts.map(p => p.join(",")).join(" L") + ` L${pts[pts.length - 1][0]},${padT + plotH} Z`, fill: `url(#${id})` }, svg);
      }
      el("path", { d: "M" + pts.map(p => p.join(",")).join(" L"), fill: "none", stroke: c, "stroke-width": 2, "stroke-linejoin": "round" }, svg);
      pts.forEach(p => el("circle", { cx: p[0], cy: p[1], r: 4, fill: c, stroke: SURFACE, "stroke-width": 2 }, svg));
    });
    // crosshair + tooltip
    const cross = el("line", { y1: padT, y2: padT + plotH, stroke: INK2, "stroke-dasharray": "3 3", opacity: 0 }, svg);
    const hit = el("rect", { x: padL, y: padT, width: plotW, height: plotH, fill: "transparent" }, svg);
    hit.addEventListener("mousemove", e => {
      const box = svg.getBoundingClientRect(), x = (e.clientX - box.left) * (W / box.width);
      const i = Math.max(0, Math.min(n - 1, Math.round(((x - padL) / plotW) * (n - 1))));
      cross.setAttribute("x1", X(i)); cross.setAttribute("x2", X(i)); cross.setAttribute("opacity", 1);
      showTip(e, `<b>${esc(cfg.labels[i])}</b><br>` + cfg.series.map((s, si) => `<span style="color:${s.color || SERIES[si]}">●</span> ${esc(s.name)}: ${fmt(s.values[i])}`).join("<br>"));
    });
    hit.addEventListener("mouseleave", () => { cross.setAttribute("opacity", 0); hideTip(); });
    if (cfg.series.length > 1) legend(host, cfg.series.map(s => ({ label: s.name, color: s.color })), opts);
  }

  function gauge(target, value, opts = {}) {
    const host = resolve(target); if (!host) return; host.innerHTML = "";
    const max = opts.max || 100, size = opts.size || 180, r = size / 2 - 14, cx = size / 2, cy = size / 2 + 6;
    const pct = Math.max(0, Math.min(1, value / max));
    const color = opts.color || (pct >= (opts.good || 0.8) ? STATUS.good : pct >= (opts.warn || 0.5) ? STATUS.warning : STATUS.critical);
    const svg = el("svg", { viewBox: `0 0 ${size} ${size * 0.68}`, width: "100%", role: "img", "aria-label": (opts.label || "Gauge") + " " + value }, host);
    svg.style.maxWidth = size + "px"; svg.style.display = "block"; svg.style.margin = "0 auto";
    const arc = p => { const a = Math.PI * (1 - p); return [cx + r * Math.cos(a), cy - r * Math.sin(a)]; };
    const [sx, sy] = arc(0), [ex, ey] = arc(1), [vx, vy] = arc(pct);
    el("path", { d: `M${sx},${sy} A${r},${r} 0 0 1 ${ex},${ey}`, fill: "none", stroke: GRID, "stroke-width": 14, "stroke-linecap": "round" }, svg);
    if (pct > 0) el("path", { d: `M${sx},${sy} A${r},${r} 0 0 1 ${vx},${vy}`, fill: "none", stroke: color, "stroke-width": 14, "stroke-linecap": "round" }, svg);
    const t = el("text", { x: cx, y: cy - 8, "text-anchor": "middle", "font-size": size * 0.17, "font-weight": 700, fill: INK, "font-family": "'72','Segoe UI',Arial" }, svg);
    t.textContent = (opts.format || (v => Math.round(v) + (opts.suffix || "")))(value);
    const l = el("text", { x: cx, y: cy + 12, "text-anchor": "middle", "font-size": 11, fill: INK2, "font-family": "'72','Segoe UI',Arial" }, svg);
    l.textContent = opts.label || "";
  }

  root.MiniCharts = { donut, bar, line, gauge, SERIES, STATUS };
})(typeof window !== "undefined" ? window : globalThis);
