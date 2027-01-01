# PRD.md — Product Requirements Document

**Nama Produk:** Geber Slamet Riyadi 3D (*Road Rash × Asphalt Edition*)  
**Versi Dokumen:** 1.0 (Jalur 1 — Pure Procedural Three.js, Bertahap)  
**Platform:** Web Browser (Desktop & Mobile HP) · Hosting: Cloudflare Workers + Durable Objects

---

## 1. Visi Produk & Tujuan

Menghadirkan pengalaman game balap motor 3D multiplayer yang ringan, autentik khas **Kota Solo (Jalan Brigjen Slamet Riyadi)**, bisa langsung dimainkan di browser HP maupun PC **tanpa instalasi aplikasi**, dengan biaya infrastruktur minimal (Cloudflare Workers free-tier friendly) dan kualitas visual tinggi **100% procedural Three.js** (tanpa ketergantungan file `.glb` atau akun API eksternal).

## 2. Target Pengguna
- **Pemain Kasual / Mobile (HP):** Ingin langsung balapan *solo* atau *mabar* bareng teman lewat tautan 4 huruf tanpa login rumit, dengan kontrol sentuh responsif yang tidak menutupi layar.
- **Pemain Kompetitif / Desktop:** Menyukai kombinasi kontrol *arcade drift*, *timing NOS 3-tier*, *barrel roll*, dan duel jarak dekat *Road Rash* menggunakan keyboard.
- **Kreator / Reviewer Aset:** Membutuhkan **Garasi 3D 360° Turntable Inspector** agar tiap tahap pembuatan model (Motor/Rider → Landmark → Halangan) bisa diputar, diperbesar, dan disetujui sebelum lanjut.

## 3. Core Gameplay Loop

1. **Lobby & Garasi 3D 360°:**
   - Pilih nama pembalap, pilih 1 dari 4 motor (`sport`, `matic`, `bebek`, `vespa`), pilih tema waktu (`malam`, `senja`, `pagi`).
   - Klik **`INSPEKSI GARASI 3D 360°`** untuk memutar motor & rider 360°, uji 5 pose animasi (`Idle`, `NOS`, `Pukul`, `Tendang`, `Finish`), lalu kembali memakai motor pilihan.
   - Main **Solo (vs Bot AI)** atau **Buat / Gabung Room Online** (kode 4 huruf, maks. 6 pemain + opsi bot pengisi otomatis).
2. **Start Purwosari → Gladag (4.800 m):**
   - Lintasan 4 lajur aspal utama (`-8 m .. +8 m`), plus **Shortcut Citywalk Utara** (`-14.8 .. -8.05 m`) di koridor Ngarsopuro dan **Rel Kereta Batara Kresna** (`+8.05 .. +12.4 m`) di sisi Selatan.
3. **Aksi Road Rash × Asphalt:**
   - **Melee Combat:** Pukul Kiri (`Q`), Pukul Kanan (`E`), Tendang (`F`). Serangan mengurangi *Balance* lawan; saat *Balance = 0* lawan mengalami **Wipeout** dan penyerang mendapat kredit **`TAKEDOWN`**. Menendang lawan ke jalur Kereta Batara Kresna saat kereta melintas memicu **`RAIL TAKEDOWN!` (+55% NOS)**.
   - **3-Tier NOS:** Gauge terisi dari *drift*, *slipstream*, mendarat dari *ramp*, *boost pad*, dan *takedown*. Tekan `Spasi` / tombol NOS untuk menyalakan:
     - **Lv.1 (Cyan):** Akselerasi cepat.
     - **Lv.2 (Oranye):** Kecepatan tinggi + mampu menghancurkan barier *roadworks*.
     - **Lv.3 (Magenta Shockwave):** Kecepatan puncak + gelombang kejut energi.
   - **Stunts & Item:** Melintasi *Jump Ramp* (lompat vertikal) dan *Barrel-Roll Ramp* (putar 360° di udara). Mengambil **Crate `?`** memberi item acak (**Nitro**, **Geber Brong**, atau **Oli Tumpah**).
4. **Finish Bundaran Gladag & Podium:**
   - Melewati gapura neon finish memicu animasi selebrasi tangan kanan rider, menampilkan tabel peringkat lengkap (waktu finish + jumlah *Takedown*), serta opsi **Rematch** atau **Kembali ke Lobby**.

## 4. Kebutuhan Fungsional (Functional Requirements)

| ID | Kebutuhan | Prioritas |
|---|---|---|
| FR-01 | 4 motor & 4 rider Hybrid 1:6 dapat dipilih & diinspeksi 360° di Garasi 3D sebelum balapan | P0 (Tahap 1) |
| FR-02 | Lobby mendukung mode **Solo vs Bot** dan **Room Online 2–6 pemain** dengan kode 4 huruf + link undangan | P0 (Tersedia) |
| FR-03 | Sinkronisasi multiplayer real-time WebSocket via `RaceRoom` SQLite Durable Object (WebSocket Hibernation API) | P0 (Tersedia) |
| FR-04 | Fisika bersama (`src/shared/physics3d.ts`) mencakup kecepatan, belok, *ramp*, *barrel roll*, *melee*, *NOS 3-tier*, *balance/wipeout*, dan bahaya rel kereta | P0 (Tersedia) |
| FR-05 | 3 pilihan tema waktu (`Malam Volumetrik` default, `Senja Jingga`, `Pagi Cerah`) & 3 tingkat kualitas (`LITE / STD / ULTRA`) | P1 (Tersedia) |
| FR-06 | Auto-detect kontrol sentuh pada perangkat HP/tablet + toggle manual `TOUCH ON / KEYS` di HUD | P0 (Tersedia) |
| FR-07 | Rebuild diorama 8 Hero Landmarks Slamet Riyadi sesuai `ds_sheet_landmarks.jpg` + tab Viewer 360° Landmark | P1 (Tahap 2) |
| FR-08 | Rebuild Traffic, Kereta Batara Kresna + palang berkedip, Barier Destructible & Tenda Angkringan sesuai `ds_sheet_obstacles.jpg` | P1 (Tahap 3) |

## 5. Kebutuhan Non-Fungsional (Non-Functional Requirements)
- **Performa:** Target `60 FPS` di desktop modern dan `30–60 FPS` di HP kelas menengah (`< 55 draw calls`, `< 38.000 tris/frame` pada balapan aktif).
- **Responsivitas Mobile:** Mendukung orientasi portrait & landscape tanpa teks/tombol terpotong (`min-h-[100dvh]`, `env(safe-area-inset-bottom)`, `touch-action: none`).
- **Keamanan:** Validasi ketat Zod `.strict()` pada semua pesan WebSocket (`<= 4096 bytes`), header CSP ketat di `public/_headers`, tidak ada rahasia/API key di bundle klien.
- **Reliabilitas WebGL:** Transisi `countdown → racing → finished` tidak boleh menghancurkan WebGL context; fallback aman ke `UnsignedByteType` bila GPU tidak mendukung `HalfFloatType` FBO.

## 6. Kriteria Penerimaan per Tahap (Acceptance Criteria)
- **Tahap 1 (Motor + Rider + Garasi 3D):** 4 rider tampil proporsional 1:6 dengan siku/lutut tertekuk memegang stang & footpeg; 4 motor memiliki detail mekanik berlapis (sirip mesin, radiator, kaliper rem, rantai/gir, windscreen transparan, shock/springer); `0 new THREE.BoxGeometry` di `bikeBuilder.ts`; Garasi 3D 360° berfungsi mulus di desktop & HP; pengguna memberi **ACC Tahap 1**.
- **Tahap 2 (8 Hero Landmarks):** Seluruh 8 landmark utama sesuai `ds_sheet_landmarks.jpg` dan orientasi geografi Utara/Selatan Slamet Riyadi; pengguna memberi **ACC Tahap 2**.
- **Tahap 3 (Traffic, Rel & Halangan):** Traffic, kereta 2-gerbong + lampu palang berkedip, barier destructible, tenda angkringan, dan ramp sesuai `ds_sheet_obstacles.jpg`; pengguna memberi **ACC Tahap 3**.
- **Tahap 4 (Integrasi & Rilis Final):** Lulus seluruh `typecheck`, `test`, `build`, inspeksi mobile & desktop, push rilis GitHub, dan deploy live Cloudflare Workers.
