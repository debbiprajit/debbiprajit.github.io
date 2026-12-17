# Motor shaft bearing selector

Web calculator that decides how many rolling bearings an electric motor shaft needs, where to place them, and which SKF bearing to use at each position.

Inputs: shaft diameter, shaft length, maximum speed (0–9000 r/min) and rotor core mass. Everything else has editable defaults under "Assumptions and limits".

How it works:
- Finite element (Timoshenko beam) model of the shaft with rotor core mass, coupling mass, bearing and housing stiffness, and unbalanced magnetic pull.
- Every trial layout is checked for first critical speed (with separation margin), rotor deflection against the air gap, bearing misalignment, shaft fatigue/yield (SS 420 by default) and ISO 281 bearing life, speed rating, static safety and minimum load from SKF catalogue data (60, 62, 63 series deep groove ball bearings from 3 mm bore, including 623–629, 608 and 609; NU 2 and NU 3 ECP cylindrical roller bearings).
- A grid plus pattern search moves the bearings back and forth to find the best layout; the smallest bearing count that passes every check is recommended.

Pages:
- `index.html` — uniform shaft selector: minimal inputs (diameter, length, speed, rotor core mass).
- `stepped.html` — stepped shaft designer: enter each step (coupling end, bearing seats, core seat, shoulders) with diameter, length, fillet radius and keyseat. The tool chooses which seats get bearings, selects SKF bearings and checks every shoulder and keyseat for fatigue (Peterson fillet factors raised 15 %, Neuber notch sensitivity), plus critical speed, deflection, bearing life and assembly (can each bearing be slid onto its seat).

Both pages have a Uniform / Stepped switch at the top of the calculator, and both report the loads on every unsupported region (overhangs and spans) plus the maximum radial load and attached mass the drive-end extension can take with the designed bearings.

Each page keeps the last three results in the browser (localStorage), with buttons to load their inputs again or download a PDF summary. `report.js` builds the PDF in the browser with jsPDF 2.5.1 and jsPDF-AutoTable 3.8.2, loaded from jsDelivr on first use.

`engine.js` is the shared calculation engine (also runs in a Web Worker). Default shaft material: SS 420 (EN 1.4021) +QT700.

Verify final selections with SKF Bearing Select and a detailed rotordynamic analysis before release.

Caching: each release bumps the `app-version` meta tag and the `?v=` query on `engine.js` and `report.js`. Open pages check for a newer version every five minutes and show a reload banner.

Inputs on both pages include the shaft material (SS 420 +QT700, aluminium 7075-T6 or mild steel IS 2062 E250, at specification minimum strength) and the radial load on the coupling, in N. If the coupling load is left blank, it is estimated from the drive type and torque.

Bearing catalogues (in order of preference): SKF (60, 62, 63 deep groove ball 3–100 mm; NU 2, NU 3 ECP cylindrical roller), NTN (62, 63 deep groove ball 10–120 mm, Electric Motor Handbook) and NSK (60, 62, 63 deep groove ball 10–120 mm; NU 2, 22, 3, 23 E cylindrical roller 20–120 mm, catalogue E1103 Part C). Each result also lists every other catalogue bearing that passes at the same position.

Stepped shaft page: enter only the steps (diameter, length, optional fillet and keyseat) and which steps carry the coupling and the rotor core. The tool finds which steps can take a bearing (catalogue bore, long enough, can be slid on from a shaft end), then chooses how many bearings, which steps and where along each step.
