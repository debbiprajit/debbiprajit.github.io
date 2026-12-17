/* Motor shaft bearing selector — calculation engine.
   Units inside: SI (m, N, kg, Pa, rad/s). Inputs/outputs in mm, N, rpm, h.
   Works in the browser (window / Web Worker) and in Node (module.exports). */
(function (root) {
'use strict';
const g0 = 9.81, MU0 = 4e-7 * Math.PI, PI = Math.PI;

/* ---------------- SKF catalogue (open bearings) ----------------
   [designation, d, D, B, C kN, C0 kN, Pu kN, reference speed, limiting speed, mass kg]
   60/62/63: SKF single row deep groove ball bearings (SKF Explorer where applicable).
   NU 2/3 ECP: SKF single row cylindrical roller bearings, product tables. */
const CAT = {
  '62': { type: 'DGBB', kr: 0.025, f0: 14, name: '62 series DGBB (light)', rows: [
    ['623',3,10,4,0.54,0.18,0.0075,130000,80000,0.0016,10],['624',4,13,5,0.936,0.29,0.012,110000,67000,0.0031,10],
    ['625',5,16,5,1.14,0.38,0.016,95000,60000,0.005,10],['626',6,19,6,2.34,0.95,0.04,80000,50000,0.0084,10],
    ['627',7,22,7,3.45,1.37,0.057,70000,45000,0.013,10],['628',8,24,8,3.9,1.66,0.071,63000,40000,0.017,10],
    ['629',9,26,8,4.75,1.96,0.083,60000,38000,0.02,10],
    ['6200',10,30,9,5.4,2.36,0.1,56000,34000,0.032],['6201',12,32,10,7.28,3.1,0.132,50000,32000,0.037],
    ['6202',15,35,11,8.06,3.75,0.16,43000,28000,0.045],['6203',17,40,12,9.95,4.75,0.2,38000,24000,0.065],
    ['6204',20,47,14,13.5,6.55,0.28,32000,20000,0.11],['6205',25,52,15,14.8,7.8,0.335,28000,18000,0.13],
    ['6206',30,62,16,20.3,11.2,0.475,24000,15000,0.2],['6207',35,72,17,27,15.3,0.655,20000,13000,0.29],
    ['6208',40,80,18,32.5,19,0.8,18000,11000,0.37],['6209',45,85,19,35.1,21.6,0.915,17000,11000,0.41],
    ['6210',50,90,20,37.1,23.2,0.98,15000,10000,0.46],['6211',55,100,21,46.2,29,1.25,14000,9000,0.61],
    ['6212',60,110,22,55.3,36,1.53,13000,8000,0.78],['6213',65,120,23,58.5,40.5,1.73,12000,7500,0.99],
    ['6214',70,125,24,63.7,45,1.9,11000,7000,1.05],['6215',75,130,25,68.9,49,2.04,10000,6700,1.2],
    ['6216',80,140,26,72.8,55,2.2,9500,6000,1.4],['6217',85,150,28,87.1,64,2.5,9000,5600,1.8],
    ['6218',90,160,30,101,73.5,2.8,8500,5300,2.15],['6219',95,170,32,114,81.5,3,8000,5000,2.6],
    ['6220',100,180,34,127,93,3.35,7500,4800,3.15]] },
  '63': { type: 'DGBB', kr: 0.03, f0: 13, name: '63 series DGBB (medium)', rows: [
    ['6300',10,35,11,8.52,3.4,0.143,50000,32000,0.053],['6301',12,37,12,10.1,4.15,0.176,45000,28000,0.06],
    ['6302',15,42,13,11.9,5.4,0.228,38000,24000,0.082],['6303',17,47,14,14.3,6.55,0.275,34000,22000,0.12],
    ['6304',20,52,15,16.8,7.8,0.335,30000,19000,0.14],['6305',25,62,17,23.4,11.6,0.49,24000,16000,0.23],
    ['6306',30,72,19,29.6,16,0.67,20000,13000,0.35],['6307',35,80,21,35.1,19,0.815,19000,12000,0.46],
    ['6308',40,90,23,42.3,24,1.02,17000,11000,0.63],['6309',45,100,25,55.3,31.5,1.34,15000,9500,0.83],
    ['6310',50,110,27,65,38,1.6,13000,8500,1.05],['6311',55,120,29,74.1,45,1.9,12000,8000,1.35],
    ['6312',60,130,31,85.2,52,2.2,11000,7000,1.7],['6313',65,140,33,97.5,60,2.5,10000,6700,2.1],
    ['6314',70,150,35,111,68,2.75,9500,6300,2.5],['6315',75,160,37,119,76.5,3,9000,5600,3],
    ['6316',80,170,39,130,86.5,3.25,8500,5300,3.6],['6317',85,180,41,140,96.5,3.55,8000,5000,4.25],
    ['6318',90,190,43,151,108,3.8,7500,4800,4.9],['6319',95,200,45,159,118,4.15,7000,4500,5.65],
    ['6320',100,215,47,174,140,4.75,6700,4300,7.1]] },
  '60': { type: 'DGBB', kr: 0.025, f0: 15, name: '60 series DGBB (extra light)', rows: [
    ['608',8,22,7,3.45,1.37,0.057,75000,48000,0.012,10],['609',9,24,7,3.9,1.66,0.071,70000,43000,0.014,10],
    ['6000',10,26,8,4.75,1.96,0.083,67000,40000,0.019],['6001',12,28,8,5.4,2.36,0.1,60000,38000,0.022],
    ['6002',15,32,9,5.85,2.85,0.12,50000,32000,0.03],['6003',17,35,10,6.37,3.25,0.137,45000,28000,0.039],
    ['6004',20,42,12,9.95,5,0.212,38000,24000,0.069],['6005',25,47,12,11.9,6.55,0.275,32000,20000,0.08],
    ['6006',30,55,13,13.8,8.3,0.355,28000,17000,0.12],['6007',35,62,14,16.8,10.2,0.44,24000,15000,0.16],
    ['6008',40,68,15,17.8,11.6,0.49,22000,14000,0.19],['6009',45,75,16,22.1,14.6,0.64,20000,12000,0.25],
    ['6010',50,80,16,22.9,16,0.71,18000,11000,0.26],['6011',55,90,18,29.6,21.2,0.9,16000,10000,0.39],
    ['6012',60,95,18,30.7,23.2,0.98,15000,9500,0.42],['6013',65,100,18,31.9,25,1.06,14000,9000,0.44],
    ['6014',70,110,20,39.7,31,1.32,13000,8000,0.6],['6015',75,115,20,41.6,33.5,1.43,12000,7500,0.64],
    ['6016',80,125,22,49.4,40,1.66,11000,7000,0.85],['6017',85,130,22,52,43,1.76,11000,6700,0.89],
    ['6018',90,140,24,60.5,50,1.96,10000,6300,1.15],['6019',95,145,24,63.7,54,2.08,9500,6000,1.2],
    ['6020',100,150,24,63.7,54,2.04,9500,5600,1.25]] },
  'NU2': { type: 'CRB', kr: 0.15, name: 'NU 2 ECP CRB', rows: [
    ['NU 204 ECP',20,47,14,28.5,22,2.75,17000,19000,0.11],['NU 205 ECP',25,52,15,32.5,27,3.35,15000,16000,0.13],
    ['NU 206 ECP',30,62,16,44,36.5,4.5,13000,14000,0.2],['NU 207 ECP',35,72,17,56,48,6.1,11000,12000,0.29],
    ['NU 208 ECP',40,80,18,62,53,6.7,9500,11000,0.37],['NU 209 ECP',45,85,19,69.5,64,8.15,9000,9500,0.42],
    ['NU 210 ECP',50,90,20,73.5,69.5,8.8,8500,9000,0.47],['NU 211 ECP',55,100,21,96.5,95,12.2,7500,8000,0.66],
    ['NU 212 ECP',60,110,22,108,102,13.4,6700,7500,0.8],['NU 213 ECP',65,120,23,122,118,15.6,6300,6700,1],
    ['NU 214 ECP',70,125,24,137,137,18,6000,6300,1.15],['NU 215 ECP',75,130,25,150,156,20.4,5600,6000,1.25],
    ['NU 216 ECP',80,140,26,160,166,21.2,5300,5600,1.55],['NU 217 ECP',85,150,28,190,200,25,4800,5300,1.9],
    ['NU 218 ECP',90,160,30,208,220,27,4500,5000,2.3],['NU 219 ECP',95,170,32,255,265,32.5,4300,4800,2.85],
    ['NU 220 ECP',100,180,34,285,305,36.5,4000,4500,3.35]] },
  'NU3': { type: 'CRB', kr: 0.15, name: 'NU 3 ECP CRB', rows: [
    ['NU 304 ECP',20,52,15,35.5,26,3.25,15000,18000,0.14],['NU 305 ECP',25,62,17,46.5,36.5,4.55,12000,15000,0.23],
    ['NU 306 ECP',30,72,19,58.5,48,6.2,11000,12000,0.36],['NU 307 ECP',35,80,21,75,63,8.15,9500,11000,0.47],
    ['NU 308 ECP',40,90,23,93,78,10.2,8000,9500,0.65],['NU 309 ECP',45,100,25,112,100,12.9,7500,8500,0.9],
    ['NU 310 ECP',50,110,27,127,112,15,6700,8000,1.1],['NU 311 ECP',55,120,29,156,143,18.6,6000,7000,1.45],
    ['NU 312 ECP',60,130,31,173,160,21.2,5600,6700,1.75],['NU 313 ECP',65,140,33,212,196,25.5,5300,6000,2.2],
    ['NU 314 ECP',70,150,35,236,228,29,4800,5600,2.7],['NU 315 ECP',75,160,37,280,265,33.5,4500,5300,3.3],
    ['NU 316 ECP',80,170,39,300,290,36,4300,5000,3.85],['NU 317 ECP',85,180,41,340,335,41.5,4000,4800,4.65],
    ['NU 318 ECP',90,190,43,365,360,43,3800,4500,5.25],['NU 319 ECP',95,200,45,390,390,46.5,3600,4300,6.2],
    ['NU 320 ECP',100,215,47,450,440,51,3200,3800,7.45]] }
};
const BORES = [3,4,5,6,7,8,9,10,12,15,17,20,25,30,35,40,45,50,55,60,65,70,75,80,85,90,95,100];
// Limiting-speed factor for capped DGBB relative to open (SKF tables: 2Z ≈ 0.78–0.82, 2RSH ≈ 0.47–0.51 of open)
const SEAL = { open: { f: 1, sfx: '' }, '2Z': { f: 0.78, sfx: '-2Z' }, '2RSH': { f: 0.47, sfx: '-2RSH' } };
// SKF DGBB calculation factors e, X, Y vs f0·Fa/C0
const EY = {
  r: [0.172,0.345,0.689,1.03,1.38,2.07,3.45,5.17,6.89],
  CN: { X: 0.56, e: [0.19,0.22,0.26,0.28,0.30,0.34,0.38,0.42,0.44], Y: [2.30,1.99,1.71,1.55,1.45,1.31,1.15,1.04,1.00] },
  C3: { X: 0.46, e: [0.29,0.32,0.36,0.38,0.40,0.44,0.49,0.54,0.54], Y: [1.88,1.71,1.52,1.41,1.34,1.23,1.10,1.01,1.00] }
};
const A1 = { 90: 1, 95: 0.64, 96: 0.55, 97: 0.47, 98: 0.37, 99: 0.25 };   // ISO 281 reliability factor
// Shaft materials: minimum strengths (EN 10088-3 for 1.4021 / AISI 420), E, G, density
// Shaft materials. Strengths are specification minimums; `byD` grades them by bar diameter [up to mm, Rm, Rp0.2].
// Steels use S'e = 0.5 Rm. Aluminium has no endurance limit: Sf is its fatigue strength at Nf cycles, and notch sensitivity is taken as 1.
const MATS = {
  SS420: { name: 'SS 420 (EN 1.4021) +QT700', short: 'SS 420', E: 200e9, G: 76e9, rho: 7750, alpha: 10.5e-6,
    byD: [[160, 700e6, 500e6]], basis: 'EN 10088-3 minimums, up to Ø160 mm' },
  AL7075T6: { name: 'Aluminium 7075-T6', short: 'Al 7075-T6', E: 71.7e9, G: 26.9e9, rho: 2810, alpha: 23.4e-6, Sf: 159e6, Nf: 5e8, q1: true,
    byD: [[100, 530e6, 455e6], [160, 515e6, 440e6], [200, 505e6, 425e6]], basis: 'ASTM B211M bar minimums; fatigue strength 159 MPa at 5×10⁸ cycles (typical, rotating beam)' },
  MS: { name: 'Mild steel IS 2062 E250 (Fe 410)', short: 'Mild steel', E: 200e9, G: 76.9e9, rho: 7850, alpha: 12e-6,
    byD: [[19.999, 410e6, 250e6], [40, 410e6, 240e6], [1e9, 410e6, 230e6]], basis: 'IS 2062 E250 minimums (yield 250 / 240 / 230 MPa below 20, 20–40, above 40 mm)' }
};
const MAT_ALIAS = { SS420QT700: 'SS420' };
function matKey(k) { return MATS[k] ? k : MAT_ALIAS[k] || 'SS420'; }
// plain (cloneable) material record for one bar diameter
function matFor(k, dmm) {
  const key = matKey(k), m = MATS[key], row = m.byD.find(r => dmm <= r[0]) || m.byD[m.byD.length - 1];
  const o = { key, name: m.name, short: m.short, E: m.E, G: m.G, rho: m.rho, alpha: m.alpha, Sut: row[1], Sy: row[2], basis: m.basis, stock: dmm, q1: !!m.q1 };
  if (m.Sf) { o.Sf = m.Sf; o.Nf = m.Nf; }
  return o;
}
const SeBase = m => m.Sf || 0.5 * Math.min(m.Sut, 1400e6);   // rotating-beam fatigue strength before Marin factors
function matNotes(M) {
  const m = M.mat, out = [];
  if (m.Sf) {
    const h = m.Nf / (60 * M.N);
    out.push({ row: null, t: `${m.short} has no fatigue endurance limit. Shaft safety factors use its fatigue strength of ${Math.round(m.Sf / 1e6)} MPa at 5×10⁸ cycles, which the shaft reaches after about ${h >= 100 ? Math.round(h / 10) * 10 : Math.round(h)} h at ${M.N} r/min${h < M.inp.life ? `, before the ${M.inp.life} h bearing life target. For long duty, raise the minimum shaft safety factor or use a steel shaft` : ''}.` });
    out.push({ row: null, t: `Bearing seats on an aluminium shaft wear and fret, and aluminium expands about twice as much as bearing steel with temperature, so the seat fit changes as the motor warms up. Check the fits over the operating temperature range, or fit hardened steel sleeves at the seats.` });
  }
  return out;
}

function interp(xs, ys, x) {
  if (x <= xs[0]) return ys[0];
  for (let i = 1; i < xs.length; i++) if (x <= xs[i]) { const t = (x - xs[i-1]) / (xs[i] - xs[i-1]); return ys[i-1] + t * (ys[i] - ys[i-1]); }
  return ys[ys.length - 1];
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function stdBore(dmm) { let b = BORES[0]; for (const x of BORES) if (x <= dmm + 1e-9) b = x; return b; }
function rowAt(series, bore) { const r = CAT[series].rows.find(r => r[1] === bore); return r || null; }

/* --------------- defaults derived from the three main inputs --------------- */
function defaults(dmm, Lmm, N) {
  const bore = stdBore(dmm), r62 = rowAt('62', bore) || rowAt('62', 10);
  const B = r62[3];
  const E = Math.round(Math.min(2.1 * dmm, 0.18 * Lmm));
  const cN = Math.round(Math.min(0.6 * dmm, 0.06 * Lmm));
  const sh = Math.max(3, 0.15 * dmm);
  let Ls = Math.min(4.5 * dmm, 0.4 * Lmm);
  let avail = Lmm - E - Ls - cN - 2 * B - 2 * sh;
  if (avail < 0.4 * dmm) { Ls = Math.max(0.5 * dmm, Ls - (0.4 * dmm - avail)); avail = Lmm - E - Ls - cN - 2 * B - 2 * sh; }
  const cEW = avail >= 3.4 * dmm ? 1.5 * dmm : Math.max(0, (avail - 0.4 * dmm) / 2);
  return {
    d: dmm, L: Lmm, N, E, cNDE: cN, cEW: Math.round(cEW), Ls: Math.round(Ls), Dr: Math.round(3.4 * dmm),
    xr: Math.round((E + (Lmm - cN)) / 2), mr: null, mAtt: null, T: null, TRV: 20,
    drive: 'coupling', Fc: null, Dp: Math.round(3.5 * dmm), Fcustom: 0, Fax: 0, vertical: false,
    G: 2.5, ump: true, Bpk: 0.8, ecc: 10, kred: 0.3, gap: null,
    life: 50000, rel: 90, SM: 20, seal: '2Z', clr: 'C3', nu: 30, kpre: 0.005, kpreMax: 0.02,
    kh: Math.round(200 * dmm / 40), mat: 'SS420', Kf: 1.6, Kfs: 1.4, SFt: 2.0, slopeBall: 3.4, slopeRoller: 3.0,
    airFrac: 10, s0min: 1.5, nMax: 5, core: 'auto', same: false
  };
}

/* --------------- model: geometry, masses, loads --------------- */
function makeModel(inpRaw) {
  const raw = clean(inpRaw);
  const inp = Object.assign(defaults(inpRaw.d, inpRaw.L, inpRaw.N), raw);
  const mm = 1e-3, d = inp.d * mm, L = inp.L * mm, N = inp.N, w = 2 * PI * N / 60;
  const bore = stdBore(inp.d);
  const r62 = rowAt('62', bore), B = r62[3] * mm, Dref = r62[2] * mm;
  const E = inp.E * mm, Ls = Math.max(inp.Ls, 1) * mm, xr = inp.xr * mm;
  let Dr = inp.Dr * mm;
  const xs1 = Math.max(E, xr - Ls / 2), xs2 = Math.min(L - inp.cNDE * mm, xr + Ls / 2);
  const sh = Math.max(3, 0.15 * inp.d) * mm;
  const xmin = E + B / 2 + sh, xmax = L - inp.cNDE * mm - B / 2;
  const kLo = xs1 - inp.cEW * mm - B / 2, kHi = xs2 + inp.cEW * mm + B / 2;
  const notes = [];
  const mrGiven = raw.mr != null, DrGiven = raw.Dr != null;
  // core outside diameter follows from an entered core mass (lamination density 7650 kg/m³, stacking factor 0.95)
  if (mrGiven && !DrGiven && xs2 - xs1 > 0) Dr = Math.sqrt(4 * Math.max(0, inp.mr) / (7650 * PI * (xs2 - xs1) * 0.95) + d * d);
  const mrEst = 7650 * PI / 4 * (Dr * Dr - d * d) * (xs2 - xs1) * 0.95;
  const mr = mrGiven ? Math.max(0, inp.mr) : Math.max(0, mrEst);
  const mAttEst = 7850 * PI / 4 * ((2.2 * d) ** 2 - d * d) * E * 0.6;
  const mAtt = inp.mAtt != null ? inp.mAtt : mAttEst;
  const Test = inp.TRV * 1000 * PI / 4 * Dr * Dr * (xs2 - xs1);
  const T = inp.T != null ? inp.T : Test;
  const Dp = inp.Dp * mm, Ft = Dp > 0 ? 2 * T / Dp : 0;
  const drive = { coupling: [0.1, 'Flexible coupling: radial reaction ≈ 0.1 × tangential force'],
    vbelt: [2.5, 'V-belt: belt pull ≈ 2.5 × tangential force'], tbelt: [1.3, 'Toothed belt: pull ≈ 1.3 × tangential force'],
    gear: [1 / Math.cos(20 * PI / 180), 'Spur gear (20°): radial resultant = Ft / cos 20°'], none: [0, 'No external radial load'],
    custom: [0, 'User-defined radial load'] }[inp.drive] || [0.1, ''];
  const FextEst = inp.drive === 'custom' ? inp.Fcustom : drive[0] * Ft;
  const FcGiven = inp.Fc != null && isFinite(inp.Fc);
  const Fext = FcGiven ? Math.max(0, inp.Fc) : FextEst;
  const gapmm = inp.gap != null ? inp.gap : 0.2 + 2 * Math.sqrt(Dr * (xs2 - xs1));
  const gap = gapmm * mm;
  const km = inp.ump && mr > 0 ? inp.kred * PI * Dr * (xs2 - xs1) * (inp.Bpk ** 2 / 2) / (2 * MU0 * gap) : 0;
  const Fump0 = km * (inp.ecc / 100) * gap;
  const eG = inp.G / 1000 / Math.max(w, 1e-9);           // permissible residual specific unbalance (m)
  const Fub = mr * eG * w * w, FubA = mAtt * eG * w * w;
  const mat = matFor(inp.mat, inp.stockD || inp.d);
  const Wtot = (mat.rho * PI / 4 * d * d * L + mr + mAtt) * g0;
  return {
    inp, d, L, N, w, bore, B, Dref, E, Ls: xs2 - xs1, Dr, xr, xs1, xs2, xmin, xmax, kLo, kHi, sh,
    mr, mrEst, mrGiven, DrGiven, mAtt, T, Test, Ft, Fext, FextEst, FcGiven, driveNote: FcGiven ? 'entered load on coupling' : drive[1], gap, gapmm, km, Fump0, Fub, FubA, eG,
    Ehs: mat.E, Gs: mat.G, rho: mat.rho, kh: inp.kh * 1e6, mat, Wtot, notes,
    xload: E / 2, Nreq: N * (1 + inp.SM / 100), yAllow: inp.airFrac / 100 * gap,
    sMin: Math.max(B + 2 * mm, Math.min(Math.max(1.5 * Dref, 2 * d), 0.3 * L))
  };
}
function clean(o) {
  const r = {};
  for (const k in o) { const v = o[k]; if (v === '' || v === undefined || (typeof v === 'number' && !isFinite(v))) continue; r[k] = v; }
  return r;
}

/* --------------- banded symmetric linear algebra (half bandwidth 3) --------------- */
const BW = 3, W = BW + 1;
function bandAdd(A, i0, m) { for (let a = 0; a < 4; a++) for (let b = a; b < 4; b++) A[(i0 + a) * W + (b - a)] += m[a * 4 + b]; }
function bandMul(A, n, x, y) {
  for (let i = 0; i < n; i++) {
    let s = A[i * W] * x[i];
    for (let k = 1; k <= BW && i + k < n; k++) s += A[i * W + k] * x[i + k];
    for (let k = 1; k <= BW && i - k >= 0; k++) s += A[(i - k) * W + k] * x[i - k];
    y[i] = s;
  }
  return y;
}
function chol(A0, n) {
  const A = Float64Array.from(A0);
  for (let i = 0; i < n; i++) {
    let s = A[i * W];
    for (let k = Math.max(0, i - BW); k < i; k++) { const u = A[k * W + (i - k)]; s -= u * u; }
    if (!(s > 0)) return null;
    const dii = Math.sqrt(s); A[i * W] = dii;
    for (let j = i + 1; j <= Math.min(n - 1, i + BW); j++) {
      let t = A[i * W + (j - i)];
      for (let k = Math.max(0, j - BW); k < i; k++) t -= A[k * W + (i - k)] * A[k * W + (j - k)];
      A[i * W + (j - i)] = t / dii;
    }
  }
  return A;
}
function cholSolve(U, n, b) {
  const y = new Float64Array(n);
  for (let i = 0; i < n; i++) { let s = b[i]; for (let k = Math.max(0, i - BW); k < i; k++) s -= U[k * W + (i - k)] * y[k]; y[i] = s / U[i * W]; }
  for (let i = n - 1; i >= 0; i--) { let s = y[i]; for (let j = i + 1; j <= Math.min(n - 1, i + BW); j++) s -= U[i * W + (j - i)] * y[j]; y[i] = s / U[i * W]; }
  return y;
}
const dot = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };

// lowest nm eigenpairs of K φ = λ M φ by inverse iteration with M-orthogonal deflation
function eigs(U, M, n, nm) {
  const modes = [], lams = [], tmp = new Float64Array(n);
  for (let m = 0; m < nm; m++) {
    let x = new Float64Array(n);
    for (let i = 0; i < n; i += 2) x[i] = Math.sin((m + 1) * PI * (i + 1) / (n + 1)) + 0.01 * ((i * 7919) % 13) / 13;
    let lam = 0;
    for (let it = 0; it < 200; it++) {
      const y = bandMul(M, n, x, new Float64Array(n));
      const z = cholSolve(U, n, y);
      for (const p of modes) { const c = dot(p, bandMul(M, n, z, tmp)); for (let i = 0; i < n; i++) z[i] -= c * p[i]; }
      const Mz = bandMul(M, n, z, new Float64Array(n));
      const den = dot(z, Mz), num = dot(z, y);
      const ln = num / den, s = 1 / Math.sqrt(den);
      for (let i = 0; i < n; i++) x[i] = z[i] * s;
      if (it > 3 && Math.abs(ln - lam) < 1e-10 * Math.abs(ln)) { lam = ln; break; }
      lam = ln;
    }
    modes.push(x); lams.push(lam);
  }
  return { lams, modes };
}

/* --------------- finite element rotor model --------------- */
function buildMesh(M, pos, hmax) {
  const pts = [0, M.L, M.xload, M.E, M.xs1, M.xs2, ...(M.xF != null ? [M.xF] : []), ...pos, ...(M.segs ? M.segs.map(g => g.x1) : [])].filter(v => v >= 0 && v <= M.L).sort((a, b) => a - b);
  const key = [];
  for (const p of pts) if (!key.length || p - key[key.length - 1] > 1e-6) key.push(p);
  const x = [key[0]];
  for (let i = 1; i < key.length; i++) {
    const a = key[i - 1], b = key[i], ns = Math.max(1, Math.ceil((b - a) / hmax - 1e-9));
    for (let k = 1; k <= ns; k++) x.push(a + (b - a) * k / ns);
  }
  const near = v => { let bi = 0, bd = 1e9; for (let i = 0; i < x.length; i++) { const dd = Math.abs(x[i] - v); if (dd < bd) { bd = dd; bi = i; } } return bi; };
  return { x, near };
}

function feModel(M, pos, kb, opt) {
  opt = opt || {};
  const { x, near } = buildMesh(M, pos, opt.h || M.L / 40);
  const nn = x.length, n = 2 * nn, ne = nn - 1;
  const d = M.d, kap = 0.886, dAt = M.dAt || (() => d);
  let EI = M.Ehs * PI * d ** 4 / 64;
  const vert = M.inp.vertical;
  const Ka = new Float64Array(n * W), Ma = new Float64Array(n * W);
  const fG = new Float64Array(n), fX = new Float64Array(n), fU = new Float64Array(n), fB = new Float64Array(n);
  const els = [];
  const mStack = M.Ls > 0 ? M.mr / M.Ls : 0, kfStack = M.Ls > 0 ? -M.km / M.Ls : 0;
  for (let e = 0; e < ne; e++) {
    const l = x[e + 1] - x[e], xm = (x[e] + x[e + 1]) / 2, inS = xm > M.xs1 && xm < M.xs2;
    const de = dAt(xm), A = PI * de * de / 4, I = PI * de ** 4 / 64; EI = M.Ehs * I;
    const JStack = mStack * (M.Dr * M.Dr + de * de) / 16;
    const mpl = M.rho * A + (inS ? mStack : 0), J = M.rho * I + (inS ? JStack : 0), kf = inS ? kfStack : 0;
    const phi = 12 * EI / (kap * M.Gs * A * l * l), c = EI / ((1 + phi) * l ** 3), l2 = l * l;
    const ke = [12*c, 6*l*c, -12*c, 6*l*c, 6*l*c, (4+phi)*l2*c, -6*l*c, (2-phi)*l2*c, -12*c, -6*l*c, 12*c, -6*l*c, 6*l*c, (2-phi)*l2*c, -6*l*c, (4+phi)*l2*c];
    const cm = l / 420, base = [156, 22*l, 54, -13*l, 22*l, 4*l2, 13*l, -3*l2, 54, 13*l, 156, -22*l, -13*l, -3*l2, -22*l, 4*l2];
    const cr = J / (30 * l), rot = [36, 3*l, -36, 3*l, 3*l, 4*l2, -3*l, -l2, -36, -3*l, 36, -3*l, 3*l, -l2, -3*l, 4*l2];
    const kk = ke.map((v, i) => v + kf * cm * base[i]);
    const me = base.map((v, i) => mpl * cm * v + cr * rot[i]);
    bandAdd(Ka, 2 * e, kk); bandAdd(Ma, 2 * e, me);
    const q = (qq, f) => { f[2*e] += qq * l / 2; f[2*e+1] += qq * l2 / 12; f[2*e+2] += qq * l / 2; f[2*e+3] -= qq * l2 / 12; };
    const qG = vert ? 0 : mpl * g0, qU = inS && M.Ls > 0 ? M.Fump0 / M.Ls : 0, qB = inS && M.Ls > 0 ? M.Fub / M.Ls : 0;
    q(qG, fG); q(qU, fU); q(qB, fB);
    els.push({ l, kk, qG, qU, qB, x0: x[e] });
  }
  // attached mass (coupling / pulley) at load point
  const iL = near(M.xload);
  Ma[2 * iL * W] += M.mAtt;
  Ma[(2 * iL + 1) * W] += M.mAtt * (3 * (1.1 * dAt(M.xload)) ** 2 + M.E ** 2) / 12;
  if (!vert) fG[2 * iL] += M.mAtt * g0;
  fX[2 * (M.xF != null ? near(M.xF) : iL)] += M.Fext; fB[2 * iL] += M.FubA;
  // bearings (radial springs)
  const bn = pos.map(p => near(p));
  bn.forEach((i, k) => { Ka[2 * i * W] += kb[k]; });
  const U = chol(Ka, n);
  if (!U) return { unstable: true, x, bn };
  const res = { x, bn, n, nn, els, EI, U, Ka, Ma, iL };
  res.uG = cholSolve(U, n, fG); res.uX = cholSolve(U, n, fX); res.uU = cholSolve(U, n, fU); res.uB = cholSolve(U, n, fB);
  const ev = eigs(U, Ma, n, opt.modes || 1);
  res.lams = ev.lams; res.modes = ev.modes;
  res.w1 = Math.sqrt(Math.max(ev.lams[0], 0));
  return res;
}

// element internal moments for a displacement vector (abs value at each node)
function nodeMoments(F, u, qKey) {
  const Mn = new Float64Array(F.nn);
  F.els.forEach((el, e) => {
    const ue = [u[2*e], u[2*e+1], u[2*e+2], u[2*e+3]], q = el[qKey] || 0, l = el.l;
    const f = [0, 0, 0, 0];
    for (let a = 0; a < 4; a++) { let s = 0; for (let b = 0; b < 4; b++) s += el.kk[a * 4 + b] * ue[b]; f[a] = s; }
    f[1] -= q * l * l / 12; f[3] += q * l * l / 12;
    Mn[e] = Math.max(Mn[e], Math.abs(f[1])); Mn[e + 1] = Math.max(Mn[e + 1], Math.abs(f[3]));
  });
  return Mn;
}

/* --------------- bearing stiffness (Palmgren) --------------- */
function bearingK(row, type, Fr, Fa) {
  const d = row[1], D = row[2], B = row[3], dm = (d + D) / 2, C = row[4] * 1000;
  const F = Math.max(Fr, 0.5 * (Fa || 0), 0.01 * C);
  if (type === 'DGBB') {
    const Dw = 0.3 * (D - d), Z = Math.max(7, Math.floor(PI * dm / (1.6 * Dw)));
    const Q = 5 * F / Z, del = 4.36e-4 * Math.pow(Q, 2 / 3) / Math.cbrt(Dw);
    return 1.5 * F / del * 1e3;
  }
  const Dw = 0.25 * (D - d), l = 0.6 * B, Z = Math.max(8, Math.floor(PI * dm / (1.3 * Dw)));
  const Q = 4.6 * F / Z, del = 7.68e-5 * Math.pow(Q, 0.9) / Math.pow(l, 0.8);
  return F / (0.9 * del) * 1e3;
}

/* --------------- bearing rating checks --------------- */
function checkBearing(M, series, row, Fr, Fa, theta, maxB) {
  const S = CAT[series], ball = S.type === 'DGBB', inp = M.inp, N = M.N;
  const C = row[4] * 1000, C0 = row[5] * 1000, nRef = row[7], dm = (row[1] + row[2]) / 2;
  const nLim = ball ? row[8] * SEAL[inp.seal].f : row[8];
  let P = Fr, X = 1, Y = 0, e = null;
  if (ball) {
    const tb = EY[inp.clr] || EY.CN, r = (row[10] || S.f0) * Fa / C0;
    e = interp(EY.r, tb.e, r); const Yt = interp(EY.r, tb.Y, r);
    if (Fa > 0 && (Fr <= 0 || Fa / Fr > e)) { X = tb.X; Y = Yt; P = X * Fr + Y * Fa; }
  }
  P = Math.max(P, 1);
  const p = ball ? 3 : 10 / 3, a1 = A1[inp.rel] || 1;
  const L10h = a1 * 1e6 / (60 * N) * Math.pow(C / P, p);
  const P0 = ball ? Math.max(0.6 * Fr + 0.5 * Fa, Fr) : Fr, s0 = C0 / Math.max(P0, 1);
  const nAllow = ball ? nLim : Math.min(nLim, nRef);
  const Frm = 1000 * (ball ? S.kr * Math.pow(inp.nu * N / 1000, 2 / 3) * (dm / 100) ** 2
                            : S.kr * (6 + 4 * N / nRef) * (dm / 100) ** 2);
  const Feff = ball ? Fr + Fa : Fr;
  const thAllow = (ball ? inp.slopeBall : inp.slopeRoller) / 60 * PI / 180;
  const A = N * dm;
  const ok = { life: L10h >= inp.life, speed: N <= nAllow, s0: s0 >= inp.s0min, minLoad: Feff >= Frm, slope: theta <= thAllow };
  if (maxB != null && isFinite(maxB)) ok.fit = row[3] <= maxB + 1e-9;
  const fails = Object.keys(ok).filter(k => !ok[k]);
  const hard = fails.filter(k => !(M.ignoreSpeed && k === 'speed'));
  const sfx = ball ? (SEAL[inp.seal].sfx + (inp.clr === 'C3' ? '/C3' : '')) : (inp.clr === 'C3' ? '/C3' : '');
  return { series, type: S.type, desig: row[0], full: 'SKF ' + row[0] + sfx, d: row[1], D: row[2], B: row[3], C, C0, Pu: row[6] * 1000,
    nRef, nLim, nAllow, mass: row[9], Fr, Fa, P, X, Y, e, L10h, s0, Frm, Feff, theta, thAllow, A, ok, fails, pass: hard.length === 0, row };
}

const PREF = { loc: ['62', '63', '60'], spring: ['62', '63', '60'], float: ['62', '63', '60', 'NU2', 'NU3'], crb: ['NU2', 'NU3'] };
function pickAt(M, role, Fr, Fa, theta, bore, maxB) {
  const tried = [];
  for (const s of PREF[role]) {
    const row = rowAt(s, bore); if (!row) continue;
    const c = checkBearing(M, s, row, Fr, Fa, theta, maxB); tried.push(c);
    if (c.pass) return { chosen: c, tried };
  }
  return { chosen: null, tried };
}

// choose bearing arrangement for given radial loads & slopes
function selectArrangement(M, R, th, bores, maxBs) {
  const n = R.length, inp = M.inp;
  bores = bores || R.map(() => M.bore); maxBs = maxBs || R.map(() => Infinity);
  const bore = bores[0];
  const FaExt = inp.Fax + (inp.vertical ? M.Wtot : 0);
  const bOut = Math.min(bores[0], bores[n - 1]), rOut = rowAt('62', bOut), kMin = Math.min(inp.kpre * bOut * 1000, rOut ? rOut[4] * 10 : Infinity), kMax = inp.kpreMax * Math.max(bores[0], bores[n - 1]) * 1000;
  const configs = [];
  const roleSets = [
    { name: 'A', roles: R.map((_, i) => i === 0 ? 'loc' : i === n - 1 ? 'spring' : 'float'), spring: true,
      text: 'DE bearing locating, NDE bearing axially free with wave-spring preload' },
    { name: 'A2', roles: R.map((_, i) => i === n - 1 ? 'loc' : i === 0 ? 'spring' : 'float'), spring: true,
      text: 'NDE bearing locating, DE bearing axially free with wave-spring preload' },
    { name: 'B', roles: R.map((_, i) => i === 0 ? 'crb' : i === n - 1 ? 'loc' : 'float'), spring: false,
      text: 'NU cylindrical roller bearing at DE (non-locating), NDE ball bearing locating' },
    { name: 'C', roles: R.map((_, i) => i === n - 1 ? 'crb' : i === 0 ? 'loc' : 'float'), spring: false,
      text: 'DE ball bearing locating, NU cylindrical roller bearing at NDE (non-locating)' }
  ];
  for (const rs of roleSets) {
    let Fpre = rs.spring ? kMin : 0, picks = null;
    for (let it = 0; it < 4; it++) {
      picks = rs.roles.map((role, i) => {
        const Fa = role === 'loc' ? FaExt + Fpre : role === 'spring' ? Fpre : 0;
        return pickAt(M, role, R[i], Fa, th[i], bores[i], maxBs[i]);
      });
      if (!rs.spring) break;
      let need = 0;
      rs.roles.forEach((role, i) => {
        if (role !== 'loc' && role !== 'spring') return;
        const c = picks[i].chosen || picks[i].tried[0];
        if (c) need = Math.max(need, c.Frm - c.Fr);
      });
      const nF = clamp(Math.ceil(need * 1.1 / 10) * 10, kMin, kMax);
      if (nF <= Fpre + 1e-6) break;
      Fpre = nF;
    }
    if (inp.same && bores.every(b => b === bores[0])) {   // force one identical bearing size at every position
      const cands = PREF.float.filter(s => rs.roles.every(r => PREF[r].includes(s)));
      let best = null;
      for (const s of cands) {
        const row = rowAt(s, bore); if (!row) continue;
        const cs = rs.roles.map((role, i) => checkBearing(M, s, row, R[i], role === 'loc' ? FaExt + Fpre : role === 'spring' ? Fpre : 0, th[i], maxBs[i]));
        if (cs.every(c => c.pass)) { best = cs; break; }
      }
      picks = picks.map((p, i) => ({ chosen: best ? best[i] : null, tried: p.tried }));
    }
    const ok = picks.every(p => p.chosen);
    configs.push({ name: rs.name, text: rs.text, roles: rs.roles, Fpre: rs.spring ? Fpre : 0, picks, ok,
      nFail: picks.filter(p => !p.chosen).length });
  }
  const good = configs.find(c => c.ok);
  return good || configs.slice().sort((a, b) => a.nFail - b.nFail)[0];
}

/* --------------- evaluate one placement --------------- */
function evaluate(M, posIn, opt) {
  opt = opt || {};
  const pos = posIn.slice().sort((a, b) => a - b), n = pos.length, inp = M.inp;
  const bores = pos.map(p => M.boreAt ? M.boreAt(p) : M.bore), maxBs = pos.map(p => M.maxBAt ? M.maxBAt(p) : Infinity);
  const r62 = b => rowAt('62', b) || rowAt('62', clamp(b, 10, 100));
  let kb = pos.map((p, k) => 1 / (1 / bearingK(r62(bores[k]), 'DGBB', M.Wtot / n, 0) + 1 / M.kh));
  let F, R, th, sel, prevSig = '';
  for (let it = 0; it < 5; it++) {
    F = feModel(M, pos, kb, opt);
    if (F.unstable) return { pos, feasible: false, unstable: true, obj: 100, fails: ['Magnetic pull exceeds shaft + bearing stiffness (unstable)'] };
    const r1 = Math.sqrt(Math.max(F.lams[0], 0)) * 60 / (2 * PI);
    const rr = M.N / r1, DAF = rr < 0.98 ? 1 / (1 - rr * rr) : 25;
    F.Nc1 = r1; F.DAF = DAF;
    R = F.bn.map((i, k) => kb[k] * (Math.abs(F.uG[2*i]) + Math.abs(F.uX[2*i]) + Math.abs(F.uU[2*i]) + DAF * Math.abs(F.uB[2*i])));
    th = F.bn.map(i => Math.abs(F.uG[2*i+1]) + Math.abs(F.uX[2*i+1]) + Math.abs(F.uU[2*i+1]) + DAF * Math.abs(F.uB[2*i+1]));
    sel = selectArrangement(M, R, th, bores, maxBs);
    const sig = sel.name + sel.picks.map(p => p.chosen ? p.chosen.desig : '-').join(',') + R.map(r => Math.round(r / 5)).join(',');
    const kbNew = sel.picks.map((p, k) => {
      const c = p.chosen || p.tried[0];
      const row = c ? c.row : r62(bores[k]), type = c ? c.type : 'DGBB';
      const Fa = c ? c.Fa : 0;
      return 1 / (1 / bearingK(row, type, R[k], Fa) + 1 / M.kh);
    });
    const dk = Math.max(...kbNew.map((v, k) => Math.abs(v - kb[k]) / kb[k]));
    kb = kbNew;
    if (sig === prevSig && dk < 0.05) break;
    prevSig = sig;
  }
  // final pass with converged stiffness
  F = feModel(M, pos, kb, opt);
  if (F.unstable) return { pos, feasible: false, unstable: true, obj: 100, fails: ['Magnetic pull exceeds shaft + bearing stiffness (unstable)'] };
  const Nc1 = Math.sqrt(Math.max(F.lams[0], 0)) * 60 / (2 * PI);
  const rr = M.N / Nc1, DAF = rr < 0.98 ? 1 / (1 - rr * rr) : 25;
  R = F.bn.map((i, k) => kb[k] * (Math.abs(F.uG[2*i]) + Math.abs(F.uX[2*i]) + Math.abs(F.uU[2*i]) + DAF * Math.abs(F.uB[2*i])));
  th = F.bn.map(i => Math.abs(F.uG[2*i+1]) + Math.abs(F.uX[2*i+1]) + Math.abs(F.uU[2*i+1]) + DAF * Math.abs(F.uB[2*i+1]));
  sel = selectArrangement(M, R, th, bores, maxBs);
  // deflection at the rotor core (air gap) and anywhere
  const ytot = i => Math.abs(F.uG[2*i]) + Math.abs(F.uX[2*i]) + Math.abs(F.uU[2*i]) + DAF * Math.abs(F.uB[2*i]);
  let yCore = 0, yMax = 0;
  for (let i = 0; i < F.nn; i++) { const y = ytot(i); if (y > yMax) yMax = y; if (F.x[i] >= M.xs1 - 1e-9 && F.x[i] <= M.xs2 + 1e-9 && y > yCore) yCore = y; }
  // shaft fatigue (DE-Goodman) — fully reversed bending from all lateral loads, steady torque on DE side
  const MG = nodeMoments(F, F.uG, 'qG'), MX = nodeMoments(F, F.uX, null), MU = nodeMoments(F, F.uU, 'qU'), MB = nodeMoments(F, F.uB, 'qB');
  const Sut = M.mat.Sut, Sy = M.mat.Sy;
  const ka = 4.51 * Math.pow(Sut / 1e6, -0.265);
  const SeAt = dmm => ka * (dmm <= 51 ? 1.24 * Math.pow(dmm, -0.107) : 1.51 * Math.pow(dmm, -0.157)) * SeBase(M.mat);
  let SFmin = 1e9, SFx = 0, SYmin = 1e9, Mmax = 0;
  const Mtot = new Float64Array(F.nn), node = [];
  for (let i = 0; i < F.nn; i++) {
    const x = F.x[i], Mi = MG[i] + MX[i] + MU[i] + DAF * MB[i]; Mtot[i] = Mi; if (Mi > Mmax) Mmax = Mi;
    const T = x <= M.xs1 ? M.T : x >= M.xs2 ? 0 : M.T * (M.xs2 - x) / (M.xs2 - M.xs1);
    const nc = M.notchAt ? M.notchAt(x) : { d: M.d, Kf: inp.Kf, Kfs: inp.Kfs, Kt: null };
    const dl = nc.d, z = PI * dl ** 3 / 16, Se = SeAt(dl * 1000);
    const inv = (2 * nc.Kf * Mi / Se + Math.sqrt(3) * nc.Kfs * T / Sut) / z;
    const SF = inv > 0 ? 1 / inv : 1e9;
    const sv = Math.sqrt((2 * nc.Kf * Mi / z) ** 2 + 3 * (nc.Kfs * T / z) ** 2), SY = sv > 0 ? Sy / sv : 1e9;
    if (SF < SFmin) { SFmin = SF; SFx = x; } if (SY < SYmin) SYmin = SY;
    if (opt.detail) {   // diameter needed here for the target safety factor (fatigue and yield)
      let dr = dl;
      for (let k = 0; k < 4; k++) dr = Math.cbrt(16 * inp.SFt / PI * (2 * nc.Kf * Mi / SeAt(dr * 1000) + Math.sqrt(3) * nc.Kfs * T / Sut));
      const dy = Math.cbrt(inp.SFt / Sy * Math.sqrt((32 * nc.Kf * Mi / PI) ** 2 + 3 * (16 * nc.Kfs * T / PI) ** 2));
      node.push({ x, M: Mi, T, d: dl, Kt: nc.Kt, Ktt: nc.Ktt, Kf: nc.Kf, Kfs: nc.Kfs, SF: Math.min(SF, SY), dReq: Math.max(dr, dy), why: nc.why });
    }
  }
  // constraints
  const fails = [];
  const cCrit = (M.Nreq - Nc1) / M.Nreq;
  const thAllow = sel.picks.map(p => { const c = p.chosen || p.tried[0]; return c ? c.thAllow : inp.slopeBall / 60 * PI / 180; });
  const cSlope = Math.max(...th.map((t, i) => t / thAllow[i] - 1));
  const cDefl = yCore / M.yAllow - 1;
  const cFat = (inp.SFt - Math.min(SFmin, SYmin)) / inp.SFt;
  if (cCrit > 0) fails.push('crit');
  if (cSlope > 0) fails.push('slope');
  if (cDefl > 0) fails.push('defl');
  if (cFat > 0) fails.push('fatigue');
  if (!sel.ok) fails.push('bearing');
  // geometry
  let gPen = 0;
  if (!M.stepped) {
    for (let i = 1; i < n; i++) { const s = pos[i] - pos[i - 1]; if (s < M.sMin) gPen += (M.sMin - s) / M.sMin; }
    const deSide = pos.filter(p => p <= M.kLo + 1e-9).length, ndeSide = pos.filter(p => p >= M.kHi - 1e-9).length;
    if (!opt.allowCore && pos.some(p => p > M.kLo + 1e-9 && p < M.kHi - 1e-9)) gPen += 1;
    if (!deSide || !ndeSide) gPen += 1;
  }
  if (gPen > 0) fails.push('geometry');
  const lifes = sel.picks.map(p => p.chosen ? p.chosen.L10h : (p.tried[0] ? p.tried[0].L10h : 1));
  const eW = 1.1, Lsys = Math.pow(lifes.reduce((s, L) => s + Math.pow(Math.max(L, 1), -eW), 0), -1 / eW);
  const feasible = fails.length === 0;
  // objective
  const sCrit = clamp((Nc1 / M.Nreq - 1) / 0.5, -2, 1);
  const sLife = clamp(Math.log10(Lsys / inp.life), -2, 1);
  const sDefl = clamp(1 - yCore / M.yAllow, -2, 1);
  const sSlope = clamp(-cSlope, -2, 1);
  const sFat = clamp(Math.min(SFmin, SYmin) / inp.SFt - 1, -2, 1);
  const sizeP = sel.picks.reduce((s, p, k) => s + (p.chosen ? (p.chosen.D / r62(bores[k])[2] - 1) : 0.5), 0) / n;
  const J = 0.35 * sCrit + 0.30 * sLife + 0.15 * sDefl + 0.10 * sSlope + 0.10 * sFat - 0.10 * sizeP;
  const pen = 4 * Math.max(0, cCrit) + 2 * Math.max(0, cSlope) + 2 * Math.max(0, cDefl) + 2 * Math.max(0, cFat)
    + (sel.ok ? 0 : 1 + 0.5 * sel.nFail + 0.5 * Math.max(0, -sLife)) + 3 * gPen;
  const obj = feasible ? -J : 10 + pen;
  const out = { pos, n, feasible, obj, J, fails, Nc1, DAF, R, th, kb, sel, yCore, yMax, SFmin, SFx, SYmin, Mmax, Lsys, lifes,
    cCrit, cSlope, cDefl, cFat, parts: { sCrit, sLife, sDefl, sSlope, sFat, sizeP } };
  if (opt.detail) out.F = F, out.Mtot = Mtot, out.MG = MG, out.node = node, out.bores = bores;
  return out;
}

/* --------------- placement search --------------- */
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

function regions(M, allowCore) {
  const R = { de: [M.xmin, Math.max(M.xmin, M.kLo)], nde: [Math.min(M.xmax, M.kHi), M.xmax] };
  if (R.nde[0] > R.nde[1]) R.nde = [M.xmax, M.xmax];
  if (allowCore) R.core = [Math.max(M.xs1 + M.B, R.de[1] + M.sMin * 0.5), Math.min(M.xs2 - M.B, R.nde[0] - M.sMin * 0.5)];
  return R;
}
function topologies(M, n, allowCore) {
  const R = regions(M, allowCore), out = [];
  const fits = (r, k) => k === 0 || (r && r[1] - r[0] >= (k - 1) * M.sMin * 0.999 && r[1] >= r[0]);
  for (let a = 1; a < n; a++) for (let b = 1; a + b <= n; b++) {
    const c = n - a - b;
    if (c > 0 && !allowCore) continue;
    if (c > 0 && (!R.core || R.core[1] < R.core[0])) continue;
    if (!fits(R.de, a) || !fits(R.nde, b) || !fits(R.core, c)) continue;
    out.push({ a, b, c });
  }
  return { R, list: out };
}
function mapPos(R, t, u) {
  const out = []; let k = 0;
  const put = (r, cnt) => { const us = u.slice(k, k + cnt).sort((p, q) => p - q); k += cnt; us.forEach(v => out.push(r[0] + (r[1] - r[0]) * v)); };
  put(R.de, t.a); if (t.c) put(R.core, t.c); put(R.nde, t.b);
  return out;
}

function toU(R, t, pos) {   // positions -> u vector for a topology (null if they do not fit it)
  const de = pos.filter(p => p <= R.de[1] + 1e-9), nde = pos.filter(p => p >= R.nde[0] - 1e-9);
  const core = pos.filter(p => p > R.de[1] + 1e-9 && p < R.nde[0] - 1e-9);
  if (de.length !== t.a || nde.length !== t.b || core.length !== t.c) return null;
  const f = (r, v) => r[1] - r[0] < 1e-9 ? 0 : clamp((v - r[0]) / (r[1] - r[0]), 0, 1);
  return [...de.map(v => f(R.de, v)), ...(t.c ? core.map(v => f(R.core, v)) : []), ...nde.map(v => f(R.nde, v))];
}
function optimiseN(M, n, allowCore, cb, budget, extra) {
  extra = extra || {};
  const { R, list: all } = topologies(M, n, allowCore);
  const list = extra.onlyCore ? all.filter(t => t.c > 0) : all;
  const trace = []; let best = null, evals = 0, grid = null;
  const maxEv = budget || 700;
  const evalU = (t, u) => {
    evals++;
    const ev = evaluate(M, mapPos(R, t, u), { allowCore });
    if (!best || ev.obj < best.obj) { best = ev; best.topo = t; trace.push({ i: evals, obj: ev.obj, feas: ev.feasible, pos: ev.pos.map(p => p * 1000), Nc1: ev.Nc1, Lsys: ev.Lsys, n }); }
    return ev;
  };
  const f = (t, u) => evalU(t, u).obj;
  for (const t of list) {
    const dim = t.a + t.b + t.c;
    const fixedDE = R.de[1] - R.de[0] < 1e-6, fixedNDE = R.nde[1] - R.nde[0] < 1e-6;
    let starts = [];
    for (const p of extra.starts || []) { const u = toU(R, t, p); if (u) starts.push(u); }
    if (dim === 2) {
      const ng = fixedDE || fixedNDE ? 41 : 23;
      const g1 = fixedDE ? [0] : Array.from({ length: ng }, (_, i) => i / (ng - 1));
      const g2 = fixedNDE ? [0] : Array.from({ length: ng }, (_, i) => i / (ng - 1));
      const Z = []; let bu = null, bo = 1e9;
      for (const a of g1) {
        const row = [];
        for (const b of g2) { const ev = evalU(t, [a, b]); row.push([+ev.obj.toFixed(4), ev.feasible ? 1 : 0, Math.round(ev.Nc1 || 0), Math.round(ev.Lsys || 0), ev.fails.join(' ')]); if (ev.obj < bo) { bo = ev.obj; bu = [a, b]; } }
        Z.push(row);
      }
      if (n === 2) grid = { u1: g1, u2: g2, Z, R };
      starts.unshift(bu);
      if (cb) cb({ stage: 'grid', n, evals });
    } else {
      const r = rng(12345 + n * 7 + t.a * 3 + t.c);
      starts.push(Array(dim).fill(0).map((_, i) => (i + 0.5) / dim));
      starts.push(Array(dim).fill(0).map((_, i) => i < t.a ? 1 - 0.3 * i / Math.max(1, t.a) : 0.3 * (i - t.a) / Math.max(1, dim - t.a)));
      starts.push(Array(dim).fill(0).map(() => r()));
    }
    // compass / pattern search: move each bearing back and forth, halve the step when no move helps
    for (const s0 of starts) {
      let u = s0.slice(), fu = f(t, u), step = dim === 2 ? 1 / 22 : 0.2;
      const stepMin = 0.004, lim = evals + maxEv / Math.max(1, starts.length);
      while (step > stepMin && evals < lim) {
        let moved = false;
        for (let i = 0; i < dim; i++) for (const sgn of [1, -1]) {
          const v = u.slice(); v[i] = clamp(v[i] + sgn * step, 0, 1);
          if (v[i] === u[i]) continue;
          const fv = f(t, v);
          if (fv < fu - 1e-9) {
            const v2 = v.slice(); v2[i] = clamp(v2[i] + sgn * step, 0, 1);   // pattern move: keep going while it helps
            const f2 = v2[i] !== v[i] ? f(t, v2) : 1e9;
            if (f2 < fv) { u = v2; fu = f2; } else { u = v; fu = fv; }
            moved = true;
          }
        }
        if (!moved) step /= 2;
      }
      if (cb) cb({ stage: 'search', n, evals });
    }
  }
  return { n, best, trace, evals, grid, topologies: list, allowCore };
}

// position of largest first-mode amplitude, away from existing bearings and inside allowed zones
function antinode(M, ev, allowCore) {
  const F = feModel(M, ev.pos, ev.kb, { h: M.L / 80 });
  if (F.unstable) return null;
  const ph = F.modes[0]; let bx = null, bv = -1;
  for (let i = 0; i < F.nn; i++) {
    const x = F.x[i];
    if (x < M.xmin || x > M.xmax) continue;
    if (!allowCore && x > M.kLo && x < M.kHi) continue;
    if (ev.pos.some(p => Math.abs(p - x) < M.sMin)) continue;
    const v = Math.abs(ph[2 * i]); if (v > bv) { bv = v; bx = x; }
  }
  return bx;
}

function speedLimits(M) {   // largest bore in each series whose allowable speed covers N
  const out = [];
  for (const s of ['60', '62', '63', 'NU2', 'NU3']) {
    const S = CAT[s];
    const ok = S.rows.filter(r => M.N <= (S.type === 'DGBB' ? r[8] * SEAL[M.inp.seal].f : Math.min(r[7], r[8])));
    if (ok.length) { const r = ok[ok.length - 1]; out.push({ series: s, desig: r[0], bore: r[1] }); }
  }
  return out;
}

function run(inp, cb) {
  const t0 = Date.now();
  const M = makeModel(inp);
  const out = { model: summariseModel(M), perN: [], warnings: matNotes(M) };
  if (M.inp.d < BORES[0]) {   // nothing in the catalogue tables fits a seat this small
    out.boreIssue = { d: M.inp.d, min: BORES[0] }; out.ms = Date.now() - t0; return out;
  }
  const geomOK = G => G.xmax - G.xmin >= G.sMin * 0.999 && G.xmin <= G.kLo + 1e-9 && G.kHi <= G.xmax + 1e-9;
  if (!geomOK(M)) {   // two bearings and the core cannot fit: find the shortest length that works
    let Lmin = null;
    for (let L2 = Math.ceil(M.L * 1000) + 1; L2 <= Math.max(3000, 40 * M.inp.d); L2++) {
      if (geomOK(makeModel(Object.assign({}, inp, { L: L2 })))) { Lmin = L2; break; }
    }
    out.geomIssue = { L: M.L * 1000, Lmin, bore: M.bore, B: M.B * 1000 };
    out.ms = Date.now() - t0;
    return out;
  }
  const nMax = Math.max(2, Math.min(6, M.inp.nMax));
  // speed pre-check: is any catalogue bearing at this bore rated for N?
  const lims = speedLimits(M);
  const boreOK = ['62', '63', '60', 'NU2', 'NU3'].some(s => { const r = rowAt(s, M.bore); return r && M.N <= (CAT[s].type === 'DGBB' ? r[8] * SEAL[M.inp.seal].f : Math.min(r[7], r[8])); });
  if (!boreOK) { M.ignoreSpeed = true; out.speedIssue = { bore: M.bore, N: M.N, seal: M.inp.seal, lims }; }
  const passes = M.inp.core === 'always' ? [true] : M.inp.core === 'never' ? [false] : [false, true];
  const bestBy = {};
  let rec = null;
  outer:
  for (const allowCore of passes) {
    let prev = null;
    for (let n = 2; n <= nMax; n++) {
      if (allowCore && n === 2 && passes.length === 2) { prev = bestBy[2] && bestBy[2].best; continue; }
      const starts = [];
      if (prev) { const x = antinode(M, prev, allowCore); if (x != null) starts.push([...prev.pos, x].sort((a, b) => a - b)); }
      if (bestBy[n]) starts.push(bestBy[n].best.pos);
      const onlyCore = allowCore && passes.length === 2;
      const r = optimiseN(M, n, allowCore, p => cb && cb(Object.assign({ allowCore }, p)), n === 2 ? 700 : 900, { starts, onlyCore });
      let use = r;
      if (bestBy[n] && (!r.best || bestBy[n].best.obj <= r.best.obj)) use = Object.assign({}, bestBy[n], { evals: bestBy[n].evals + r.evals });
      if (!use.best) continue;
      bestBy[n] = use; prev = use.best;
      const b = use.best;
      const rowRec = { n, allowCore: use.allowCore, feasible: b.feasible, obj: b.obj, fails: b.fails, Nc1: b.Nc1, Lsys: b.Lsys,
        yCore: b.yCore * 1e6, pos: b.pos.map(p => p * 1000), evals: use.evals, topo: b.topo,
        bearings: b.sel.picks.map(p => p.chosen ? p.chosen.desig : null) };
      const ix = out.perN.findIndex(p => p.n === n);
      if (ix >= 0) out.perN[ix] = rowRec; else out.perN.push(rowRec);
      if (b.feasible) { rec = use; break outer; }
    }
  }
  if (!rec) {
    const ns = Object.keys(bestBy).map(Number).sort((a, b) => bestBy[a].best.obj - bestBy[b].best.obj);
    if (ns.length) rec = bestBy[ns[0]];
  }
  out.traces = Object.keys(bestBy).map(k => ({ n: +k, trace: bestBy[k].trace }));
  out.grid2 = bestBy[2] && bestBy[2].grid ? gridOut(bestBy[2].grid) : null;
  if (rec) {
    const fin = evaluate(M, rec.best.pos, { allowCore: rec.allowCore, detail: true, h: M.L / 120, modes: 3 });
    out.result = detail(M, fin, rec);
    if (M.ignoreSpeed) { out.result.feasible = false; if (!out.result.fails.includes('speed')) out.result.fails.push('speed'); }
  }
  // alternative: smallest shaft diameter that keeps a two-bearing layout
  if (!out.result || !out.result.feasible || out.result.n > 2) {
    const base = M.inp;
    for (let dd = Math.ceil((base.d + 0.01) / 5) * 5; dd <= Math.min(110, base.d * 1.8); dd += 5) {
      const alt = Object.assign({}, base, { d: dd, Dr: M.Dr * 1000, mr: M.mr, mAtt: M.mAtt, T: M.T, kh: base.kh * dd / base.d, gap: M.gapmm });
      const M2 = makeModel(alt);
      if (M.ignoreSpeed) M2.ignoreSpeed = true;
      const r2 = optimiseN(M2, 2, false, null, 300);
      if (cb) cb({ stage: 'alt', d: dd });
      if (r2.best && r2.best.feasible && !M2.ignoreSpeed) {
        out.alt = { d: dd, bore: M2.bore, pos: r2.best.pos.map(p => p * 1000), Nc1: r2.best.Nc1, bearings: r2.best.sel.picks.map(p => p.chosen.full) };
        break;
      }
    }
  }
  out.ms = Date.now() - t0;
  return out;
}

function summariseModel(M) {
  return { inp: M.inp, bore: M.bore, E: M.E * 1e3, Ls: M.Ls * 1e3, Dr: M.Dr * 1e3, xs1: M.xs1 * 1e3, xs2: M.xs2 * 1e3,
    xmin: M.xmin * 1e3, xmax: M.xmax * 1e3, kLo: M.kLo * 1e3, kHi: M.kHi * 1e3, mr: M.mr, mrEst: M.mrEst, mrGiven: M.mrGiven, DrGiven: M.DrGiven, mAtt: M.mAtt, Emod: M.Ehs, rho: M.rho,
    T: M.T, Test: M.Test, Ft: M.Ft, Fext: M.Fext, FextEst: M.FextEst, FcGiven: M.FcGiven, driveNote: M.driveNote, gapmm: M.gapmm, km: M.km, Fump0: M.Fump0,
    Fub: M.Fub, FubA: M.FubA, Nreq: M.Nreq, yAllow: M.yAllow * 1e6, Wtot: M.Wtot, sMin: M.sMin * 1e3, kh: M.kh,
    xload: M.xload * 1e3, mat: M.mat, L: M.L * 1e3, d: M.d * 1e3, N: M.N, Ppow: M.T * M.w / 1000 };
}

function detail(M, ev, rec) {
  const F = ev.F, DAF = ev.DAF;
  const comb = i => Math.abs(F.uG[2*i]) + Math.abs(F.uX[2*i]) + Math.abs(F.uU[2*i]) + DAF * Math.abs(F.uB[2*i]);
  const xs = Array.from(F.x, v => v * 1000);
  const defl = xs.map((_, i) => comb(i) * 1e6);       // µm
  const modes = F.modes.map(ph => { const v = []; for (let i = 0; i < F.nn; i++) v.push(ph[2*i]); const mx = Math.max(...v.map(Math.abs)) || 1; const sg = v[Math.round(v.length / 2)] < 0 ? -1 : 1; return v.map(a => sg * a / mx); });
  const freqs = F.lams.map(l => Math.sqrt(Math.max(l, 0)) * 60 / (2 * PI));
  const moment = Array.from(ev.Mtot);
  // undamped critical speed map: vary support stiffness, all bearings equal
  const ks = [], map = [[], [], []];
  for (let j = 0; j <= 28; j++) {
    const k = Math.pow(10, 6 + 4 * j / 28); ks.push(k);
    const Fk = feModel(M, ev.pos, ev.pos.map(() => k), { h: M.L / 60, modes: 3 });
    if (Fk.unstable) { map.forEach(m => m.push(null)); continue; }
    Fk.lams.forEach((l, m) => map[m].push(Math.sqrt(Math.max(l, 0)) * 60 / (2 * PI)));
  }
  const kAvg = ev.kb.reduce((s, v) => s + v, 0) / ev.kb.length;
  const F0 = feModel(Object.assign({}, M, { km: 0, Fump0: 0 }), ev.pos, ev.kb, { h: M.L / 120 });
  const Nc1noUMP = F0.unstable ? null : Math.sqrt(Math.max(F0.lams[0], 0)) * 60 / (2 * PI);
  const sel = ev.sel;
  const bearings = ev.pos.map((p, i) => {
    const pk = sel.picks[i], c = pk.chosen;
    return { x: p * 1000, fromNDE: (M.L - p) * 1000, role: sel.roles[i], chosen: c && strip(c), tried: pk.tried.map(strip),
      R: ev.R[i], th: ev.th[i], k: ev.kb[i] };
  });
  const regions = regionLoads(M, ev, defl), cap = capacity(M, ev);
  return { regions, cap, n: ev.n, feasible: ev.feasible, fails: ev.fails, pos: ev.pos.map(p => p * 1000), arrangement: sel.text, config: sel.name,
    Fpre: sel.Fpre, Nc1: ev.Nc1, Nc1noUMP, freqs, DAF, yCore: ev.yCore * 1e6, yMax: ev.yMax * 1e6, SFmin: ev.SFmin, SFx: ev.SFx * 1000,
    SYmin: ev.SYmin, Mmax: ev.Mmax, Lsys: ev.Lsys, bearings, xs, defl, modes, moment, ks, map, kAvg, parts: ev.parts, J: ev.J,
    trace: rec.trace, grid: rec.grid ? gridOut(rec.grid) : null, allowCore: rec.allowCore, cCrit: ev.cCrit, cSlope: ev.cSlope };
}
// load checks for a fixed design (bearings and stiffness frozen): used for capacity limits
function fixedCheck(M, pos, kb, picks) {
  const inp = M.inp, F = feModel(M, pos, kb, { h: M.L / 100 });
  if (F.unstable) return { pass: false, fails: [{ k: 'crit' }] };
  const Nc1 = Math.sqrt(Math.max(F.lams[0], 0)) * 60 / (2 * PI), rr = M.N / Nc1, DAF = rr < 0.98 ? 1 / (1 - rr * rr) : 25;
  const comb = (i, o) => Math.abs(F.uG[2*i+o]) + Math.abs(F.uX[2*i+o]) + Math.abs(F.uU[2*i+o]) + DAF * Math.abs(F.uB[2*i+o]);
  const R = F.bn.map((i, k) => kb[k] * comb(i, 0)), th = F.bn.map(i => comb(i, 1));
  const fails = [];
  if (Nc1 < M.Nreq) fails.push({ k: 'crit', v: Nc1 });
  let yCore = 0; for (let i = 0; i < F.nn; i++) if (F.x[i] >= M.xs1 - 1e-9 && F.x[i] <= M.xs2 + 1e-9) yCore = Math.max(yCore, comb(i, 0));
  if (M.xs2 > M.xs1 && yCore > M.yAllow) fails.push({ k: 'defl' });
  const MG = nodeMoments(F, F.uG, 'qG'), MX = nodeMoments(F, F.uX, null), MU = nodeMoments(F, F.uU, 'qU'), MB = nodeMoments(F, F.uB, 'qB');
  const Sut = M.mat.Sut, Sy = M.mat.Sy, ka = 4.51 * Math.pow(Sut / 1e6, -0.265);
  const SeAt = dmm => ka * (dmm <= 51 ? 1.24 * Math.pow(dmm, -0.107) : 1.51 * Math.pow(dmm, -0.157)) * SeBase(M.mat);
  let worst = null;
  for (let i = 0; i < F.nn; i++) {
    const x = F.x[i], Mi = MG[i] + MX[i] + MU[i] + DAF * MB[i];
    const T = x <= M.xs1 ? M.T : x >= M.xs2 ? 0 : M.T * (M.xs2 - x) / (M.xs2 - M.xs1);
    const nc = M.notchAt ? M.notchAt(x) : { d: M.d, Kf: inp.Kf, Kfs: inp.Kfs, why: '' };
    const z = PI * nc.d ** 3 / 16, inv = (2 * nc.Kf * Mi / SeAt(nc.d * 1000) + Math.sqrt(3) * nc.Kfs * T / Sut) / z;
    const sv = Math.sqrt((2 * nc.Kf * Mi / z) ** 2 + 3 * (nc.Kfs * T / z) ** 2);
    const SF = Math.min(inv > 0 ? 1 / inv : 1e9, sv > 0 ? Sy / sv : 1e9);
    if (!worst || SF < worst.SF) worst = { SF, x, why: nc.why || '' };
  }
  if (worst && worst.SF < inp.SFt) fails.push({ k: 'fatigue', x: worst.x * 1000, why: worst.why });
  picks.forEach((c, i) => {
    if (!c || !c.row) return;
    const ch = checkBearing(M, c.series, c.row, R[i], c.Fa, th[i]);
    for (const f of ['life', 's0', 'slope']) if (!ch.ok[f]) fails.push({ k: f, i });
  });
  return { pass: fails.length === 0, fails, Nc1 };
}

// largest drive-end radial force (at shoulder, middle, tip) and attached mass the finished design can take
function capacity(M, ev) {
  const picks = ev.sel.picks.map(p => p.chosen || p.tried[0]), pos = ev.pos, kb = ev.kb;
  const solve = (mk, hi0) => {
    const c0 = fixedCheck(mk(0), pos, kb, picks);
    if (!c0.pass) return { max: 0, gov: c0.fails };
    let lo = 0, hi = hi0, c;
    while ((c = fixedCheck(mk(hi), pos, kb, picks)).pass) { lo = hi; hi *= 2; if (hi > 2e6) return { max: Infinity, gov: [] }; }
    for (let k = 0; k < 24; k++) { const mid = (lo + hi) / 2; if (fixedCheck(mk(mid), pos, kb, picks).pass) lo = mid; else hi = mid; }
    return { max: lo, gov: fixedCheck(mk(hi), pos, kb, picks).fails };
  };
  const pts = M.E > 1e-6 ? [['At the shoulder', M.E], ['Middle of the extension', M.E / 2], ['At the shaft tip', 0]] : [['At the drive-end tip', 0]];
  return {
    assumedF: M.Fext, assumedMass: M.mAtt, E: M.E * 1000,
    force: pts.map(([name, x]) => Object.assign({ name, x: x * 1000 }, solve(f => Object.assign({}, M, { Fext: f, xF: x }), 500))),
    mass: solve(m => Object.assign({}, M, { mAtt: m, FubA: m * M.eG * M.w * M.w }), 5)
  };
}

// transverse loads carried by each unsupported region: overhangs beyond the outer bearings and spans between bearings
function regionLoads(M, ev, defl) {
  const F = ev.F, DAF = ev.DAF, pos = ev.pos, n = pos.length, out = [];
  const dAt = M.dAt || (() => M.d), vert = M.inp.vertical;
  const regs = [['Drive-end overhang', 0, pos[0], 'oh', 0]];
  for (let i = 1; i < n; i++) regs.push([`Span ${i}, between bearings`, pos[i - 1], pos[i], 'sp', null]);
  regs.push(['Non-drive-end overhang', pos[n - 1], M.L, 'oh', n - 1]);
  for (const [name, a, b, kind, bi] of regs) {
    if (b - a < 1e-6) continue;
    let shaft = 0, core = 0, ump = 0, unb = 0;
    F.els.forEach(el => {
      const xm = el.x0 + el.l / 2; if (xm < a || xm > b) return;
      const ws = vert ? 0 : M.rho * PI / 4 * dAt(xm) ** 2 * g0 * el.l;
      shaft += ws; core += Math.max(0, el.qG * el.l - ws); ump += el.qU * el.l; unb += el.qB * el.l * DAF;
    });
    let att = 0, drive = 0;
    if (M.xload >= a - 1e-9 && M.xload <= b + 1e-9) { att = vert ? 0 : M.mAtt * g0; drive = M.Fext; unb += M.FubA * DAF; }
    let Mmax = 0, ymax = 0;
    F.x.forEach((x, i) => { if (x >= a - 1e-9 && x <= b + 1e-9) { Mmax = Math.max(Mmax, ev.Mtot[i]); ymax = Math.max(ymax, defl[i]); } });
    const tip = kind === 'oh' ? defl[bi === 0 ? 0 : F.nn - 1] : null;
    out.push({ name, kind, a: a * 1000, b: b * 1000, L: (b - a) * 1000, shaft, core, att, drive, ump, unb,
      total: shaft + core + att + drive + ump + unb, M: kind === 'oh' ? ev.Mtot[F.bn[bi]] : Mmax, ymax, tip });
  }
  return out;
}

function gridOut(g) {
  return { x1: g.u1.map(u => (g.R.de[0] + (g.R.de[1] - g.R.de[0]) * u) * 1000), x2: g.u2.map(u => (g.R.nde[0] + (g.R.nde[1] - g.R.nde[0]) * u) * 1000), Z: g.Z };
}
function strip(c) { const o = Object.assign({}, c); delete o.row; return o; }

/* =============== stepped shafts =============== */
// Peterson shoulder-fillet curve fits Kt = A (r/d)^b, by D/d (bending and torsion)
const KTB = [[1.00,1,0],[1.01,0.91938,-0.17032],[1.02,0.96048,-0.17711],[1.03,0.98061,-0.18381],[1.05,0.98137,-0.19653],[1.07,0.97527,-0.20958],
  [1.10,0.95120,-0.23757],[1.20,0.97098,-0.21796],[1.50,0.93836,-0.25759],[2.00,0.90879,-0.28598],[3.00,0.89334,-0.30860],[6.00,0.87868,-0.33243]];
const KTT = [[1.00,1,0],[1.09,0.90337,-0.12692],[1.20,0.83425,-0.21649],[1.33,0.84897,-0.23161],[2.00,0.86331,-0.23865]];
function ktFit(tab, Dd, rd) {
  rd = clamp(rd, 0.002, 0.3); Dd = clamp(Dd, 1, tab[tab.length - 1][0]);
  let i = 1; while (i < tab.length - 1 && Dd > tab[i][0]) i++;
  const a = tab[i - 1], b = tab[i], t = (Dd - a[0]) / (b[0] - a[0]);
  const k0 = a[1] * Math.pow(rd, a[2]), k1 = b[1] * Math.pow(rd, b[2]);
  return Math.max(1, k0 + t * (k1 - k0));
}
// Neuber notch sensitivity (Kuhn–Hardrath constants for steel)
function qNotch(rmm, Sut, tors, mat) {
  if (mat && mat.q1) return 1;   // aluminium: full notch sensitivity, Kf = Kt (conservative)
  const S = Math.min(Sut / 6.894757e6, 240);
  const sa = tors ? 0.190 - 2.51e-3 * S + 1.35e-5 * S * S - 2.67e-8 * S ** 3 : 0.246 - 3.08e-3 * S + 1.51e-5 * S * S - 2.67e-8 * S ** 3;
  return 1 / (1 + Math.max(sa, 0.005) / Math.sqrt(Math.max(rmm, 0.05) / 25.4));
}
const ROLES = { coupling: 'Drive end (coupling)', plain: 'Plain / shoulder', seat: 'Bearing seat', core: 'Rotor core seat' };

function makeSteppedModel(inpRaw) {
  const mm = 1e-3;
  let x = 0;
  const S = (inpRaw.segs || []).filter(g => +g.L > 0 && +g.d > 0).map((g, i) => {
    const o = { row: i + 1, role: ROLES[g.role] ? g.role : 'plain', d: +g.d, L: +g.L, r: g.r === '' || g.r == null ? 1 : +g.r, key: !!g.key, x0: x, x1: x + +g.L };
    x += +g.L; return o;
  });
  if (!S.length) throw new Error('Enter at least one shaft step.');
  const Lmm = x;
  S.forEach(g => { g.bore = g.role === 'seat' ? stdBore(g.d) : null; g.dm = g.role === 'seat' ? g.bore : g.d; });
  const cores = S.filter(g => g.role === 'core');
  let E = 0; for (const g of S) { if (g.role === 'coupling') E = g.x1; else break; }
  const dCore = cores.length ? Math.max(...cores.map(g => g.d)) : Math.max(...S.map(g => g.d));
  const c0 = cores.length ? Math.min(...cores.map(g => g.x0)) : 0, c1 = cores.length ? Math.max(...cores.map(g => g.x1)) : 0;
  const seats = S.filter(g => g.role === 'seat');
  const raw = clean(inpRaw);
  const pseudo = Object.assign({}, raw, { d: dCore, L: Lmm, E: E, Ls: c1 - c0, xr: (c0 + c1) / 2, cEW: 0, cNDE: 0, stockD: Math.max(...S.map(g => g.d)) });
  delete pseudo.segs;
  if (!cores.length) pseudo.mr = 0;
  if (raw.kh == null) pseudo.kh = Math.round(200 * (seats.length ? seats.reduce((a, g) => a + g.bore, 0) / seats.length : dCore) / 40);
  const M = makeModel(pseudo);
  M.stepped = true;
  M.segs = S.map(g => Object.assign({}, g, { x0: g.x0 * mm, x1: g.x1 * mm }));
  if (!cores.length) { M.xs1 = M.xs2 = 0; M.Ls = 0; M.km = 0; M.Fump0 = 0; M.Fub = 0; }
  else { M.xs1 = c0 * mm; M.xs2 = c1 * mm; M.Ls = (c1 - c0) * mm; }
  M.xload = E > 0 ? E * mm / 2 : 0;
  const segAt = xx => { for (const g of M.segs) if (xx >= g.x0 - 1e-12 && xx < g.x1 - 1e-12) return g; return M.segs[M.segs.length - 1]; };
  M.dAt = xx => segAt(xx).dm * mm;
  M.seats = M.segs.filter(g => g.role === 'seat');
  M.boreAt = xx => { const g = segAt(xx); return g.role === 'seat' ? g.bore : stdBore(g.dm); };
  M.maxBAt = xx => { const g = segAt(xx); return g.role === 'seat' ? g.L : Infinity; };
  M.bore = seats.length ? seats[0].bore : stdBore(dCore);
  M.Wtot = (M.segs.reduce((a, g) => a + M.rho * PI / 4 * (g.dm * mm) ** 2 * g.L * mm, 0) + M.mr + M.mAtt) * g0;
  const Sut = M.mat.Sut, inp = M.inp;
  // stress raisers: shoulder fillets at every step, end-milled keyseats on keyed steps
  M.notchAt = xx => {
    const eps = 1e-7, a = segAt(Math.max(0, xx - eps)), b = segAt(Math.min(M.L - 1e-9, xx + eps));
    let d = Math.min(a.dm, b.dm), Kt = 1, Ktt = 1, r = 1, why = '';
    if (a !== b && Math.abs(a.dm - b.dm) > 1e-9) {
      const sm = a.dm < b.dm ? a : b, D = Math.max(a.dm, b.dm);
      r = sm.r; Kt = 1.15 * ktFit(KTB, D / d, r / d); Ktt = ktFit(KTT, D / d, r / d);
      why = `shoulder Ø${fmtN(D)}/Ø${fmtN(d)}, r ${fmtN(r)}`;
    }
    for (const g of [a, b]) if (g.key && 2.14 > Kt) { Kt = 2.14; Ktt = Math.max(Ktt, 3.0); r = 0.02 * g.dm; d = Math.min(d, g.dm); why = 'keyseat'; }
    const Kf = 1 + qNotch(r, Sut, false, M.mat) * (Kt - 1), Kfs = 1 + qNotch(r, Sut, true, M.mat) * (Ktt - 1);
    return { d: d * mm, Kt, Ktt, Kf, Kfs, why };
  };
  M.notes = [];
  return M;
}
function fmtN(v) { return Math.round(v * 10) / 10; }

function combos(arr, k) {
  const out = [];
  const rec = (st, acc) => { if (acc.length === k) { out.push(acc.slice()); return; } for (let i = st; i < arr.length; i++) { acc.push(arr[i]); rec(i + 1, acc); acc.pop(); } };
  rec(0, []); return out;
}
function seatWindow(M, g) {
  const r = rowAt('62', g.bore) || rowAt('60', g.bore), B = (r ? r[3] : 10) * 1e-3;
  const a = g.x0 + B / 2, b = g.x1 - B / 2;
  return a <= b ? [a, b] : [(g.x0 + g.x1) / 2, (g.x0 + g.x1) / 2];
}

function runStepped(inp, cb) {
  const t0 = Date.now();
  const M = makeSteppedModel(inp);
  const out = { stepped: true, model: summariseModel(M), perN: [], warnings: matNotes(M), segs: M.segs.map(g => ({ row: g.row, role: g.role, d: g.d, L: g.L, r: g.r, key: g.key, x0: g.x0 * 1000, x1: g.x1 * 1000, bore: g.bore })) };
  // input checks that do not need analysis
  M.segs.forEach((g, i) => {
    if (g.role !== 'seat') return;
    if (g.d > 104.999) out.warnings.push({ row: g.row, t: `Seat Ø${g.d} is above the 100 mm largest bore in the catalogue tables. It is analysed as Ø100.` });
    else if (Math.abs(g.d - g.bore) > 1e-6) out.warnings.push({ row: g.row, t: `Seat Ø${g.d} is not a standard bearing bore. It is analysed as Ø${g.bore} (machine the seat to Ø${g.bore} k5/m5) or change it to the next size up.` });
    const left = M.segs.slice(0, i).map(s => s.dm), right = M.segs.slice(i + 1).map(s => s.dm);
    const okL = !left.length || Math.max(...left) <= g.bore + 1e-9, okR = !right.length || Math.max(...right) <= g.bore + 1e-9;
    if (!okL && !okR) out.warnings.push({ row: g.row, t: `A bearing on seat ${g.row} cannot be slid on from either end: larger steps block both sides. Make the steps on one side no larger than Ø${g.bore}, or plan a split design.` });
    const nb = [M.segs[i - 1], M.segs[i + 1]].filter(Boolean);
    if (!nb.some(s => s.dm > g.bore + 1e-9)) out.warnings.push({ row: g.row, t: `Seat ${g.row} has no shoulder on either side to locate the bearing. Add a shoulder, or use a circlip or locknut.` });
  });
  const seats = M.seats;
  const small = seats.filter(g => g.d < BORES[0]);
  if (small.length) { out.seatIssue = `Bearing seat${small.length > 1 ? 's' : ''} at step ${small.map(g => g.row).join(', ')} ${small.length > 1 ? 'are' : 'is'} below Ø${BORES[0]} mm, the smallest bore in the SKF tables used here (SKF 623). Make bearing seats at least Ø${BORES[0]} mm.`; out.ms = Date.now() - t0; return out; }
  if (seats.length < 2) { out.seatIssue = 'Mark at least two steps as bearing seats.'; out.ms = Date.now() - t0; return out; }
  if (M.Ls > 0 && (!seats.some(g => g.x1 <= M.xs1 + 1e-9) || !seats.some(g => g.x0 >= M.xs2 - 1e-9))) {
    out.seatIssue = 'The rotor core needs at least one bearing seat on each side of it.'; out.ms = Date.now() - t0; return out;
  }
  const lims = speedLimits(M);
  const badSpeed = seats.filter(g => !['62', '63', '60', 'NU2', 'NU3'].some(sr => { const r = rowAt(sr, g.bore); return r && M.N <= (CAT[sr].type === 'DGBB' ? r[8] * SEAL[M.inp.seal].f : Math.min(r[7], r[8])); }));
  if (badSpeed.length) { M.ignoreSpeed = true; out.speedIssue = { seats: badSpeed.map(g => g.row), bores: badSpeed.map(g => g.bore), N: M.N, seal: M.inp.seal, lims }; }
  const nMax = Math.max(2, Math.min(seats.length, M.inp.nMax || 5));
  let rec = null, bestAll = null;
  const trace = []; let evals = 0;
  for (let k = 2; k <= nMax; k++) {
    let bestK = null;
    for (const sub of combos(seats, k)) {
      if (M.Ls > 0 && (!sub.some(g => g.x1 <= M.xs1 + 1e-9) || !sub.some(g => g.x0 >= M.xs2 - 1e-9))) continue;
      const win = sub.map(g => seatWindow(M, g));
      const posOf = u => win.map((w, i) => w[0] + (w[1] - w[0]) * u[i]);
      let best = null;
      const f = u => { evals++; const ev = evaluate(M, posOf(u), {}); if (!best || ev.obj < best.obj) { best = ev; best.seatsUsed = sub.map(g => g.row); } if (!bestAll || ev.obj < bestAll.obj) { bestAll = ev; trace.push({ i: evals, obj: ev.obj, Nc1: ev.Nc1, n: k }); } return ev.obj; };
      const dim = k, free = win.map(w => w[1] - w[0] > 1e-6);
      // coarse grid over the movable seats, then back-and-forth pattern search inside each seat
      const g1 = free[0] ? [0, 0.25, 0.5, 0.75, 1] : [0.5];
      let u = Array(dim).fill(0.5), fu = 1e9;
      if (dim === 2) { const g2 = free[1] ? [0, 0.25, 0.5, 0.75, 1] : [0.5]; for (const a of g1) for (const b of g2) { const o = f([a, b]); if (o < fu) { fu = o; u = [a, b]; } } }
      else fu = f(u);
      let step = 0.25;
      while (step > 0.01 && evals < 4000) {
        let moved = false;
        for (let i = 0; i < dim; i++) { if (!free[i]) continue; for (const sg of [1, -1]) { const v = u.slice(); v[i] = clamp(v[i] + sg * step, 0, 1); if (v[i] === u[i]) continue; const fv = f(v); if (fv < fu - 1e-9) { u = v; fu = fv; moved = true; } } }
        if (!moved) step /= 2;
      }
      if (best && (!bestK || best.obj < bestK.obj)) bestK = best;
      if (cb) cb({ stage: 'search', n: k, evals });
    }
    if (!bestK) continue;
    out.perN.push({ n: k, feasible: bestK.feasible, obj: bestK.obj, fails: bestK.fails, Nc1: bestK.Nc1, Lsys: bestK.Lsys, yCore: bestK.yCore * 1e6,
      pos: bestK.pos.map(p => p * 1000), seats: bestK.seatsUsed, evals, bearings: bestK.sel.picks.map(p => p.chosen ? p.chosen.desig : null) });
    if (bestK.feasible) { rec = bestK; break; }
  }
  if (!rec) rec = bestAll;
  out.traces = [{ n: 0, trace }];
  if (rec) {
    const fin = evaluate(M, rec.pos, { detail: true, h: M.L / 160, modes: 3 });
    out.result = detail(M, fin, { trace, grid: null, allowCore: false });
    out.result.seatsUsed = rec.seatsUsed;
    if (M.ignoreSpeed) { out.result.feasible = false; if (!out.result.fails.includes('speed')) out.result.fails.push('speed'); }
    // per-step strength summary
    out.result.steps = M.segs.map(g => {
      const ns = fin.node.filter(n => n.x >= g.x0 - 1e-9 && n.x <= g.x1 + 1e-9 && Math.abs(n.d * 1000 - g.dm) < 1e-6);
      const w = ns.reduce((a, n) => (!a || n.SF < a.SF ? n : a), null);
      const dReq = ns.length ? Math.max(...ns.map(n => n.dReq * 1000)) : 0;
      return { row: g.row, role: g.role, d: g.d, dm: g.dm, L: g.L, SF: w ? w.SF : null, x: w ? w.x * 1000 : null, M: w ? w.M : 0, T: w ? w.T : 0,
        Kt: w ? w.Kt : 1, Kf: w ? w.Kf : 1, why: w ? w.why : '', dReq };
    });
    // stiffness suggestion: scale every non-seat step until the critical speed passes with this layout
    if (out.result.fails.some(f => f === 'crit' || f === 'defl')) {
      let ok = null;
      for (const fct of [1.05, 1.1, 1.15, 1.2, 1.3, 1.4, 1.5, 1.6]) {
        const segs2 = inp.segs.map(g => g.role === 'seat' ? g : Object.assign({}, g, { d: Math.ceil(+g.d * fct) }));
        const M2 = makeSteppedModel(Object.assign({}, inp, { segs: segs2, mr: M.mr, Dr: M.Dr * 1000, gap: M.gapmm, T: M.T, mAtt: M.mAtt }));
        const e2 = evaluate(M2, rec.pos, {});
        if (cb) cb({ stage: 'alt', d: Math.round((fct - 1) * 100) + '%' });
        if (!e2.fails.includes('crit') && !e2.fails.includes('defl')) { ok = { f: fct, segs: segs2.map(g => +g.d), Nc1: e2.Nc1 }; break; }
      }
      out.scaleSuggest = ok;
    }
  }
  out.ms = Date.now() - t0;
  return out;
}

const API = { matFor, matKey, SeBase, runStepped, makeSteppedModel, ktFit, qNotch, KTB, ROLES, speedLimits, CAT, BORES, SEAL, EY, MATS, defaults, makeModel, evaluate, feModel, run, stdBore, rowAt, bearingK, checkBearing, optimiseN };
if (typeof module !== 'undefined' && module.exports) module.exports = API;
root.BearingEngine = API;
// Web Worker entry
if (typeof importScripts === 'function' && typeof window === 'undefined') {
  root.onmessage = e => {
    try {
      let last = 0;
      const res = (e.data && e.data.mode === 'stepped' ? runStepped : run)(e.data, p => { const t = Date.now(); if (t - last > 120) { last = t; root.postMessage({ progress: p }); } });
      root.postMessage({ result: res });
    } catch (err) { root.postMessage({ error: String(err && err.stack || err) }); }
  };
}
})(typeof self !== 'undefined' ? self : this);
