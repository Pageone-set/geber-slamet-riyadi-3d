# AGENTS.md — GEBER SLAMET RIYADI 3D!!

Aturan lengkap tersimpan di [`RULES.md`](./RULES.md). Ringkasan aturan wajib:

1. **Pure Procedural (Jalur 1)**: 0 file `.glb`, **0 `new THREE.BoxGeometry`** di `src/renderer3d/bikeBuilder.ts`.
2. **Shared Pure Engine**: `src/shared/` wajib 0-DOM sehingga frontend, Vitest, dan Cloudflare Workers berbagi fisika, rute, dan skema Zod yang identik.
3. **Coordinate Invariant**: Native Three.js `-Z` maju (`worldZ = -zm`), `+X` kanan layar, jalan datar `Y = 0`, `modelGroup.rotation.y = Math.PI` di dalam `tiltGroup`.
4. **Durable Object Safety**: Satu SQLite-backed `RaceRoom` Durable Object per kode room 4-huruf (WebSocket Hibernation API). Pertahankan `name: "geber-road-race"` dan migration `v1`.
5. **Strict Validation**: Setiap pesan WebSocket dibatasi `<= 4096` bytes dan divalidasi dengan `Zod .strict()`.
6. **Token-Only Styling**: 0 raw hex di `src/components/*.tsx`; wajib pakai variabel CSS dari `src/styles/tokens.css`.
7. **Mobile Safe**: Gunakan `min-h-[100dvh]`, `fixed inset-0 overflow-y-auto` overlays, `touch-action: none` pada kontrol/kanvas interaktif, dan `env(safe-area-inset-bottom)`.
8. **Bertahap + ACC Gate**: Ikuti tahapan di [`IMPLEMENTATION_PLAN.md`](./IMPLEMENTATION_PLAN.md); berhenti di tiap gerbang ACC sebelum melanjutkan tahap berikutnya.
