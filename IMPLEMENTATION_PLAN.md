# IMPLEMENTATION_PLAN.md — Roadmap Bertahap Jalur 1 (*Bangun Perlahan*)

Strategi pembangunan **Geber Slamet Riyadi 3D** adalah **Jalur 1 (Pure Procedural Three.js Detail Tinggi, 0 `.glb`, 0 akun eksternal)** yang dikerjakan **perlahan tahap demi tahap**. Setiap tahap memiliki **Gerbang ACC Pengguna** (*Turntable 360° Inspection*) sebelum tahap berikutnya dimulai.

```mermaid
flowchart LR
    M0["Milestone 0: Repo Drive D + Docs + GitHub"] --> T1["Tahap 1: 4 Rider 1:6 + 4 Motor Mekanik + Garasi 3D 360°"]
    T1 --> G1{"ACC Pengguna Tahap 1"}
    G1 -->|"Lanjut"| T2["Tahap 2: Diorama 8 Hero Landmarks + Viewer 360°"]
    T2 --> G2{"ACC Pengguna Tahap 2"}
    G2 -->|"Lanjut"| T3["Tahap 3: Traffic, Rel Batara Kresna & Halangan"]
    T3 --> G3{"ACC Pengguna Tahap 3"}
    G3 -->|"Lanjut"| T4["Tahap 4: Integrasi Balap, Optimasi FPS & Rilis Final"]
```

---

## Milestone 0 — Fondasi Repo Drive D, Dokumentasi & GitHub ✅
- [x] Buat folder mandiri `D:\geber-slamet-riyadi-3d` dari fondasi v5 yang sudah lulus uji.
- [x] Salin 4 *visual design sheet* yang disetujui ke `docs/assets/`.
- [x] Tulis lengkap `DESIGN.md`, `PRD.md`, `IMPLEMENTATION_PLAN.md`, `RULES.md`, `AGENTS.md`, `SPEC.md`, dan `README.md`.
- [x] Verifikasi `npm install`, `typecheck`, `test`, `build`, inisialisasi Git & push ke GitHub (`Pageone-set/geber-slamet-riyadi-3d`).

---

## Tahap 1 — 4 Rider Hybrid 1:6, 4 Motor Mekanik & Garasi 3D 360° 🔄 *(Aktif Sekarang)*
**Target:** Aset pahlawan utama (rider & motor) terlihat tajam dari jarak dekat maupun kamera chase, lalu bisa diputar 360° langsung di browser.
- [x] Perkaya tekstur pakaian prosedural (`createRiderOutfitTexture`) + tambahkan tekstur **syal Batik Solo** (`createBatikScarfTexture`) di `src/renderer3d/textures.ts`.
- [x] Upgrade `src/renderer3d/bikeBuilder.ts` (**0 `BoxGeometry`**):
  - **Roda & Rem:** kaliper rem metalik, *axle nut caps*, dan ban *whitewall* khusus `vespa`.
  - **Inti Mekanik:** *crankcase*, blok silinder miring dengan 5 sirip pendingin, radiator depan + selang pendingin, *footpeg*, rantai + gir belakang (`sport`/`bebek`), *triple clamp*, tuas rem/kopling, panel speedometer, *tail-tidy*.
  - **Detail Spesifik per Kelas:** *windscreen* transparan (`sport`/`matic`), proyektor lampu ganda, *twin yellow coilover shocks* + tabung gas (`bebek`), *beading* krom, *springer fork* & kisi tepong + ban serep *whitewall* (`vespa`).
  - **Rider 2-Segmen (1:6 Hybrid *Lokal Road Rash*):** sendi siku (`leftElbow`/`rightElbow`) & lutut (`leftKnee`/`rightKnee`) tertekuk natural sehingga tangan menggenggam stang & kaki menapak *footpeg*; layering hoodie/rompi denim (`sport`), *sling bag* + pita cyan (`matic`), *speed hump* + *knee sliders* (`bebek`), parka olive + syal Batik Solo (`vespa`).
  - **Animasi:** *jab* pukul dengan siku melurus, tendang samping dengan lutut melurus, selebrasi finish, kibaran syal/pita halus di *idle* maupun kecepatan tinggi.
- [x] Bangun **Garasi 3D 360° Turntable** (`src/renderer3d/garageScene.ts` + `src/components/GaragePreview3D.tsx`) yang diakses dari tombol **`INSPEKSI GARASI 3D 360°`** di `LobbyScreen.tsx`:
  - Orbit 360° (`OrbitControls` + damping + auto-rotate), zoom, 3 preset kamera (`3/4 Depan`, `Kamera Balap`, `Samping`), 3 tema waktu (`Malam`/`Senja`/`Pagi`), 5 pose (`Idle`, `NOS`, `Pukul`, `Tendang`, `Finish`), info jumlah segitiga *real-time*, dan kartu stat 4 motor.
- [x] Verifikasi (`typecheck`, `test`, `build`, `0 BoxGeometry`, `0 raw hex`, CSP/DO check), commit & push Tahap 1 ke GitHub, deploy ke Cloudflare Workers.

> **🛑 GERBANG ACC TAHAP 1:** Berhenti di sini dan minta umpan balik pengguna setelah mencoba **Garasi 3D 360°**. Jangan mulai Tahap 2 sebelum Tahap 1 disetujui!

---

## Tahap 2 — Rebuild Diorama 8 Hero Landmarks + Landmark 360° Viewer ⏳
**Target:** Memperkaya seluruh 8 gedung ikonik Jalan Slamet Riyadi agar sebanding dengan `docs/assets/ds_sheet_landmarks.jpg`.
- Upgrade `src/renderer3d/landmarkBuilder.ts`:
  - **Stasiun Purwosari:** detail lengkung peron, kisi jendela & papan nama NIS.
  - **Solo Grand Mall:** sudut kaca melengkung, teras hijau, sirip merah & sabuk neon cyan tajam.
  - **Loji Gandrung:** tangga grand podium, balustrad, pilar Dorik ber-kapital & jendela krepyak hijau.
  - **Taman Sriwedari & GWO:** Joglo 2-tingkat cekung + mahkota bubungan (*molo*) & lentera pendopo.
  - **Radya Pustaka & Danar Hadi:** proporsi fasad Indis klasik & panel batik bertekstur tinggi.
  - **Koridor Ngarsopuro & Terowongan Neon:** kabel *catenary* realistis & struktur rangka lengkung baja-neon.
  - **Bundaran Gladag:** Bank Indonesia Solo (pilaster, jendela lengkung, kubah berusuk + *spire finial*), Benteng Vastenburg (bastion oktagonal beratap kerucut + *merlon* bata VOC), Patung Slamet Riyadi di podium air mancur.
- Tambahkan tab **Inspeksi Landmark 360°** agar pengguna dapat meninjau setiap diorama.

> **🛑 GERBANG ACC TAHAP 2:** Minta persetujuan pengguna sebelum Tahap 3.

---

## Tahap 3 — Rebuild Traffic, Kereta Batara Kresna & Halangan ⏳
**Target:** Seluruh aset bergerak & *props* lintasan sesuai `docs/assets/ds_sheet_obstacles.jpg`.
- Perkaya `createTrafficMesh` & `createBataraKresnaTrain` (detail jendela, kaca depan lengkung, lampu HDR, tekstur batik tipis pada Bus BST, boks delivery Ojol berlabel warna, gerbong Batara Kresna berlapis).
- Perkaya visual & animasi lampu peringatan merah berkedip di tepi Rel Batara Kresna, *barier roadworks* yang hancur berkeping saat `NOS Lv.2/3`, tenda angkringan Citywalk Utara, serta *Jump Ramp* & *Barrel-Roll Ramp* bercahaya.
- Tambahkan tab **Inspeksi Halangan 360°**.

> **🛑 GERBANG ACC TAHAP 3:** Minta persetujuan pengguna sebelum Tahap 4.

---

## Tahap 4 — Integrasi Penuh Balapan, Optimasi FPS & Rilis Final ⏳
- Uji lintas perangkat (Desktop & HP portrait/landscape) termasuk multiplayer room 2+ klien & bot AI.
- Profiling draw-call/segitiga agar stabil di **`< 55 draw calls`** & **`< 38.000 tris/frame`** pada mode *Balanced/Ultra* serta super mulus di mode *Lite*.
- Audit keamanan akhir, final GitHub release tag, dan final deploy Cloudflare Workers.
