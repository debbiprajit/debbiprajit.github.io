/* PDF results summary and download helper, shared by the uniform and stepped shaft pages.
   jsPDF and jsPDF-AutoTable are loaded on first use from jsDelivr (pinned versions). */
(function () {
'use strict';
const LIBS = ['https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js',
  'https://cdn.jsdelivr.net/npm/jspdf-autotable@3.8.2/dist/jspdf.plugin.autotable.min.js'];
let libP = null;
const loadScript = src => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Could not load the PDF library. Check the internet connection and try again.')); document.head.appendChild(s); });
const libs = () => libP || (libP = LIBS.reduce((p, u) => p.then(() => loadScript(u)), Promise.resolve()).catch(e => { libP = null; throw e; }));

const fmt = (v, d = 0) => v == null || !isFinite(v) ? '-' : Number(v).toLocaleString('en-US', { maximumFractionDigits: d, minimumFractionDigits: d });
// standard PDF fonts cover Latin-1 only
const T = s => String(s == null ? '' : s).replace(/≥/g, '>=').replace(/≤/g, '<=').replace(/[−–—]/g, '-').replace(/′/g, "'").replace(/[“”]/g, '"').replace(/[‘’]/g, "'")
  .replace(/…/g, '...').replace(/[\u00a0\u202f\u2009]/g, ' ').replace(/₁/g, '1').replace(/µ/g, 'u').replace(/[⁰⁴-⁹]/g, c => '^' + '0123456789'['⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c)]).replace(/[^\x00-\xff]/g, '?');
const ROLE = { loc: 'locating', spring: 'axially free, wave spring', float: 'non-locating', crb: 'non-locating (NU)' };
const FAIL = { crit: 'first critical speed too close to the speed range', slope: 'bearing misalignment too large', defl: 'rotor deflection too large for the air gap', fatigue: 'shaft safety factor too low', bearing: 'no catalogue bearing passes at one or more positions', geometry: 'bearings do not fit the shaft', speed: 'no catalogue bearing at this bore is rated for the speed' };
const SROLE = { coupling: 'Coupling', plain: 'Plain', seat: 'Bearing seat', core: 'Rotor core seat' };
const posName = (i, n) => i === 0 ? 'DE' : i === n - 1 ? 'NDE' : 'Mid ' + i;
const DRIVE = { coupling: 'Flexible coupling', vbelt: 'V-belt', tbelt: 'Toothed belt', gear: 'Spur gear', none: 'None (integrated)', custom: 'Custom radial load' };
const SEALS = { '2Z': 'Shields (-2Z)', open: 'Open', '2RSH': 'Contact seals (-2RSH)' };
function govText(g, n) {
  if (!g || !g.length) return 'nothing up to 2,000 kN';
  const f = g[0];
  return ({ crit: 'first critical speed', defl: 'rotor deflection at the air gap', fatigue: `shaft strength at ${fmt(f.x)} mm${f.why ? ' (' + f.why + ')' : ''}`,
    life: `${posName(f.i, n)} bearing life`, s0: `${posName(f.i, n)} bearing static safety`, slope: `${posName(f.i, n)} bearing misalignment` })[f.k] || f.k;
}

// one summary line set for a stored result (used by the page's history cards too)
function summary(R) {
  const r = R.result, m = R.model;
  if (!r) return null;
  const bs = r.bearings, ch = bs.map(b => b.chosen).filter(Boolean);
  const mid = r.cap && r.cap.force ? r.cap.force[Math.min(1, r.cap.force.length - 1)] : null;
  return { n: r.n, ok: r.feasible, pos: bs.map(b => b.x), names: bs.map(b => b.chosen ? b.chosen.full : 'none'), desigs: [...new Set(bs.map(b => b.chosen ? b.chosen.desig : 'none'))],
    Nc1: r.Nc1, Nreq: m.Nreq, Lsys: r.Lsys, SF: Math.min(r.SFmin, r.SYmin), capMid: mid && r.feasible ? mid.max : null, capMass: r.cap && r.feasible ? r.cap.mass.max : null,
    minL: ch.length ? Math.min(...ch.map(c => c.L10h)) : null, fails: r.fails, seats: r.seatsUsed };
}

function checkRows(m, r) {
  const ch = r.bearings.map(b => b.chosen).filter(Boolean);
  const minL = ch.length ? Math.min(...ch.map(c => c.L10h)) : 0;
  const spd = ch.length ? Math.max(...ch.map(c => m.N / c.nAllow)) : 0;
  const ml = ch.length ? Math.max(...ch.map(c => c.Frm / Math.max(c.Feff, 1))) : 0;
  const thMax = Math.max(...r.bearings.map(b => b.th)), sl = Math.max(...r.bearings.map(b => b.th / (b.chosen ? b.chosen.thAllow : 1e-3)));
  const sf = Math.min(r.SFmin, r.SYmin);
  return [
    ['First critical speed', fmt(r.Nc1) + ' r/min', '>= ' + fmt(m.Nreq) + ' r/min', m.Nreq / r.Nc1],
    m.yAllow > 0 ? ['Rotor deflection at air gap', fmt(r.yCore, 1) + ' µm', '<= ' + fmt(m.yAllow) + ' µm', r.yCore / m.yAllow] : ['Rotor deflection at air gap', '–', 'no rotor core', null],
    ['Bearing misalignment', fmt(thMax * 180 / Math.PI * 60, 2) + "'", 'per bearing type', sl],
    ['Shaft fatigue and yield', 'SF ' + fmt(sf, 1), '>= ' + m.inp.SFt, m.inp.SFt / sf],
    ['Bearing life (shortest)', fmt(minL) + ' h', '>= ' + fmt(m.inp.life) + ' h', minL ? m.inp.life / minL : 9],
    ['Bearing speed rating', fmt(m.N) + ' r/min', fmt(spd * 100) + ' % of allowed', spd],
    ['Bearing minimum load', ml < 1 ? 'met' : 'not met', 'minimum load (SKF method)', ml]
  ].map(([a, b, c, u]) => [a, b, c, u == null ? '–' : fmt(u * 100) + ' %', u == null ? 'N/A' : u <= 1 + 1e-9 ? 'PASS' : 'FAIL']);
}

async function makePdf(o) {   // o: {kind, inp, R, when, png:{data,w,h}|null, url}
  await libs();
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const R = o.R, r = R.result, m = R.model, inp = m.inp, ACC = [29, 43, 216], INK = [20, 17, 15], MUTE = [88, 92, 107];
  const W = 210, M0 = 14, CW = W - 2 * M0;
  let y = 16;
  const text = (s, x, yy, opt) => doc.text(T(s), x, yy, opt);
  const para = (s, size, color) => { doc.setFont('helvetica', 'normal'); doc.setFontSize(size || 9.5); doc.setTextColor(...(color || INK)); const lines = doc.splitTextToSize(T(s), CW); if (y + lines.length * (size || 9.5) * 0.42 > 285) { doc.addPage(); y = 16; } doc.text(lines, M0, y); y += lines.length * (size || 9.5) * 0.42 + 2; };
  const head = s => { if (y > 262) { doc.addPage(); y = 16; } y += 3; doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.setTextColor(...INK); text(s, M0, y); y += 2.5; };
  const table = (hd, body, opts) => {
    doc.autoTable(Object.assign({ head: [hd.map(T)], body: body.map(row => row.map(T)), startY: y, margin: { left: M0, right: M0 }, theme: 'grid',
      styles: { font: 'helvetica', fontSize: 8, cellPadding: 1.4, textColor: INK, lineColor: [225, 227, 234], lineWidth: 0.2 },
      headStyles: { fillColor: [244, 245, 249], textColor: INK, fontStyle: 'bold' } }, opts || {}));
    y = doc.lastAutoTable.finalY + 4;
  };
  // title block
  doc.setFillColor(...ACC); doc.rect(0, 0, W, 26, 'F');
  doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(17);
  text(o.kind === 'stepped' ? 'Stepped shaft design: results summary' : 'Motor shaft bearing selection: results summary', M0, 12);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9);
  text(`Calculated ${o.when}${o.url ? '  ·  ' + o.url : ''}`, M0, 19);
  y = 34;
  // verdict
  const sm = summary(R);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.setTextColor(...(r.feasible ? [10, 125, 36] : [198, 47, 48]));
  text(r.feasible ? 'All checks pass' : 'Does not pass: ' + r.fails.map(f => FAIL[f] || f).join('; '), M0, y); y += 7;
  // key results
  const kv = [
    ['Bearings required', `${r.n}${r.n > 2 ? ' (statically indeterminate: line-bore the seats)' : ''}`],
    [o.kind === 'stepped' ? 'Bearing steps, centre from DE face' : 'Positions from DE face', (o.kind === 'stepped' ? 'steps ' + r.seatsUsed.join(', ') + ' at ' : '') + sm.pos.map(v => fmt(v, 1)).join(', ') + ' mm'],
    ...(o.kind === 'stepped' && r.place ? [['How each bearing is fitted', r.place.map((p, i) => `${posName(i, r.n)}: slid on from the ${p.from === 'DE' ? 'drive' : 'non-drive'} end, ${p.note}`).join('; ')]] : []),
    ['Bearing selection', r.bearings.map((b, i) => `${posName(i, r.n)}: ${b.chosen ? b.chosen.full : 'none passes'} (${ROLE[b.role]})`).join('; ')],
    ['Arrangement', r.arrangement + (r.Fpre ? `; wave spring preload ${fmt(r.Fpre)} N` : '')],
    ['First critical speed', `${fmt(r.Nc1)} r/min (${fmt(r.Nc1 / m.N, 1)} x max speed; required >= ${fmt(m.Nreq)})`],
    ['System L10h', fmt(r.Lsys) + ' h']
  ];
  table(['Result', 'Value'], kv, { theme: 'plain', styles: { font: 'helvetica', fontSize: 9, cellPadding: 1.2, textColor: INK }, columnStyles: { 0: { fontStyle: 'bold', cellWidth: 52 } }, showHead: false });
  // drawing
  if (o.png) {
    const h = Math.min(80, CW * o.png.h / o.png.w), w = h * o.png.w / o.png.h;
    if (y + h > 280) { doc.addPage(); y = 16; }
    doc.addImage(o.png.data, o.png.data.startsWith('data:image/png') ? 'PNG' : 'JPEG', M0 + (CW - w) / 2, y, w, h); y += h + 4;
  }
  // inputs
  head('Inputs and assumptions');
  if (o.kind === 'stepped') {
    const used = (r && r.seatsUsed) || [], cand = R.cands || [];
    table(['Step', 'Use', 'Ø mm', 'Length mm', 'Fillet r mm', 'Keyseat', 'Can carry a bearing?'], (R.segs || []).map(g => { const c = cand.find(k => k.row === g.row);
      return [g.row, used.includes(g.row) ? 'Bearing seat' : SROLE[g.role] || g.role, fmt(g.d, 1), fmt(g.L, 1), fmt(g.r, 1), g.key ? 'yes' : '', c ? (c.ok ? 'yes' : 'no: ' + c.why) : '']; }));
  }
  const ins = [];
  if (o.kind !== 'stepped') ins.push(['Shaft diameter / length', `Ø${fmt(m.d, 1)} mm x ${fmt(m.L, 1)} mm (bearing bore ${m.bore} mm)`]);
  ins.push(['Speed range', `0 - ${fmt(m.N)} r/min`],
    ['Rotor core', `${fmt(m.mr, 1)} kg (${m.mrGiven ? 'entered' : 'estimated'}), OD ${fmt(m.Dr)} mm, stack ${fmt(m.Ls)} mm`],
    ['Shaft material', `${m.mat.name}: tensile ${fmt(m.mat.Sut / 1e6)} MPa, yield ${fmt(m.mat.Sy / 1e6)} MPa, E ${fmt(m.Emod / 1e9, m.Emod % 1e9 ? 1 : 0)} GPa, density ${fmt(m.rho)} kg/m3 (${m.mat.basis})`],
    ['Load on coupling', `${fmt(m.Fext)} N radial at x = ${fmt(m.xload)} mm, ${m.FcGiven ? 'entered' : 'estimated for ' + (DRIVE[inp.drive] || inp.drive).toLowerCase()}; coupling mass ${fmt(m.mAtt, 2)} kg; torque ${fmt(m.T)} N·m`],
    ['Unbalance', `ISO 21940 grade G${inp.G}: ${fmt(m.Fub + m.FubA)} N at max speed`],
    ['Air gap / magnetic pull', `${fmt(m.gapmm, 2)} mm; ${inp.ump ? `pull included (${inp.ecc} % eccentricity, ${fmt(m.km / 1e6, 1)} N/µm negative stiffness)` : 'pull not included'}`],
    ['Bearings', `target L10h ${fmt(inp.life)} h at ${inp.rel} % reliability; ${SEALS[inp.seal] || inp.seal}; clearance ${inp.clr}; housing stiffness ${fmt(m.kh / 1e6)} N/µm`],
    ['Limits', `critical speed margin ${inp.SM} %; rotor deflection <= ${inp.airFrac} % of air gap; shaft SF >= ${inp.SFt}; misalignment ${inp.slopeBall}' ball, ${inp.slopeRoller}' roller`]);
  table(['Item', 'Value'], ins, { columnStyles: { 0: { cellWidth: 42, fontStyle: 'bold' } } });
  if (R.warnings && R.warnings.length) { head('Notes'); R.warnings.forEach(w => para((w.row ? 'Step ' + w.row + ': ' : '') + w.t, 9)); }
  // checks
  head('Checks against limits');
  table(['Check', 'Result', 'Limit', 'Use of limit', 'Status'], checkRows(m, r), {
    didParseCell: d => { if (d.section === 'body' && d.column.index === 4) { d.cell.styles.textColor = d.cell.raw === 'PASS' ? [10, 125, 36] : d.cell.raw === 'N/A' ? [110, 110, 110] : [198, 47, 48]; d.cell.styles.fontStyle = 'bold'; } } });
  // bearings
  head('Bearings');
  table(['Position', 'Role', 'Bearing', 'd x D x B', 'Fr N', 'Fa N', 'P N', 'L10h h', 'Speed use', 'Min load N', "Slope '"],
    r.bearings.map((b, i) => { const c = b.chosen || b.tried[0] || {}; return [`${posName(i, r.n)} ${fmt(b.x, 1)} mm`, ROLE[b.role], b.chosen ? c.full : 'none passes', `${c.d} x ${c.D} x ${c.B}`, fmt(b.R), fmt(c.Fa), fmt(c.P), fmt(c.L10h), fmt(100 * m.N / c.nAllow) + ' %', fmt(c.Frm), `${fmt(b.th * 180 / Math.PI * 60, 2)} / ${fmt(c.thAllow * 180 / Math.PI * 60, 1)}`]; }));
  // stepped strength
  if (r.steps) {
    head('Strength of each step');
    table(['Step', 'Role', 'Ø x L mm', 'Critical point', 'Kt / Kf', 'M N·m', 'T N·m', 'Safety factor', 'Ø needed'],
      r.steps.map(s => [s.row, SROLE[s.role], `${fmt(s.d, 1)} x ${fmt(s.L, 1)}`, s.x != null ? `${fmt(s.x, 1)} mm${s.why ? ', ' + s.why : ''}` : '-', `${fmt(s.Kt, 2)} / ${fmt(s.Kf, 2)}`, fmt(s.M, 1), fmt(s.T, 1), s.SF == null ? '-' : s.SF > 999 ? '> 999' : fmt(s.SF, 1), s.dReq ? fmt(s.dReq, 1) : '-']));
  }
  // loads on unsupported regions
  if (r.regions) {
    head('Loads on unsupported regions');
    table(['Region', 'From - to mm', 'Shaft N', 'Core N', 'Attached N', 'Drive N', 'Mag. pull N', 'Unbalance N', 'Total N', 'Moment N·m', 'Deflection µm'],
      r.regions.map(g => [g.name, `${fmt(g.a, 1)} - ${fmt(g.b, 1)}`, fmt(g.shaft, 1), fmt(g.core, 1), fmt(g.att, 1), fmt(g.drive, 1), fmt(g.ump, 1), fmt(g.unb, 1), fmt(g.total, 1), `${fmt(g.M, 1)} ${g.kind === 'oh' ? 'at bearing' : 'max'}`, `${fmt(g.ymax, 1)}${g.tip != null ? ' (tip ' + fmt(g.tip, 1) + ')' : ''}`]),
      { columnStyles: { 8: { fontStyle: 'bold' } } });
  }
  if (r.cap && r.feasible) {
    head('Drive-end load capacity (design as built)');
    table(['Load point', 'Distance from DE face', 'Maximum radial load', 'Limited by'],
      r.cap.force.map(f => [f.name, fmt(f.x) + ' mm', f.max < 2e6 ? `${fmt(f.max)} N (${fmt(f.max / 9.81, 1)} kgf)` : 'over 2,000 kN', govText(f.gov, r.n)]).concat([
        ['Attached mass at load point', fmt(m.xload) + ' mm', r.cap.mass.max < 2e5 ? fmt(r.cap.mass.max, 1) + ' kg' : 'no limit found', govText(r.cap.mass.gov, r.n)]]));
    para(`Currently assumed drive load ${fmt(r.cap.assumedF)} N and attached mass ${fmt(r.cap.assumedMass, 1)} kg. Bearings and shaft are held as designed; the load is raised until any load check fails.`, 8.5, MUTE);
  }
  head('Rotordynamics');
  table(['Quantity', 'Value'], [
    ['Natural frequencies (modes 1-3)', r.freqs.map(f => fmt(f) + ' r/min').join(', ')],
    ['First critical speed without magnetic pull', fmt(r.Nc1noUMP) + ' r/min'],
    ['Unbalance amplification at max speed', fmt(r.DAF, 2)],
    ['Max rotor deflection at core / anywhere', `${fmt(r.yCore, 1)} / ${fmt(r.yMax, 1)} µm`],
    ['Lowest shaft safety factor', `${fmt(Math.min(r.SFmin, r.SYmin), 1)} at ${fmt(r.SFx)} mm`]], { columnStyles: { 0: { cellWidth: 70, fontStyle: 'bold' } } });
  para('Basis: Timoshenko beam finite element model with rotor core, coupling mass, Palmgren bearing stiffness in series with housing stiffness and unbalanced magnetic pull; ISO 281 basic rating life with SKF catalogue data (60/62/63 deep groove ball, NU 2/NU 3 ECP cylindrical roller bearings); DE-Goodman shaft fatigue. Verify the final selection with SKF Bearing Select and a detailed rotordynamic analysis before release.', 8, MUTE);
  const np = doc.getNumberOfPages();
  for (let i = 1; i <= np; i++) { doc.setPage(i); doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(...MUTE); text(`Page ${i} of ${np}`, W - M0, 291, { align: 'right' }); }
  return doc.output('blob');
}

// save a file: Claude's downloads capability when hosted in Claude, else a normal browser download
async function save(name, blob) {
  if (window.claude && typeof window.claude.use === 'function') {
    let dl = null;
    try { dl = await Promise.race([window.claude.use('downloads'), new Promise(r => setTimeout(() => r(null), 4000))]); } catch (e) { dl = null; }
    if (dl) {
      try { await dl.save({ filename: name, data: blob }); return 'saved'; }
      catch (e) { if (e && e.code === 'declined') return 'declined'; if (e && e.code === 'rate_limited') return 'busy'; }
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  return 'saved';
}

// rasterise an <svg> drawing (already drawn in light colours) to a JPEG for the report
async function svgPng(svg) {
  const vb = (svg.getAttribute('viewBox') || '0 0 800 300').split(' ').map(Number), W = vb[2], H = vb[3];
  const c = svg.cloneNode(true);
  c.removeAttribute('style'); c.removeAttribute('class');
  c.setAttribute('font-family', 'Arial, Helvetica, sans-serif');
  c.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); c.setAttribute('width', W); c.setAttribute('height', H);
  const xml = new XMLSerializer().serializeToString(c);
  const img = new Image();
  await new Promise((res, rej) => { img.onload = res; img.onerror = () => rej(new Error('drawing')); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml); });
  const cv = document.createElement('canvas'); cv.width = W * 2; cv.height = H * 2;
  const g = cv.getContext('2d'); g.fillStyle = '#ffffff'; g.fillRect(0, 0, cv.width, cv.height); g.scale(2, 2); g.drawImage(img, 0, 0, W, H);
  return { data: cv.toDataURL('image/jpeg', 0.9), w: W, h: H };
}

// last results kept in this browser (localStorage, falls back to memory)
function trim(R) {
  const o = JSON.parse(JSON.stringify(R, (k, v) => v === Infinity ? 2e9 : v));
  delete o.traces; delete o.grid2;
  if (o.result) for (const k of ['xs', 'defl', 'modes', 'moment', 'ks', 'map', 'trace', 'grid']) delete o.result[k];
  return o;
}
function History(key, max) {
  let mem = [];
  const read = () => { try { const v = JSON.parse(localStorage.getItem(key) || 'null'); return Array.isArray(v) ? v : mem; } catch (e) { return mem; } };
  const write = a => { mem = a; try { localStorage.setItem(key, JSON.stringify(a)); } catch (e) {} };
  return {
    list: read,
    push(inp, R) {
      const a = read(), e = { id: Date.now(), t: new Date().toISOString(), inp, R: trim(R) };
      const k = JSON.stringify(inp), b = a.filter(x => JSON.stringify(x.inp) !== k);
      b.unshift(e); write(b.slice(0, max || 3)); return e;
    },
    get: id => read().find(e => String(e.id) === String(id)),
    clear() { write([]); }
  };
}
const when = t => new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const stamp = t => { const d = new Date(t), p = v => String(v).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`; };
window.BearingReport = { makePdf, save, svgPng, summary, libs, History, when, stamp };
})();
