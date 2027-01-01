# RULES.md — Aturan Teknis, Visual & Keamanan

Dokumen ini mengikat seluruh pengembangan **Geber Slamet Riyadi 3D** (*Jalur 1: Pure Procedural Three.js*).

## 1. Aturan Visual & Geometri (Jalur 1)
1. **0 File `.glb` / Akun Eksternal Berbayar:** Seluruh aset 3D (motor, rider, landmark, traffic, kereta, halangan) wajib dibangun secara prosedural dengan Three.js dan tekstur `CanvasTexture`.
2. **0 `new THREE.BoxGeometry` pada Aset Bergerak:** File `src/renderer3d/bikeBuilder.ts` wajib memiliki **0** pemanggilan `new THREE.BoxGeometry` (gunakan `Torus`, `Tube`, `Capsule`, `Sphere`, `Cylinder`, `Lathe`, atau `Extrude` ber-bevel).
3. **0 Raw Hex di Komponen UI:** File `src/components/*.tsx` dilarang memuat kode warna hex mentah (`#RGB` / `#RRGGBB`). Semua warna UI wajib merujuk CSS custom properties dari `src/styles/tokens.css`.
4. **Build Bertahap + Gerbang ACC:** Jangan menggabungkan beberapa tahap besar sekaligus. Selesaikan satu tahap → verifikasi → sediakan inspeksi 360° → tunggu ACC pengguna.

## 2. Invarian Koordinat 3D & Orientasi Geografi Solo
1. **Arah Maju Native Three.js:** Wajib selalu **`-Z` maju** (`worldZ = -zm`) dan **`+X` kanan layar** (`worldX = getRoadCenterX(zm) + laneX * 8`).
2. **Yaw Lintasan:** `getRoadYawAt(zm) = Math.atan2(-dx, 2 * eps)` dengan winding ribbon menghadap ke atas (`(a, b, c), (b, d, c)`).
3. **Orientasi Model Motor:** Seluruh geometri lokal motor menghadap `+Z`, lalu dibungkus `modelGroup` dengan `modelGroup.rotation.y = Math.PI` di dalam `tiltGroup` agar belok, *lean*, dan sisi pukulan kiri/kanan selalu akurat.
4. **Jalan Datar:** Pertahankan `getRoadElevationY = 0` (sesuai kontur asli Slamet Riyadi) agar `PlanarMirrorRenderer` bebas *clipping* dan distorsi.
5. **Geografi Slamet Riyadi (Barat → Timur):**
   - **Kiri (Utara `-X`):** RST DKT, Solo Grand Mall, Citywalk Utara, Koridor Ngarsopuro, Bank Indonesia Solo.
   - **Kanan (Selatan `+X`):** Rel Batara Kresna, Stasiun Purwosari, Loji Gandrung, Taman Sriwedari, Museum Radya Pustaka, House of Danar Hadi, Benteng Vastenburg.

## 3. Invarian Rendering Pipeline
1. **Aspal Basah 100% Opaque:** Material aspal utama wajib `transparent: false, depthWrite: true` dengan refleksi planar disuntikkan melalui shader (`PlanarMirrorRenderer`), bukan `THREE.Reflector` datar yang menembus trotoar.
2. **Safe Post-Processing FBO:** `EffectComposer` wajib memakai pemeriksaan aman (`samples: 0` + fallback `UnsignedByteType` bila `HalfFloatType` gagal) agar tidak menyebabkan layar hitam di GPU mobile/terintegrasi.
3. **WebGL Lifecycle Stabil:** `useEffect` inisialisasi renderer di `RaceArena.tsx` tidak boleh bergantung pada perubahan `room?.phase` (`countdown → racing → finished`) supaya context WebGL tidak dihancurkan di tengah balapan.
4. **Resource Disposal:** Semua viewer tambahan (seperti `garageScene.ts`) wajib memanggil `.dispose()` pada controls, geometries, materials, textures, PMREM, dan `WebGLRenderer` saat unmount.

## 4. Arsitektur, Keamanan & Cloudflare Workers
1. **Shared Pure Engine:** Folder `src/shared/` wajib **0-DOM** (tidak boleh mengimpor `window`, `document`, `three`, atau React) agar bisa dipakai bersama oleh frontend, Vitest, dan Cloudflare Worker.
2. **Validasi WebSocket Ketat:** Setiap pesan masuk di `worker/raceRoom.ts` wajib dibatasi ukuran (`<= 4096 bytes`) dan divalidasi dengan `Zod .strict()`.
3. **Content Security Policy:** Pertahankan `public/_headers` dengan `connect-src 'self' ws: wss:`, `script-src 'self'`, `object-src 'none'`, dan `frame-ancestors 'none'`.
4. **Zero Secrets in Repo:** Dilarang meng-commit `.env`, `.dev.vars`, token API, atau kredensial Cloudflare/GitHub.
5. **Cloudflare DO Migration Immutability:**
   - Pertahankan `"name": "geber-road-race"` di `wrangler.jsonc`.
   - Satu SQLite-backed Durable Object `RaceRoom` per kode room 4-huruf (WebSocket Hibernation API: `acceptWebSocket`, `serializeAttachment`).
   - Jangan mengubah atau menghapus blok migration `"tag": "v1", "new_sqlite_classes": ["RaceRoom"]`.
   - Jangan menimpa Custom Domain yang sudah diatur di Dashboard Cloudflare.

## 5. UX Mobile & Aksesibilitas
1. Overlay layar penuh (`LobbyScreen`, `GaragePreview3D`, `PodiumOverlay`) wajib berada di luar canvas dengan `fixed inset-0 overflow-y-auto`, `min-h-[100dvh]`, dan padding `env(safe-area-inset-bottom)`.
2. Kontrol sentuh & kanvas interaktif (`GaragePreview3D`, `TouchControls`) wajib memakai `touch-action: none`.
3. Hormati preferensi `prefers-reduced-motion` untuk mengurangi guncangan kamera dan efek ekstrem.
