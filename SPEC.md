# SPEC.md — Spesifikasi Teknis Arsitektur & Engine

## 1. Tech Stack
| Lapisan | Teknologi & Versi |
|---|---|
| UI Framework | React `19.0.0`, TypeScript `5.8.2`, Tailwind CSS `v4.0.14` |
| Build Tool | Vite `6.2.1` |
| 3D Engine | Three.js `0.188.0` (`EffectComposer`, `UnrealBloomPass`, `OrbitControls`, `PMREMGenerator`) |
| Validasi Protokol | Zod `3.24.2` |
| Backend / Realtime | Cloudflare Workers + SQLite Durable Objects (`RaceRoom`, WebSocket Hibernation API) |
| Testing | Vitest `3.0.8` + `jsdom` |
| Font Lokal | `@fontsource/bangers`, `@fontsource/plus-jakarta-sans` (self-hosted, lolos CSP ketat) |

## 2. Struktur Direktori
```text
geber-slamet-riyadi-3d/
├── docs/assets/                  # Visual design sheets (terkunci)
├── public/_headers               # Security & CSP headers Cloudflare Pages/Assets
├── src/
│   ├── audio/raceAudio.ts        # Procedural Web Audio synthesizer (mesin, NOS, melee, klakson kereta)
│   ├── components/
│   │   ├── LobbyScreen.tsx       # Lobby solo/room + pemilihan motor + tombol Garasi 3D
│   │   ├── GaragePreview3D.tsx   # Overlay Inspeksi Garasi 3D 360° (Tahap 1)
│   │   ├── RaceArena.tsx         # Host kanvas balap 3D, loop simulasi, sync multiplayer
│   │   ├── RaceHud.tsx           # Speedometer glass, NOS 3-tier, balance, minimap, quality toggle
│   │   ├── TouchControls.tsx     # Kontrol sentuh mobile auto-detect
│   │   └── PodiumOverlay.tsx     # Peringkat finish & rematch
│   ├── net/raceClient.ts         # Klien WebSocket + ping/reconnect
│   ├── renderer3d/
│   │   ├── bikeBuilder.ts        # 4 rider 1:6, 4 motor mekanik, traffic, kereta Batara Kresna
│   │   ├── garageScene.ts        # Engine Three.js Turntable 360° (OrbitControls + PMREM)
│   │   ├── landmarkBuilder.ts    # 8 Hero Landmarks + 5 Modular Instanced Fillers
│   │   ├── particleSystem.ts     # Percikan api, debu, asap NOS, decal retak aspal
│   │   ├── planarReflection.ts   # PlanarMirrorRenderer terinjeksi ke aspal opaque
│   │   ├── scene3d.ts            # Main 6-layer render pipeline balapan
│   │   ├── shaders.ts            # GLSL Volumetric Cone + ColorGrading & Radial Motion Blur
│   │   └── textures.ts           # Procedural PBR Canvas + 3x3 Sobel Normal Maps + Batik/Outfit
│   ├── shared/
│   │   ├── physics3d.ts          # Fisika 3D, NOS 3-tier, stunt, melee, balance, wipeout
│   │   ├── protocol.ts           # Skema Zod .strict() client ↔ server + helper room code
│   │   ├── slametRiyadi.ts       # Geometri rute Barat→Timur 4.800 m (curva, zona, landmark)
│   │   └── types.ts              # Definisi tipe data bersama
│   └── styles/
│       ├── tokens.css            # 3-layer CSS tokens
│       └── global.css            # Utility styles & comic buttons
├── tests/unit/                   # Unit tests Vitest (physics3d, protocol, slametRiyadi)
├── worker/
│   ├── index.ts                  # Routing `/api/health`, `/ws/:roomCode`, dan Static Assets
│   └── raceRoom.ts               # SQLite Durable Object per room 4-huruf (Hibernation API)
├── DESIGN.md / PRD.md / IMPLEMENTATION_PLAN.md / RULES.md / SPEC.md / AGENTS.md
└── wrangler.jsonc                # Konfigurasi Cloudflare Workers & DO migration v1
```

## 3. Pipeline Rendering 6-Lapis (`scene3d.ts`)
1. **Procedural Instancing:** Pohon Angsana, ruko, hotel, lampion Ngarsopuro (`84`), tiang lampu, bendera, dan *boost pad* di-batch menggunakan `InstancedMesh`.
2. **PBR Canvas & Sobel Normal Maps:** `textures.ts` menghasilkan albedo (`SRGBColorSpace`), linear tangent-space `normalMap` (filter Sobel 3×3), `roughnessMap`, `metalnessMap`, dan `emissiveMap` terisolasi untuk kaca mall/hotel.
3. **Opaque Planar Reflection (`planarReflection.ts`):** `PlanarMirrorRenderer` merender dunia terbalik ke *render target* cermin lalu memadukannya via `onBeforeCompile` ke shader aspal basah yang **100% opaque** (`transparent: false, depthWrite: true`).
4. **Selective HDR Bloom:** `EffectComposer` → `RenderPass` → `UnrealBloomPass` (`threshold: 1.02`) sehingga hanya material `toneMapped: false` (ring velg, NOS, visor/goggles, lampion, lampu rem, neon mall) yang berpendar.
5. **Volumetric Light Cones (`shaders.ts`):** Shader GLSL `#ifdef USE_INSTANCING` untuk sorot lampu jalan, lampu depan motor, lampu kereta Batara Kresna, dan 5 *spotlight* gapura finish Gladag.
6. **Color Grading + Radial Motion Blur + OutputPass:** `ShaderPass` gabungan untuk *teal-orange* / *cyber-night* tone grading dan *center-masked radial blur* yang meningkat saat NOS aktif.

**Tier Kualitas (`LITE / STD / ULTRA`):**
- `lite`: pixel ratio capped, bloom ringan/off, refleksi planar dimatikan untuk HP low-end.
- `balanced`: keseimbangan shadow/bloom & resolusi planar.
- `ultra` (default): resolusi penuh (DPR ≤ 2), *planar reflections*, *volumetric cones*, *bloom HDR*, *motion blur*.

## 4. Protokol WebSocket Realtime (`src/shared/protocol.ts` & `worker/raceRoom.ts`)
- **Endpoint:** `GET /api/health` (`200 OK`) & `GET /ws/:roomCode` (Upgrade WebSocket, kode 4 huruf `[A-Z0-9]{4}`).
- **Batas Keamanan:** Payload maksimum `4096 bytes`, skema `Zod .strict()`, sanitasi nickname & kode room.
- **Pesan Client → Server:** `join`, `update_profile`, `update_settings`, `start_race`, `rematch`, `state` (~20 Hz posisi/kecepatan/stunt/melee), `oil_spawn`, `melee_hit`, `item_effect`, `finish`, `ping`.
- **Pesan Server → Client:** `welcome`, `room_state`, `countdown`, `race_start`, `peer_state`, `oil_spawn`, `melee_hit`, `item_effect`, `race_finished`, `pong`, `error`.
- **Ketahanan DO:** Menggunakan `ctx.acceptWebSocket` + `serializeAttachment` sehingga room aman melewati siklus hibernasi Cloudflare.

## 5. Spesifikasi Konstanta Rute & Fisika
- **Panjang Rute:** `4.800 m` (Purwosari `0 m` → Gladag `4.800 m`).
- **Lebar Aspal Utama:** `16 m` (`-8 m .. +8 m`, `laneX ∈ [-1, +1]`).
- **Citywalk Utara (Shortcut):** `X ∈ [-14.8 m, -8.05 m]` (`laneX < -1.04`).
- **Rel Batara Kresna (Selatan):** `X ∈ [+8.05 m, +12.4 m]` (rel di `+9.3 m / +10.9 m`, pusat kereta `+10.1 m`).
- **Elevasi:** `getRoadElevationY = 0` (datar).
- **4 Profil Motor (`BIKE_SPECS`):** `sport`, `matic`, `bebek`, `vespa` dengan pembedaan `maxSpeed`, `accel`, `steerSpeed`, `meleePower`, `maxBalance`, dan `nosGain`.

## 6. Anggaran Performa (Performance Budget)
| Metrik | Target Balapan Aktif | Catatan Tahap 1 (Garasi 3D) |
|---|---|---|
| Draw Calls | `< 55` | 1 motor + 1 rider + pedestal + studio env |
| Triangles per Frame | `< 38.000 tris` | Inspeksi hero model detail tinggi (~6.000–10.000 tris/unit untuk close-up tajam) |
| File Eksternal `.glb` | `0` | 100% Pure Procedural Three.js |
| Raw `BoxGeometry` di `bikeBuilder.ts` | `0` | Diverifikasi statis tiap build |
| Raw Hex di `src/components/*.tsx` | `0` | Diverifikasi statis tiap build |

## 7. Perintah Verifikasi & Deploy
```powershell
npm run typecheck    # tsc frontend + tsconfig.worker.json
npm test             # Vitest unit tests
npm run build        # Typecheck + Vite production bundle
npx wrangler deploy  # Deploy Cloudflare Workers (menjaga Custom Domain Dashboard)
```
