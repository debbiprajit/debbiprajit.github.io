# Motor shaft bearing selector

Web calculator that decides how many rolling bearings an electric motor shaft needs, where to place them, and which SKF bearing to use at each position.

Inputs: shaft diameter, shaft length, maximum speed (0–9000 r/min) and rotor core mass. Everything else has editable defaults under "Assumptions and limits".

How it works:
- Finite element (Timoshenko beam) model of the shaft with rotor core mass, coupling mass, bearing and housing stiffness, and unbalanced magnetic pull.
- Every trial layout is checked for first critical speed (with separation margin), rotor deflection against the air gap, bearing misalignment, shaft fatigue/yield (SS 420 by default) and ISO 281 bearing life, speed rating, static safety and minimum load from SKF catalogue data (60, 62, 63 series deep groove ball bearings; NU 2 and NU 3 ECP cylindrical roller bearings).
- A grid plus pattern search moves the bearings back and forth to find the best layout; the smallest bearing count that passes every check is recommended.

Files: `index.html` (interface), `engine.js` (calculation engine, also runs in a Web Worker).

Verify final selections with SKF Bearing Select and a detailed rotordynamic analysis before release.
