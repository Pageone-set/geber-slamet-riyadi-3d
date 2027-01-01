# Geber Slamet Riyadi 3D — *Road Rash × Asphalt Edition*

Game balap motor 3D multiplayer berbasis browser sepanjang **Jalan Brigjen Slamet Riyadi, Kota Solo** (Purwosari → Bundaran Gladag, 4.800 m). Dibangun dengan **Jalur 1: 100% Pure Procedural Three.js** (tanpa `.glb`, tanpa API/akun eksternal berbayar), React 19, Vite 6, Tailwind v4, dan Cloudflare Workers + SQLite Durable Objects.

## Status Pembangunan Bertahap
- **Milestone 0:** Setup repo Drive D, dokumentasi lengkap & GitHub ✅
- **Tahap 1 (Aktif):** 4 Rider Hybrid 1:6 (*Lokal Road Rash*), 4 Motor Mekanik Detail Tinggi & **Garasi 3D 360° Turntable** 🔄
- **Tahap 2:** Rebuild Diorama 8 Hero Landmarks Slamet Riyadi + Viewer 360° ⏳
- **Tahap 3:** Rebuild Traffic, Kereta Batara Kresna & Halangan ⏳
- **Tahap 4:** Integrasi penuh, optimasi FPS Mobile/Desktop & rilis final ⏳

## Dokumentasi Lengkap
- [`DESIGN.md`](./DESIGN.md) — Design system, 3-layer CSS tokens, PBR tokens, 4 rider, 4 motor, 8 landmarks, 11 halangan
- [`PRD.md`](./PRD.md) — Kebutuhan produk, core gameplay loop, kriteria penerimaan per tahap
- [`IMPLEMENTATION_PLAN.md`](./IMPLEMENTATION_PLAN.md) — Roadmap bertahap dengan gerbang ACC pengguna
- [`RULES.md`](./RULES.md) — Aturan visual, invarian koordinat `-Z`, keamanan & Cloudflare DO
- [`SPEC.md`](./SPEC.md) — Spesifikasi arsitektur, pipeline 6-lapis Three.js, protokol WebSocket 20 Hz

## Menjalankan Lokal
```powershell
npm install
npm run dev       # Dev server Vite (mode Solo & inspeksi Garasi 3D)
npm run dev:cf    # Build + Wrangler Dev (termasuk WebSocket Room Online)
```

## Pengujian & Deploy
```powershell
npm run typecheck
npm test
npm run build
npx wrangler deploy
```
