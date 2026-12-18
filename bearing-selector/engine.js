/* Motor shaft bearing selector — calculation engine.
   Units inside: SI (m, N, kg, Pa, rad/s). Inputs/outputs in mm, N, rpm, h.
   Works in the browser (window / Web Worker) and in Node (module.exports). */
(function (root) {
'use strict';
const g0 = 9.81, MU0 = 4e-7 * Math.PI, PI = Math.PI;

/* ---------------- Bearing catalogues ----------------
   SKF rows (open bearings):
   [designation, d, D, B, C kN, C0 kN, Pu kN, reference speed, limiting speed, mass kg]
   60/62/63: SKF single row deep groove ball bearings (SKF Explorer where applicable).
   NU 2/3 ECP: SKF single row cylindrical roller bearings, product tables. */
const SKF = {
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
/* NTN: Electric Motor Handbook (NTN Americas, 2024), 6200 and 6300 series capacity tables.
   number, dynamic rating lbf, static rating lbf, grease limit open/ZZ/LLB r/min, oil limit r/min, LLU (contact seal) limit r/min.
   Ratings are converted to kN (1 lbf = 4.448222 N); boundary dimensions are the ISO ones (same as the NSK rows below). */
const NTN_DGBB = `
6200,1270,535,25000,30000,18000
6201,1510,620,22000,26000,16000
6202,1930,810,19000,23000,15000
6203,2380,1030,18000,21000,12000
6204,3190,1500,16000,18000,10000
6205,3480,1760,13000,15000,8900
6206,4840,2540,11000,13000,7300
6207,6380,3450,9800,11000,6300
6208,7300,4000,8700,10000,5600
6209,8090,4600,7800,9200,5200
6210,8760,5200,7100,8300,4700
6211,10790,6550,6400,7600,4200
6212,13030,8100,6000,7000,3800
6213,14270,9000,5500,6500,3600
6214,15510,9900,5100,6000,3400
6215,16520,11100,4800,5600,3200
6216,18090,11900,4500,5300,3000
6217,20680,14400,4200,5000,2800
6218,23820,16100,4000,4700,2600
6219,27200,18400,3700,4400,2500
6220,30340,20900,3500,4200,2300
6221,33040,23600,3400,4000,2300
6222,35850,26300,3200,3800,2200
6224,38660,29500,2900,3400,2000
6300,2040,785,23000,27000,16000
6301,2420,945,20000,24000,15000
6302,2850,1230,17000,21000,12000
6303,3370,1470,16000,19000,11000
6304,3950,1780,14000,17000,10000
6305,5280,2450,12000,14000,8100
6306,6630,3350,10000,12000,6600
6307,8310,4300,8800,10000,6000
6308,10110,5400,7800,9200,5300
6309,13150,7200,7000,8200,4700
6310,15390,8650,6400,7500,4200
6311,17870,10100,5800,6800,3900
6312,20340,11700,5400,6300,3600
6313,23150,13500,4900,5800,3300
6314,25850,15300,4600,5400,3100
6315,28320,17300,4300,5000,2900
6316,30570,19400,4000,4700,2700
6317,33040,21800,3800,4500,2600
6318,35510,24100,3600,4200,2400
6319,37990,26800,3300,3900,2300
6320,43160,31500,3200,3700,2200
6321,45860,34500,3000,3600,2100
6322,51030,40000,2900,3400,1900
6324,51480,41580,2600,3100,1700`;
/* NSK: Rolling Bearings catalogue E1103 Part C, bearing tables.
   Single-row deep groove ball bearings: number,d,D,B,Cr N,C0r N,f0,grease limit open/Z/ZZ/V/VV r/min,grease limit DU/DDU r/min,mass kg */
const NSK_DGBB = `
6000,10,26,8,5050,1970,12.4,30000,22000,0.018
6200,10,30,9,5600,2390,13.2,28000,18000,0.032
6300,10,35,11,8900,3450,11.2,26000,17000,0.052
6001,12,28,8,5600,2370,13.0,32000,18000,0.022
6201,12,32,10,7500,3050,12.3,26000,17000,0.037
6301,12,37,12,10700,4200,11.1,24000,16000,0.060
6002,15,32,9,6150,2840,13.9,26000,15000,0.031
6202,15,35,11,8400,3750,13.2,22000,14000,0.045
6302,15,42,13,12600,5450,12.3,19000,13000,0.083
6003,17,35,10,6600,3250,14.4,24000,13000,0.041
6203,17,40,12,10500,4800,13.2,20000,12000,0.067
6303,17,47,14,15000,6650,12.4,17000,11000,0.113
6004,20,42,12,10300,5000,13.8,20000,11000,0.068
6204,20,47,14,14100,6600,13.1,17000,11000,0.107
6304,20,52,15,17500,7900,12.4,16000,10000,0.145
60/22,22,44,12,10300,5050,14.0,17000,11000,0.074
62/22,22,50,14,14200,6800,13.5,14000,9500,0.119
63/22,22,56,16,20200,9250,12.4,13000,9500,0.179
6005,25,47,12,11100,5850,14.5,18000,9500,0.079
6205,25,52,15,15400,7850,13.9,15000,9000,0.129
6305,25,62,17,22600,11200,13.2,13000,8000,0.235
60/28,28,52,12,13700,7400,14.5,14000,8500,0.096
62/28,28,58,16,18300,9500,13.9,12000,8000,0.175
63/28,28,68,18,29400,14000,12.4,10000,7500,0.287
6006,30,55,13,14600,8300,14.7,15000,8000,0.116
6206,30,62,16,21400,11300,13.8,12000,7500,0.199
6306,30,72,19,29300,15000,13.3,11000,6700,0.345
60/32,32,58,13,16600,9150,14.5,12000,7500,0.122
62/32,32,65,17,22800,11600,13.6,10000,7100,0.225
63/32,32,75,20,33000,17000,13.2,9000,6300,0.389
6007,35,62,14,17600,10300,14.8,13000,6700,0.151
6207,35,72,17,28200,15300,13.8,11000,6300,0.284
6307,35,80,21,36500,19200,13.2,10000,6000,0.464
6008,40,68,15,18400,11500,15.3,12000,6000,0.19
6208,40,80,18,32000,17900,14.0,9500,5600,0.366
6308,40,90,23,45000,24000,13.2,9000,5300,0.636
6009,45,75,16,23000,15200,15.3,10000,5300,0.241
6209,45,85,19,34500,20400,14.4,9000,5300,0.42
6309,45,100,25,58500,32000,13.1,7500,4800,0.829
6010,50,80,16,24000,16600,15.6,9500,4800,0.261
6210,50,90,20,38500,23200,14.4,8000,4800,0.459
6310,50,110,27,68000,38500,13.2,7100,4300,1.06
6011,55,90,18,31000,21200,15.3,8500,4500,0.381
6211,55,100,21,47500,29300,14.3,7500,4300,0.619
6311,55,120,29,78500,44500,13.1,6700,4000,1.37
6012,60,95,18,32500,23200,15.6,8000,4000,0.412
6212,60,110,22,57500,36000,14.3,6700,3800,0.783
6312,60,130,31,90000,52000,13.1,6000,3600,1.72
6013,65,100,18,33500,25200,15.8,7500,4000,0.439
6213,65,120,23,63000,40000,14.4,6300,3600,1.0
6313,65,140,33,102000,60000,13.2,5600,3400,2.11
6014,70,110,20,42000,31000,15.6,7100,3600,0.608
6214,70,125,24,68500,44000,14.5,6000,3400,1.09
6314,70,150,35,115000,68000,13.2,5300,3200,2.57
6015,75,115,20,43500,33500,15.8,6700,3400,0.649
6215,75,130,25,73000,49500,14.7,5600,3200,1.19
6315,75,160,37,125000,77000,13.2,4800,2800,3.08
6016,80,125,22,52500,40000,15.6,6300,3200,0.872
6216,80,140,26,80000,53000,14.6,5300,3000,1.42
6316,80,170,39,135000,86500,13.3,4500,2800,3.67
6017,85,130,22,54500,43000,15.8,6000,3000,0.918
6217,85,150,28,92500,62000,14.5,4800,2800,1.76
6317,85,180,41,146000,97000,13.3,4300,2600,4.28
6018,90,140,24,64000,50000,15.6,5600,2800,1.19
6218,90,160,30,106000,71500,14.5,4500,2600,2.18
6318,90,190,43,157000,107000,13.3,4000,2400,4.98
6019,95,145,24,66500,54000,15.8,5300,2600,1.23
6219,95,170,32,120000,82000,14.4,4300,2600,2.64
6319,95,200,45,168000,119000,13.3,3400,2400,5.76
6020,100,150,24,66000,54000,15.9,5000,2600,1.29
6220,100,180,34,134000,93000,14.4,4000,2400,3.17
6320,100,215,47,191000,141000,13.2,2800,2200,7.04
6021,105,160,26,79500,66000,15.8,4500,2400,1.58
6221,105,190,36,146000,105000,14.4,3800,2200,3.79
6321,105,225,49,202000,154000,13.2,2600,2000,8.09
6022,110,170,28,93000,73000,15.5,4500,2200,1.94
6222,110,200,38,159000,117000,14.3,2800,2200,4.45
6322,110,240,50,226000,179000,13.2,2400,-,9.51
6024,120,180,28,97000,80000,15.7,4000,2200,2.08
6224,120,215,40,171000,131000,14.4,2600,2000,5.29
6324,120,260,55,227000,185000,13.5,2200,1800,12.5`;
/* Single-row cylindrical roller bearings, type NU, E design: number,d,D,B,Cr N,C0r N,grease limit r/min,oil limit r/min,mass kg */
const NSK_CRB = `
NU204E,20,47,14,31500,22600,13000,16000,0.107
NU304E,20,52,15,39000,26900,12000,15000,0.145
NU2304E,20,52,21,51500,39000,11000,14000,0.209
NU205E,25,52,15,36000,27700,12000,14000,0.136
NU2205E,25,52,18,43000,34500,12000,14000,0.16
NU305E,25,62,17,51000,37500,10000,12000,0.269
NU2305E,25,62,24,70000,56000,9000,11000,0.338
NU206E,30,62,16,48000,37500,9500,12000,0.205
NU2206E,30,62,20,60000,50000,9500,12000,0.255
NU306E,30,72,19,65500,50000,8500,10000,0.409
NU2306E,30,72,27,92000,77500,8000,9500,0.518
NU207E,35,72,17,62000,50000,8500,10000,0.304
NU2207E,35,72,23,76000,65500,8500,10000,0.40
NU307E,35,80,21,82000,65500,7500,9500,0.545
NU2307E,35,80,31,115000,101000,6700,8500,0.711
NU208E,40,80,18,68500,55500,7500,9000,0.379
NU2208E,40,80,23,89000,77500,7500,9000,0.480
NU308E,40,90,23,102000,81500,6700,8000,0.747
NU2308E,40,90,33,140000,122000,6000,7500,0.933
NU209E,45,85,19,77500,66500,6700,8000,0.438
NU2209E,45,85,23,93500,84500,6700,8500,0.521
NU309E,45,100,25,120000,98500,6000,7500,1.01
NU2309E,45,100,36,169000,153000,5300,6700,1.28
NU210E,50,90,20,85000,76500,6300,7500,0.50
NU2210E,50,90,23,102000,97000,6300,8000,0.562
NU310E,50,110,27,135000,113000,5000,6000,1.3
NU2310E,50,110,40,200000,187000,5000,6300,1.7
NU211E,55,100,21,106000,98500,5600,7100,0.669
NU2211E,55,100,25,125000,122000,5600,7100,0.783
NU311E,55,120,29,169000,143000,4500,5600,1.64
NU2311E,55,120,43,247000,233000,4500,5600,2.18
NU212E,60,110,22,120000,107000,5300,6300,0.824
NU2212E,60,110,28,161000,157000,5300,6300,1.06
NU312E,60,130,31,184000,157000,4800,5600,2.06
NU2312E,60,130,46,274000,262000,4300,5300,2.7
NU213E,65,120,23,132000,119000,4800,5600,1.05
NU2213E,65,120,31,183000,181000,4800,6000,1.41
NU313E,65,140,33,222000,191000,4300,5300,2.56
NU2313E,65,140,48,287000,265000,3800,4800,3.16
NU214E,70,125,24,146000,137000,5000,6300,1.29
NU2214E,70,125,31,191000,194000,4500,5600,1.49
NU314E,70,150,35,252000,222000,4000,5000,3.09
NU2314E,70,150,51,335000,325000,3600,4500,3.92
NU215E,75,130,25,160000,156000,4800,6000,1.44
NU2215E,75,130,31,199000,207000,4300,5300,1.57
NU315E,75,160,37,295000,263000,3800,4800,3.73
NU2315E,75,160,55,405000,395000,3400,4300,4.86
NU216E,80,140,26,171000,167000,4500,5300,1.7
NU2216E,80,140,33,229000,243000,4000,5000,1.96
NU316E,80,170,39,315000,282000,3600,4300,4.45
NU2316E,80,170,58,440000,430000,3200,4000,5.73
NU217E,85,150,28,206000,199000,4300,5000,2.11
NU2217E,85,150,36,268000,279000,3800,4500,2.44
NU317E,85,180,41,360000,330000,3400,4000,5.26
NU2317E,85,180,60,485000,485000,3000,3800,6.77
NU218E,90,160,30,224000,217000,4000,4800,2.6
NU2218E,90,160,40,298000,315000,3600,4300,3.11
NU318E,90,190,43,390000,355000,3200,3800,6.1
NU2318E,90,190,64,535000,535000,2800,3400,7.9
NU219E,95,170,32,271000,265000,3800,4500,3.17
NU2219E,95,170,43,350000,370000,3400,4000,3.81
NU319E,95,200,45,410000,385000,3000,3600,7.13
NU2319E,95,200,67,565000,585000,2600,3400,9.21
NU220E,100,180,34,305000,305000,3600,4300,3.81
NU2220E,100,180,46,410000,445000,3200,3800,4.69
NU320E,100,215,47,465000,425000,2800,3400,8.63
NU2320E,100,215,73,700000,715000,2400,3000,11.8
NU221E,105,190,36,320000,310000,3400,4000,4.58
NU321E,105,225,49,525000,480000,2600,3200,9.84
NU222E,110,200,38,360000,365000,3200,3800,5.37
NU2222E,110,200,53,470000,515000,2800,3400,7.65
NU322E,110,240,50,555000,525000,2600,3000,11.8
NU2322E,110,240,80,830000,880000,2200,2800,18.8
NU224E,120,215,40,410000,420000,3000,3400,6.43
NU2224E,120,215,58,555000,620000,2600,3200,9.51
NU324E,120,260,55,650000,610000,2200,2800,15
NU2324E,120,260,86,975000,1030000,2000,2600,25`;

/* Combined catalogue. Each series: { key, maker, series, type, kr, f0, name, rows }.
   Row: [designation, d, D, B, C kN, C0 kN, Pu kN, reference speed, limiting speed (open), mass kg, f0, limiting speed -2Z, limiting speed contact seals]
   SKF rows carry the open limiting speed only; capped speeds use the SEAL factors. NTN and NSK rows carry their grease limiting
   speeds for open/shielded (ZZ) and contact-sealed (LLU, DDU) bearings; they publish no reference speed or fatigue load limit. */
const KR = { '618': 0.02, '619': 0.02, '160': 0.025, '60': 0.025, '62': 0.025, '63': 0.03, '64': 0.03,
  NU10: 0.15, NU2: 0.15, NU3: 0.15, NU4: 0.15, NU22: 0.2, NU23: 0.2 };   // minimum-load factors (SKF method), higher value where unsure
const BALL_ORDER = ['62', '63', '60'], CRB_ORDER = ['NU2', 'NU3', 'NU22', 'NU23'];
const MAKERS = ['SKF', 'NTN', 'NSK'];   // priority order
const SNAME = { '618': '618 DGBB (thin section)', '619': '619 DGBB (thin section)', '160': '160 DGBB (extra light, narrow)', '60': '60 DGBB (extra light)',
  '62': '62 DGBB (light)', '63': '63 DGBB (medium)', '64': '64 DGBB (heavy)', NU10: 'NU 10 CRB (extra light)', NU2: 'NU 2 CRB (light)',
  NU22: 'NU 22 CRB (light, wide)', NU3: 'NU 3 CRB (medium)', NU23: 'NU 23 CRB (medium, wide)', NU4: 'NU 4 CRB (heavy)' };
const CAT = {};
for (const [k, S] of Object.entries(SKF)) CAT['SKF ' + k] = Object.assign(S, { key: 'SKF ' + k, maker: 'SKF', series: k, name: 'SKF ' + SNAME[k] });
function seriesOf(desig) {
  if (desig.startsWith('NU')) { const n = desig.slice(2).replace(/\D.*$/, ''); return 'NU' + (n.length === 4 ? n.slice(0, 2) : n[0]); }
  return desig.slice(0, 2);
}
const num = v => v === '-' || v === '' || v == null ? null : +v;
function addRow(maker, type, row) {
  const sr = seriesOf(row[0]), key = maker + ' ' + sr;
  if (!CAT[key]) CAT[key] = { key, maker, series: sr, type, kr: KR[sr], f0: 14, name: maker + ' ' + SNAME[sr], rows: [] };
  CAT[key].rows.push(row);
}
// [designation, d, D, B, C kN, C0 kN, Pu kN, reference speed, limiting speed open, mass kg, f0, limiting speed shielded, limiting speed contact seals]
const NSKdim = {};
for (const line of NSK_DGBB.trim().split('\n')) {
  const f = line.split(',');
  NSKdim[f[0]] = { d: +f[1], D: +f[2], B: +f[3], f0: +f[6] };
  addRow('NSK', 'DGBB', [f[0], +f[1], +f[2], +f[3], +f[4] / 1000, +f[5] / 1000, null, null, +f[7], +f[9], +f[6], +f[7], num(f[8])]);
}
for (const line of NSK_CRB.trim().split('\n')) {
  const f = line.split(',');
  addRow('NSK', 'CRB', [f[0], +f[1], +f[2], +f[3], +f[4] / 1000, +f[5] / 1000, null, null, +f[6], +f[8]]);
}
const LBF = 4.448222e-3;   // kN per lbf
for (const line of NTN_DGBB.trim().split('\n')) {
  const f = line.split(','), g = NSKdim[f[0]];   // ISO boundary dimensions; f0 taken from the same-size NSK bearing
  addRow('NTN', 'DGBB', [f[0], g.d, g.D, g.B, Math.round(+f[1] * LBF * 100) / 100, Math.round(+f[2] * LBF * 100) / 100, null, null, +f[3], null, g.f0, +f[3], num(f[5])]);
}
for (const S of Object.values(CAT)) S.rows.sort((a, b) => a[1] - b[1]);
const BORES = [...new Set(Object.values(CAT).flatMap(S => S.rows.map(r => r[1])))].sort((a, b) => a - b);
const AT = {};   // bore -> catalogue entries
for (const S of Object.values(CAT)) for (const r of S.rows) (AT[r[1]] = AT[r[1]] || []).push({ S, row: r });
const isBore = dmm => BORES.find(b => Math.abs(b - dmm) <= 0.01) ?? null;
// a 62-series row used as the reference size at a bore (stiffness start values, default widths)
function refRow(bore) {
  const L = AT[bore] || [];
  const c = L.find(c => c.S.series === '62' && c.S.maker === 'SKF') || L.find(c => c.S.series === '62') || L.find(c => c.S.type === 'DGBB') || L[0];
  return c ? c.row : null;
}
// allowable speed of a catalogue row for the chosen seal (null: that variant is not in the catalogue)
function nLimOf(S, row, seal) {
  if (S.type !== 'DGBB') return Math.min(row[8], row[7] || row[8]);
  if (S.maker !== 'SKF') return seal === 'open' ? row[8] : seal === '2Z' ? row[11] : row[12];
  return row[8] * SEAL[seal].f;
}
function makersOf(inp) { return MAKERS.includes(inp.maker) ? [inp.maker] : MAKERS; }
// candidate bearings at a bore, in the order they are tried. kind: 'ball' | 'crb' | 'any'
function candList(M, bore, kind) {
  const key = bore + '|' + kind; M._cand = M._cand || {};
  if (M._cand[key]) return M._cand[key];
  const inp = M.inp, mk = makersOf(inp);
  const ord = c => (c.S.type === 'DGBB' ? BALL_ORDER.indexOf(c.S.series) : 10 + CRB_ORDER.indexOf(c.S.series)) * 4 + mk.indexOf(c.S.maker);
  const L = (AT[bore] || []).filter(c => mk.includes(c.S.maker) && (kind === 'any' || (kind === 'ball') === (c.S.type === 'DGBB')) && nLimOf(c.S, c.row, inp.seal) != null);
  if (inp.bsel === 'small') L.sort((a, b) => a.row[2] - b.row[2] || a.row[3] - b.row[3] || ord(a) - ord(b));
  else if (inp.bsel === 'life') L.sort((a, b) => b.row[4] - a.row[4] || ord(a) - ord(b));
  else L.sort((a, b) => ord(a) - ord(b));
  return (M._cand[key] = L);
}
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
function rowAt(key, bore) { const S = CAT[key] || CAT['SKF ' + key]; const r = S && S.rows.find(r => r[1] === bore); return r || null; }

/* --------------- defaults derived from the three main inputs --------------- */
function defaults(dmm, Lmm, N) {
  const bore = stdBore(dmm), r62 = refRow(bore) || refRow(10);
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
    airFrac: 10, s0min: 1.5, nMax: 5, core: 'auto', same: false, bsel: 'motor', maker: 'any'
  };
}

/* --------------- model: geometry, masses, loads --------------- */
function makeModel(inpRaw) {
  const raw = clean(inpRaw);
  const inp = Object.assign(defaults(inpRaw.d, inpRaw.L, inpRaw.N), raw);
  const mm = 1e-3, d = inp.d * mm, L = inp.L * mm, N = inp.N, w = 2 * PI * N / 60;
  const bore = stdBore(inp.d);
  const r62 = refRow(bore), B = r62[3] * mm, Dref = r62[2] * mm;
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
function checkBearing(M, S, row, Fr, Fa, theta, maxB) {
  const ball = S.type === 'DGBB', inp = M.inp, N = M.N;
  const C = row[4] * 1000, C0 = row[5] * 1000, nRef = row[7] || row[8], dm = (row[1] + row[2]) / 2;
  const nLim = ball ? nLimOf(S, row, inp.seal) : row[8];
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
  const nAllow = nLimOf(S, row, inp.seal);
  const Frm = 1000 * (ball ? S.kr * Math.pow(inp.nu * N / 1000, 2 / 3) * (dm / 100) ** 2
                            : S.kr * (6 + 4 * N / nRef) * (dm / 100) ** 2);
  const Feff = ball ? Fr + Fa : Fr;
  const thAllow = (ball ? inp.slopeBall : inp.slopeRoller) / 60 * PI / 180;
  const A = N * dm;
  const ok = { life: L10h >= inp.life, speed: N <= nAllow, s0: s0 >= inp.s0min, minLoad: Feff >= Frm, slope: theta <= thAllow };
  if (maxB != null && isFinite(maxB)) ok.fit = row[3] <= maxB + 1e-9;
  const fails = Object.keys(ok).filter(k => !ok[k]);
  const hard = fails.filter(k => !(M.ignoreSpeed && k === 'speed'));
  const sfx = S.maker === 'SKF' ? (ball ? SEAL[inp.seal].sfx : '') + (inp.clr === 'C3' ? '/C3' : '')
    : ball ? (inp.seal === '2Z' ? 'ZZ' : inp.seal === '2RSH' ? (S.maker === 'NTN' ? 'LLU' : 'DDU') : '') + (inp.clr === 'C3' ? 'C3' : '')
    : (inp.clr === 'C3' ? ' C3' : '');
  return { series: S.key, maker: S.maker, sname: S.series, type: S.type, desig: row[0], full: S.maker + ' ' + row[0] + sfx, d: row[1], D: row[2], B: row[3], C, C0, Pu: row[6] == null ? null : row[6] * 1000,
    nRef, nLim, nAllow, mass: row[9], Fr, Fa, P, X, Y, e, L10h, s0, Frm, Feff, theta, thAllow, A, ok, fails, pass: hard.length === 0, row };
}

const ROLEKIND = { loc: 'ball', spring: 'ball', float: 'any', crb: 'crb' };
function pickAt(M, role, Fr, Fa, theta, bore, maxB) {
  const tried = [];
  for (const c of candList(M, bore, ROLEKIND[role])) {
    const ch = checkBearing(M, c.S, c.row, Fr, Fa, theta, maxB); tried.push(ch);
    if (ch.pass) return { chosen: ch, tried };
  }
  return { chosen: null, tried };
}

// choose bearing arrangement for given radial loads & slopes
function selectArrangement(M, R, th, bores, maxBs) {
  const n = R.length, inp = M.inp;
  bores = bores || R.map(() => M.bore); maxBs = maxBs || R.map(() => Infinity);
  const bore = bores[0];
  const FaExt = inp.Fax + (inp.vertical ? M.Wtot : 0);
  const bOut = Math.min(bores[0], bores[n - 1]), rOut = refRow(bOut), kMin = Math.min(inp.kpre * bOut * 1000, rOut ? rOut[4] * 10 : Infinity), kMax = inp.kpreMax * Math.max(bores[0], bores[n - 1]) * 1000;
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
      const kinds = rs.roles.map(r => ROLEKIND[r]);
      const cands = candList(M, bore, 'any').filter(c => kinds.every(k => k === 'any' || (k === 'ball') === (c.S.type === 'DGBB')));
      let best = null;
      for (const c of cands) {
        const cs = rs.roles.map((role, i) => checkBearing(M, c.S, c.row, R[i], role === 'loc' ? FaExt + Fpre : role === 'spring' ? Fpre : 0, th[i], maxBs[i]));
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
  const r62 = b => refRow(b) || refRow(stdBore(b));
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
  const cDefl = M.yAllow > 0 ? yCore / M.yAllow - 1 : -1;   // no rotor core: no air gap to protect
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
  const sDefl = M.yAllow > 0 ? clamp(1 - yCore / M.yAllow, -2, 1) : 1;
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
  const mk = makersOf(M.inp);
  for (const S of Object.values(CAT)) {
    if (!mk.includes(S.maker)) continue;
    const ok = S.rows.filter(r => { const n = nLimOf(S, r, M.inp.seal); return n != null && M.N <= n; });
    if (ok.length) { const r = ok[ok.length - 1]; out.push({ series: S.maker + ' ' + S.series, desig: r[0], bore: r[1] }); }
  }
  out.sort((a, b) => b.bore - a.bore);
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
  const boreOK = candList(M, M.bore, 'any').some(c => M.N <= nLimOf(c.S, c.row, M.inp.seal));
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
    const pk = sel.picks[i], c = pk.chosen, bore = ev.bores ? ev.bores[i] : M.bore, maxB = M.maxBAt ? M.maxBAt(p) : Infinity;
    // every catalogue bearing that also passes at this position, same loads and axial duty
    const alts = c ? candList(M, bore, ROLEKIND[sel.roles[i]]).map(e => checkBearing(M, e.S, e.row, ev.R[i], c.Fa, ev.th[i], maxB))
      .filter(a => a.pass).map(a => ({ full: a.full, maker: a.maker, sname: a.sname, D: a.D, B: a.B, C: a.C, L10h: a.L10h, mass: a.mass, nAllow: a.nAllow })) : [];
    return { x: p * 1000, fromNDE: (M.L - p) * 1000, role: sel.roles[i], chosen: c && strip(c), tried: pk.tried.map(strip), alts, bore,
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
    const ch = checkBearing(M, CAT[c.series], c.row, R[i], c.Fa, th[i]);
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
const ROLES = { coupling: 'Coupling', plain: 'Plain', seat: 'Bearing seat', core: 'Rotor core' };
// older saves marked each step's role; turn them into coupling / core step numbers
function legacySteps(raw) {
  if (!raw.segs || !raw.segs.some(g => g.role)) return raw;
  const o = Object.assign({}, raw);
  let cpl = 0; for (const g of raw.segs) { if (g.role === 'coupling') cpl++; else break; }
  const core = raw.segs.findIndex(g => g.role === 'core');
  if (o.cplSteps == null) o.cplSteps = cpl;
  if (o.coreStep == null) o.coreStep = core >= 0 ? core + 1 : 'auto';
  o.segs = raw.segs.map(g => ({ d: g.d, L: g.L, r: g.r, key: g.key }));
  return o;
}
function coreIndex(S, core, cpl) {   // 1-based step number, 0 = no core
  if (core === 0 || core === '0' || core === 'none') return 0;
  const k = +core; if (Number.isInteger(k) && k >= 1 && k <= S.length) return k;
  // auto: the largest-diameter step after the coupling among the long ones (at least a quarter of the longest), then the longest
  const rest = S.map((g, i) => ({ g, i })).filter(o => o.i >= cpl), Lmax = Math.max(0, ...rest.map(o => o.g.L));
  let best = -1;
  rest.filter(o => o.g.L >= 0.25 * Lmax).forEach(({ g, i }) => { if (best < 0 || g.d > S[best].d + 1e-9 || (Math.abs(g.d - S[best].d) <= 1e-9 && g.L > S[best].L)) best = i; });
  return best + 1;
}
function makeSteppedModel(inpRaw) {
  const mm = 1e-3;
  inpRaw = legacySteps(inpRaw);
  let x = 0;
  const S = (inpRaw.segs || []).filter(g => +g.L > 0 && +g.d > 0).map((g, i) => {
    const o = { row: i + 1, d: +g.d, L: +g.L, r: g.r === '' || g.r == null ? 1 : +g.r, key: !!g.key, x0: x, x1: x + +g.L };
    x += +g.L; return o;
  });
  if (!S.length) throw new Error('Enter at least one shaft step.');
  const Lmm = x;
  const cpl = clamp(Math.round(inpRaw.cplSteps == null ? 1 : +inpRaw.cplSteps) || 0, 0, Math.max(0, S.length - 1));
  const core = coreIndex(S, inpRaw.coreStep == null ? 'auto' : inpRaw.coreStep, cpl);
  S.forEach((g, i) => { g.role = i < cpl ? 'coupling' : i + 1 === core ? 'core' : 'plain'; g.bore = isBore(g.d); g.dm = g.d; });
  const cg = core ? S[core - 1] : null;
  const E = cpl ? S[cpl - 1].x1 : 0;
  const dCore = cg ? cg.d : Math.max(...S.map(g => g.d));
  const c0 = cg ? cg.x0 : 0, c1 = cg ? cg.x1 : 0;
  const raw = clean(inpRaw);
  const pseudo = Object.assign({}, raw, { d: dCore, L: Lmm, E: E, Ls: c1 - c0, xr: (c0 + c1) / 2, cEW: 0, cNDE: 0, stockD: Math.max(...S.map(g => g.d)) });
  delete pseudo.segs; delete pseudo.cplSteps; delete pseudo.coreStep;
  if (!cg) pseudo.mr = 0;
  const seatBores = S.filter(g => g.role === 'plain' && g.bore).map(g => g.bore);
  if (raw.kh == null) pseudo.kh = Math.round(200 * (seatBores.length ? seatBores.reduce((a, b) => a + b, 0) / seatBores.length : dCore) / 40);
  const M = makeModel(pseudo);
  M.inp.cplSteps = cpl; M.inp.coreStep = inpRaw.coreStep == null ? 'auto' : inpRaw.coreStep;
  M.stepped = true; M.cpl = cpl; M.core = core;
  M.segs = S.map(g => Object.assign({}, g, { x0: g.x0 * mm, x1: g.x1 * mm }));
  if (!cg) { M.xs1 = M.xs2 = 0; M.Ls = 0; M.km = 0; M.Fump0 = 0; M.Fub = 0; M.Dr = 0; M.gap = 0; M.gapmm = null; M.yAllow = null; }
  else { M.xs1 = c0 * mm; M.xs2 = c1 * mm; M.Ls = (c1 - c0) * mm; }
  M.xload = E > 0 ? E * mm / 2 : 0;
  const segAt = xx => { for (const g of M.segs) if (xx >= g.x0 - 1e-12 && xx < g.x1 - 1e-12) return g; return M.segs[M.segs.length - 1]; };
  M.segAt = segAt;
  M.dAt = xx => segAt(xx).dm * mm;
  M.boreAt = xx => { const g = segAt(xx); return g.bore || stdBore(g.d); };
  M.maxBAt = xx => { const g = segAt(xx); return 2 * Math.min(xx - g.x0, g.x1 - xx) * 1000 + 1e-6; };   // widest bearing that fits the step around xx, mm
  M.bore = seatBores.length ? seatBores[0] : stdBore(dCore);
  M.Wtot = (M.segs.reduce((a, g) => a + M.rho * PI / 4 * (g.dm * mm) ** 2 * g.L * mm, 0) + M.mr + M.mAtt) * g0;
  const Sut = M.mat.Sut;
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
const nCk = (n, k) => { let r = 1; for (let i = 1; i <= k; i++) r = r * (n - k + i) / i; return r; };

// Which steps could carry a bearing, and where on them. Each step is judged on its own:
// catalogue bore, long enough, a bearing can be slid on from a shaft end, not the coupling or core seat.
function seatCandidates(M) {
  const mm = 1e-3, S = M.segs, inp = M.inp;
  return S.map((g, i) => {
    const c = { row: g.row, d: g.d, L: g.L, bore: g.bore, ok: false, why: '' };
    if (g.role === 'coupling') { c.why = 'carries the coupling'; return c; }
    if (g.role === 'core') { c.why = 'carries the rotor core'; return c; }
    if (!g.bore) {
      const lo = [...BORES].reverse().find(b => b < g.d), hi = BORES.find(b => b > g.d);
      c.why = `Ø${fmtN(g.d)} is not a catalogue bore` + (lo || hi ? ` (nearest: ${[lo, hi].filter(Boolean).map(b => 'Ø' + b).join(' or ')})` : '');
      return c;
    }
    const L = candList(M, g.bore, 'any');
    if (!L.length) { c.why = `no ${g.bore} mm bearing in the selected catalogues with ${inp.seal === 'open' ? 'open' : inp.seal === '2Z' ? 'shields (2Z)' : 'contact seals'}`; return c; }
    const Bmin = Math.min(...L.map(e => e.row[3]));
    if (g.L + 1e-9 < Bmin) { c.why = `too short: the narrowest ${g.bore} mm bearing is ${Bmin} mm wide`; return c; }
    const left = S.slice(0, i), right = S.slice(i + 1);
    const fromL = left.every(h => h.d <= g.bore + 1e-9), fromR = right.every(h => h.d <= g.bore + 1e-9);
    if (!fromL && !fromR) { c.why = `larger steps on both sides stop a bearing being slid on`; return c; }
    const bigR = right.length && right[0].d > g.bore + 1e-9, bigL = left.length && left[left.length - 1].d > g.bore + 1e-9;
    // mount from one end and locate against the shoulder on the far side
    let from = null, shoulder = null;
    const sideCore = M.core ? (g.x1 <= M.xs1 + 1e-9 ? 'DE' : g.x0 >= M.xs2 - 1e-9 ? 'NDE' : null) : null;
    const opts = [];
    if (fromL) opts.push({ from: 'DE', shoulder: bigR ? 'right' : null });
    if (fromR) opts.push({ from: 'NDE', shoulder: bigL ? 'left' : null });
    const pick = opts.find(o => o.shoulder && ((sideCore === 'DE' && o.shoulder === 'right') || (sideCore === 'NDE' && o.shoulder === 'left'))) || opts.find(o => o.shoulder) || opts[0];
    from = pick.from; shoulder = pick.shoulder;
    const Bref = (L.find(e => e.row[3] <= g.L + 1e-9) || L[0]).row[3];
    const w0 = g.x0 + Bmin * mm / 2, w1 = g.x1 - Bmin * mm / 2;
    const home = shoulder === 'right' ? g.x1 - Bref * mm / 2 : shoulder === 'left' ? g.x0 + Bref * mm / 2 : (g.x0 + g.x1) / 2;
    const speedOK = L.some(e => M.N <= nLimOf(e.S, e.row, inp.seal));
    Object.assign(c, { ok: true, from, shoulder, side: sideCore, win: [Math.min(w0, w1), Math.max(w0, w1)], home: clamp(home, Math.min(w0, w1), Math.max(w0, w1)), Bmin, speedOK,
      why: `${g.bore} mm bearing, slid on from the ${from === 'DE' ? 'drive' : 'non-drive'} end` + (shoulder ? `, located against the step ${shoulder === 'right' ? g.row + 1 : g.row - 1} shoulder` : ', no shoulder (needs a circlip or locknut)') });
    return c;
  });
}
// how each bearing is located on its seat
function placement(M, c, x, B) {
  const mm = 1e-3, g = M.segs[c.row - 1];
  let gap = null;
  if (c.shoulder === 'right') gap = (g.x1 - (x + B * mm / 2)) / mm;
  if (c.shoulder === 'left') gap = ((x - B * mm / 2) - g.x0) / mm;
  const note = !c.shoulder ? 'no shoulder next to it: locate with a circlip or locknut'
    : gap < 0.5 ? `against the shoulder of step ${c.shoulder === 'right' ? c.row + 1 : c.row - 1}`
    : `${fmtN(gap)} mm from the shoulder of step ${c.shoulder === 'right' ? c.row + 1 : c.row - 1}: fill with a spacer sleeve, or use a circlip`;
  return { row: c.row, x: x / mm, from: c.from, shoulder: c.shoulder, gap: gap == null ? null : Math.max(0, gap), note };
}
function seatHint(M, side) {
  const onSide = g => side === 'DE' ? g.x1 <= M.xs1 + 1e-9 : side === 'NDE' ? g.x0 >= M.xs2 - 1e-9 : true;
  const S = M.segs.filter(g => g.role === 'plain' && onSide(g));
  if (!S.length) return side ? `There is no step between the ${side === 'DE' ? 'coupling' : 'non-drive end'} and the rotor core. Add one for a bearing.` : 'Add steps for bearing seats.';
  // the step whose diameter is closest to a catalogue bore
  let best = null;
  for (const g of S) for (const b of BORES) { const dd = Math.abs(b - g.d) / g.d; if (!best || dd < best.dd) best = { g, b, dd }; }
  const g = best.g, lo = [...BORES].reverse().find(b => b < g.d - 0.01), hi = BORES.find(b => b > g.d + 0.01);
  const opts = g.bore ? [] : [lo, hi].filter(Boolean);
  const Bs = (opts.length ? opts : [best.b]).flatMap(b => candList(M, b, 'any').map(e => e.row[3])), Bmin = Bs.length ? Math.min(...Bs) : null;
  return `For example, step ${g.row} is Ø${fmtN(g.d)} × ${fmtN(g.L)} mm` + (opts.length ? `: make it ${opts.map(b => 'Ø' + b).join(' or ')} (catalogue bores)` : '') +
    (Bmin ? `, at least ${Bmin} mm long` : '') + `, with no larger step between it and the ${side === 'NDE' ? 'non-drive' : 'drive'} end so a bearing can be slid on.`;
}

function runStepped(inp, cb) {
  const t0 = Date.now();
  const M = makeSteppedModel(inp);
  const out = { stepped: true, model: summariseModel(M), perN: [], warnings: matNotes(M), cpl: M.cpl, core: M.core,
    segs: M.segs.map(g => ({ row: g.row, role: g.role, d: g.d, L: g.L, r: g.r, key: g.key, x0: g.x0 * 1000, x1: g.x1 * 1000, bore: g.bore })) };
  const done = () => { out.ms = Date.now() - t0; return out; };
  const all = seatCandidates(M);
  out.cands = all.map(c => ({ row: c.row, ok: c.ok, why: c.why, bore: c.bore, from: c.from, shoulder: c.shoulder, side: c.side, speedOK: c.speedOK }));
  let seats = all.filter(c => c.ok);
  const sideOK = L => !M.core || (L.some(c => c.side === 'DE') && L.some(c => c.side === 'NDE'));
  const enough = L => M.core ? sideOK(L) : L.length >= 2;
  if (!enough(seats)) {
    if (M.core) {
      const miss = ['DE', 'NDE'].filter(sd => !seats.some(c => c.side === sd));
      out.seatIssue = `No step on the ${miss.map(sd => sd === 'DE' ? 'drive-end' : 'non-drive-end').join(' or ')} side of the rotor core can carry a bearing. ` + miss.map(sd => seatHint(M, sd)).join(' ');
    } else out.seatIssue = 'Fewer than two steps can carry a bearing. ' + seatHint(M, null);
    return done();
  }
  // speed: drop seats whose bore has no bearing rated for N, unless that leaves too few
  const slow = seats.filter(c => !c.speedOK);
  if (slow.length) {
    const fast = seats.filter(c => c.speedOK);
    if (enough(fast)) { seats = fast; slow.forEach(c => { const o = out.cands.find(k => k.row === c.row); o.ok = false; o.why = `no ${c.bore} mm bearing is rated for ${M.N} r/min`; }); }
    else { M.ignoreSpeed = true; out.speedIssue = { seats: slow.map(c => c.row), bores: slow.map(c => c.bore), N: M.N, seal: M.inp.seal, lims: speedLimits(M) }; }
  }
  const straddles = sub => !M.core || (sub.some(c => c.side === 'DE') && sub.some(c => c.side === 'NDE'));
  const locPen = (sub, pos) => sub.reduce((a, c, i) => a + (c.shoulder ? 0.08 * Math.min(1, Math.abs(pos[i] - c.home) * 1000 / 20) : 0.03), 0) / sub.length;
  const nMax = Math.max(2, Math.min(seats.length, M.inp.nMax || 5));
  let rec = null, bestAll = null, evals = 0;
  const trace = [];
  const posOf = (sub, u) => sub.map((c, i) => c.win[0] + (c.win[1] - c.win[0]) * u[i]);
  const uHome = sub => sub.map(c => c.win[1] - c.win[0] > 1e-9 ? (c.home - c.win[0]) / (c.win[1] - c.win[0]) : 0.5);
  const score = (sub, u, k) => {
    evals++;
    const pos = posOf(sub, u), ev = evaluate(M, pos, {});
    ev.obj += locPen(sub, pos); ev.seatsUsed = sub.map(c => c.row); ev.sub = sub;
    if (!bestAll || ev.obj < bestAll.obj) { bestAll = ev; trace.push({ i: evals, obj: ev.obj, Nc1: ev.Nc1, n: k }); }
    return ev;
  };
  let prevTop = [];
  for (let k = 2; k <= nMax; k++) {
    // stage 1: every combination of seats (or, when there are very many, the best smaller layouts plus one more seat), bearings at their home spots
    let subs;
    if (k === 2 || nCk(seats.length, k) <= 250) subs = combos(seats, k);
    else {
      const seen = new Set(); subs = [];
      for (const t of prevTop) for (const c of seats) { if (t.includes(c)) continue; const s2 = [...t, c].sort((a, b) => a.row - b.row), key = s2.map(c => c.row).join(','); if (!seen.has(key)) { seen.add(key); subs.push(s2); } }
    }
    subs = subs.filter(straddles);
    if (!subs.length) continue;
    const ranked = subs.map(sub => ({ sub, ev: score(sub, uHome(sub), k) })).sort((a, b) => a.ev.obj - b.ev.obj);
    if (cb) cb({ stage: 'search', n: k, evals });
    // stage 2: slide each bearing back and forth along its step for the most promising combinations
    let bestK = null;
    for (const { sub, ev: e0 } of ranked.slice(0, k === 2 ? 6 : 4)) {
      let u = uHome(sub), best = e0;
      const free = sub.map(c => c.win[1] - c.win[0] > 1e-6);
      let step = 0.25;
      while (step > 0.01 && evals < 6000) {
        let moved = false;
        for (let i = 0; i < k; i++) { if (!free[i]) continue; for (const sg of [1, -1]) { const v = u.slice(); v[i] = clamp(v[i] + sg * step, 0, 1); if (v[i] === u[i]) continue; const e = score(sub, v, k); if (e.obj < best.obj - 1e-9) { u = v; best = e; moved = true; } } }
        if (!moved) step /= 2;
      }
      if (!bestK || best.obj < bestK.obj) bestK = best;
      if (cb) cb({ stage: 'search', n: k, evals });
    }
    prevTop = ranked.slice(0, 8).map(r => r.sub);
    if (!bestK) continue;
    out.perN.push({ n: k, feasible: bestK.feasible, obj: bestK.obj, fails: bestK.fails, Nc1: bestK.Nc1, Lsys: bestK.Lsys, yCore: bestK.yCore * 1e6,
      pos: bestK.pos.map(p => p * 1000), seats: bestK.seatsUsed, evals, combos: subs.length, bearings: bestK.sel ? bestK.sel.picks.map(p => p.chosen ? p.chosen.full : null) : [] });
    if (bestK.feasible) { rec = bestK; break; }
  }
  if (!rec) rec = bestAll;
  // put each bearing flush against its shoulder using the width of the bearing actually chosen, if that is no worse
  if (rec && rec.sub && rec.sel) {
    const mm = 1e-3, snapped = rec.pos.slice();
    rec.sub.forEach((c, i) => {
      const ch = rec.sel.picks[i].chosen; if (!ch || !c.shoulder) return;
      const g = M.segs[c.row - 1], x = c.shoulder === 'right' ? g.x1 - ch.B * mm / 2 : g.x0 + ch.B * mm / 2;
      if (Math.abs(x - rec.pos[i]) * 1000 < 5 && x >= g.x0 + ch.B * mm / 2 - 1e-9 && x <= g.x1 - ch.B * mm / 2 + 1e-9) snapped[i] = x;
    });
    if (snapped.some((x, i) => x !== rec.pos[i])) {
      evals++;
      const e = evaluate(M, snapped, {}); e.obj += locPen(rec.sub, snapped);
      if (e.feasible === rec.feasible && e.obj <= rec.obj + 0.01) { e.seatsUsed = rec.seatsUsed; e.sub = rec.sub; rec = e; }
    }
  }
  out.traces = [{ n: 0, trace }]; out.evals = evals;
  if (rec && rec.unstable) {
    out.seatIssue = `Only steps ${seats.map(c => c.row).join(', ')} can carry a bearing, and every layout on them is unstable: the rotor core's unbalanced magnetic pull is stronger than the shaft and bearings can resist. Give a step nearer the core a catalogue bore that a bearing can be slid onto (see the table below), stiffen the shaft, or check the air gap and flux density under Assumptions.`;
    return done();
  }
  if (rec) {
    const fin = evaluate(M, rec.pos, { detail: true, h: M.L / 160, modes: 3 });
    out.result = detail(M, fin, { trace, grid: null, allowCore: false });
    out.result.seatsUsed = rec.seatsUsed;
    out.result.place = rec.sub.map((c, i) => { const b = out.result.bearings[i], B = b.chosen ? b.chosen.B : c.Bmin; return placement(M, c, rec.pos[i], B); });
    if (M.ignoreSpeed) { out.result.feasible = false; if (!out.result.fails.includes('speed')) out.result.fails.push('speed'); }
    // per-step strength summary
    out.result.steps = M.segs.map(g => {
      const ns = fin.node.filter(n => n.x >= g.x0 - 1e-9 && n.x <= g.x1 + 1e-9 && Math.abs(n.d * 1000 - g.dm) < 1e-6);
      const w = ns.reduce((a, n) => (!a || n.SF < a.SF ? n : a), null);
      const dReq = ns.length ? Math.max(...ns.map(n => n.dReq * 1000)) : 0;
      return { row: g.row, role: rec.seatsUsed.includes(g.row) ? 'seat' : g.role, d: g.d, dm: g.dm, L: g.L, SF: w ? w.SF : null, x: w ? w.x * 1000 : null, M: w ? w.M : 0, T: w ? w.T : 0,
        Kt: w ? w.Kt : 1, Kf: w ? w.Kf : 1, why: w ? w.why : '', dReq };
    });
    // stiffness suggestion: enlarge the steps that carry no bearing until the critical speed passes with this layout,
    // never past a seat's bore on the path its bearing is slid along
    if (out.result.fails.some(f => f === 'crit' || f === 'defl')) {
      const segsIn = M.segs.map(g => ({ d: g.d, L: g.L, r: g.r, key: g.key }));
      const cap = segsIn.map(() => Infinity);
      rec.sub.forEach(c => { const i = c.row - 1; for (let j = 0; j < segsIn.length; j++) if ((c.from === 'DE' && j < i) || (c.from === 'NDE' && j > i)) cap[j] = Math.min(cap[j], c.bore); });
      let ok = null;
      for (const fct of [1.05, 1.1, 1.15, 1.2, 1.3, 1.4, 1.5, 1.6]) {
        const segs2 = segsIn.map((g, j) => rec.seatsUsed.includes(j + 1) ? g : Object.assign({}, g, { d: Math.min(cap[j], Math.ceil(g.d * fct)) }));
        const M2 = makeSteppedModel(Object.assign({}, inp, { segs: segs2, cplSteps: M.cpl, coreStep: M.core || 0, mr: M.mr, Dr: M.Dr * 1000, gap: M.gapmm, T: M.T, mAtt: M.mAtt }));
        const e2 = evaluate(M2, rec.pos, {});
        if (cb) cb({ stage: 'alt', d: Math.round((fct - 1) * 100) + '%' });
        if (!e2.fails.includes('crit') && !e2.fails.includes('defl')) { ok = { f: fct, segs: segs2.map(g => +g.d), Nc1: e2.Nc1 }; break; }
      }
      out.scaleSuggest = ok;
    }
  }
  return done();
}

const API = { MAKERS, seatCandidates, legacySteps, coreIndex, refRow, nLimOf, candList, isBore, BALL_ORDER, CRB_ORDER, SNAME, matFor, matKey, SeBase, runStepped, makeSteppedModel, ktFit, qNotch, KTB, ROLES, speedLimits, CAT, BORES, SEAL, EY, MATS, defaults, makeModel, evaluate, feModel, run, stdBore, rowAt, bearingK, checkBearing, optimiseN };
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
