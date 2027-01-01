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

## Tahap 1 — 4 Rider Hybrid 1:6, 4 Motor Mekanik & Garasi 3D 360° 🔄 *(Aktif — Dipecah per Unit)*
**Target:** Memecah seluruh motor & rider menjadi **1 file per unit** + **True PBR Material Forge** (`map + Sobel normalMap + roughnessMap`), lalu memoles detail satu per satu hingga tiap unit disetujui di Garasi 3D 360°.
- **Task 1A (`Bebek Road Race` + `Joki Road Race` + PBR Forge) ✅ *(Selesai di rilis ini)*:**
  - `src/renderer3d/materials/pbrMaterials.ts` (floor concrete/wet-sheen, tire V-tread, drilled brake disc, 2×2 carbon twill, brushed alu/bronze/steel, stitched seat, metallic Bebek fairing, aero helmet, 512px `"01"` leather wearpack + limbs).
  - Split modular: `src/renderer3d/bikes/{bebek,matic,sport,vespa}Bike.ts` & `src/renderer3d/riders/{riderShared,bebekRider,maticRider,sportRider,vespaRider}.ts`.
  - Deep polish `bebekBike.ts` (batok V runcing Ayam-Jago, reflektor + LED diamond + sein amber, belly carbon, livery fairing PBR, disc bor, muffler karbon) & `bebekRider.ts` (helm PBR + visor dark iridium + lip amber tipis, wearpack PBR `"01"` depan/belakang, armor bahu/siku/lutut karbon, boot balap lengkap).
  - Lantai studio `garageScene.ts` PBR concrete + *rim light* terangkat.
- **Task 1B (`Matic Bore-Up` + `Sunmori Techwear`) ⏳ *(Berikutnya setelah ACC 1A)*:**
  - Sculpt depan NMAX bersudut tegas, panel pearl-white/champagne-gold PBR ber-panel-line, tekstur ripstop windbreaker 512px + tas selempang PBR.
- **Task 1C (`Sport 250 / Herex` + `Streetfighter Cakil`) ⏳:**
  - Tanduk banteng emas meruncing, fairing karbon/livery PBR, tekstur rompi denim tenun 512px + emblem banteng emas PBR + otot lengan bertekstur.
- **Task 1D (`Vespa 2-Tak Modif` + `Scooterist Bogo Solo`) ⏳:**
  - Framing open-face & pencahayaan wajah, cat olive metalik ber-panel-line + jok jahit PBR, tekstur parka kanvas 512px + lipatan kain Batik Solo PBR.

> **🛑 GERBANG ACC TAHAP 1A–1D:** Minta persetujuan pengguna per unit sebelum lanjut ke Tahap 2 (8 Hero Landmarks Diorama)!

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
