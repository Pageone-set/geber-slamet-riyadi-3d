# DESIGN.md — Geber Slamet Riyadi 3D (*Jalur 1: Pure Procedural Three.js*)

> **Status:** Terkunci (Disetujui) · **Arah Gaya:** *Solo Neon-Heritage* × *Road Rash* × *Asphalt*  
> **Metode Aset:** **Jalur 1 — 100% Pure Procedural Three.js** (0 file `.glb`, 0 akun/API eksternal berbayar)

---

## 1. Identitas Brand & Bahasa Visual

**Geber Slamet Riyadi 3D** memadukan ketegangan balap motor malam *Road Rash* (pukul, tendang, senggol, *takedown*) dengan kecepatan & efek *Asphalt* (*3-tier NOS*, lompatan *ramp*, *barrel roll*, pantulan aspal basah) di koridor legendaris **Jalan Brigjen Slamet Riyadi, Solo** (Purwosari → Bundaran Gladag, **4.800 m**).

### 5 Prinsip Visual Utama
1. **Zero Raw Boxes pada Aset Bergerak:** Seluruh karakter, motor, traffic, kereta Batara Kresna, dan stunt props dibangun dari geometri organik (`Torus`, `Tube(CatmullRomCurve3)`, `Capsule`, `Sphere`, `Lathe`, `Extrude` ber-bevel).
2. **Solo Neon-Heritage Contrast:** Palet *cyber-neon* modern (cyan `#22d3ee`, magenta `#e879f9`, oranye `#ff6a00`) selalu dikawinkan dengan material *heritage Jawa* (bata terakota VOC, emas kuningan, kayu jati tua, plester putih Indis, motif Batik Solo).
3. **Readability `< 250 ms`:** Pada kecepatan `200+ km/jam`, warna HDR langsung membedakan **Bahaya Fatal** (merah/kuning berkedip), **Traffic/Slowdown** (oranye/hijau/ungu), dan **Boost/Stunt** (cyan/magenta/emas).
4. **Prioritas *Rear Silhouette*:** 95% waktu balap menampilkan punggung rider dan buritan motor, sehingga detail helm belakang, tas selempang, punuk balap, syal/pita berkibar, knalpot ganda, dan *ring velg* HDR dirancang menonjol dari kamera *chase*.
5. **Dual Rendering Pipeline (PBR + Selective Bloom):** Hanya bodi cat/helm yang diberi `clearcoat: 0.92`, dan hanya *focal point* (`toneMapped: false`, warna > `1.02`) yang memicu *UnrealBloomPass*.

---

## 2. Arsitektur 3-Layer CSS Design Tokens (`src/styles/tokens.css`)

Seluruh komponen React UI (`src/components/*.tsx`) **wajib** memakai variabel CSS dari 3 lapis token — **0 raw hex di TSX**.

### Layer 1 — Primitive Tokens (Nilai Mentah)
| Token | Nilai | Peran |
|---|---|---|
| `--p-ink` | `#1a1210` | Tinta komik / border tegas |
| `--p-paper` | `#fff7e1` | Kertas hangat |
| `--p-asphalt` | `#262936` | Warna dasar aspal |
| `--p-night` | `#0f1220` | Latar malam utama |
| `--p-slate` | `#32374c` | Permukaan panel/card |
| `--p-yellow` | `#ffd000` | Aksen kuning utama |
| `--p-amber-400` | `#fbbf24` | Emas hangat *heritage* |
| `--p-orange` | `#ff6a00` | Oranye NOS Lv.2 / peringatan |
| `--p-red` | `#e62e2d` | Merah *combat* / bahaya |
| `--p-red-dark` | `#a61515` | Bayangan merah |
| `--p-teal` | `#14b8a6` | Aksen sekunder |
| `--p-cyan-400` | `#22d3ee` | Cyan kecepatan / NOS Lv.1 |
| `--p-magenta-500` | `#e879f9` | Magenta NOS Lv.3 / barrel roll |
| `--p-blue` | `#2563eb` | Aksen biru |
| `--p-green` | `#22c55e` | Status aktif / bot ON |
| `--p-purple` | `#7c3aed` | Tombol gabung room |
| `--p-white` | `#ffffff` | Teks utama |
| `--p-glass-dark` | `rgba(15, 18, 32, 0.72)` | Permukaan glass HUD |
| `--p-glass-border` | `rgba(255, 255, 255, 0.22)` | Border glass halus |

### Layer 2 — Semantic Tokens
- `--race-bg`, `--race-surface`, `--race-ink`, `--race-white`, `--race-red`, `--race-green`, `--race-purple`
- `--hud-accent-speed` (`--p-cyan-400`), `--hud-accent-nos-1` (`--p-cyan-400`), `--hud-accent-nos-2` (`--p-orange`), `--hud-accent-nos-3` (`--p-magenta-500`), `--hud-accent-combat` (`--p-red`), `--hud-heritage-warm` (`--p-amber-400`), `--hud-surface-glass`, `--hud-border-glass`.

### Layer 3 — Component Tokens
- `--speedo-ring-active`, `--speedo-numeral-font`
- `--btn-strike-bg`, `--btn-nos-ready-bg`
- `--race-border`, `--race-shadow`, `--race-shadow-sm`, `--race-shadow-lg`
- Tipografi: `--font-display` (`'Bangers'`, Impact) & `--font-body` (`'Plus Jakarta Sans'`).

---

## 3. Token Material 3D PBR & HDR Emissive

| Token Material 3D | Spesifikasi Three.js | Penggunaan |
|---|---|---|
| **Clearcoat Paint** | `MeshPhysicalMaterial` (`clearcoat: 0.92`, `clearcoatRoughness: 0.08–0.10`, `metalness: 0.4–0.76`, `roughness: 0.14–0.18`) | Fairing motor, helm glossy, apron Vespa |
| **Brushed Chrome / Gold** | `MeshStandardMaterial` (`metalness: 0.88–0.94`, `roughness: 0.14–0.20`) | Velg, knalpot, fork springer, spion, bezel lampu |
| **Tinted Windscreen** | `MeshPhysicalMaterial` (`transparent: true`, `opacity: 0.48–0.56`, `roughness: 0.08`, `clearcoat: 1.0`) | Visor/windshield Sport & Matic |
| **Rubber Tire / Seat** | `MeshStandardMaterial` (`roughness: 0.72–0.86`, `metalness: 0.08–0.10`) | Ban gambot, jok ergonomis |
| **HDR Boost / Safe** | `MeshBasicMaterial` (`#22d3ee × 2.1–2.5`, `toneMapped: false`) | Ring velg Matic, NOS Lv.1, Boost Pad, Jump Ramp |
| **HDR Shockwave** | `MeshBasicMaterial` (`#e879f9 × 2.4–2.5`, `toneMapped: false`) | NOS Lv.3, Barrel-Roll Ramp, Finish Arch |
| **HDR Danger / Combat** | `MeshBasicMaterial` (`#ff6a00` / `#ff2244 × 2.4–2.6`, `toneMapped: false`) | Lampu rem, barier, NOS Lv.2, goggles Cakil |
| **Heritage Brick / Tile** | `MeshStandardMaterial` (`map + normalMap Sobel 1.5–2.4 + roughnessMap`) | Benteng Vastenburg, genteng Joglo/Indis |
| **Wet Asphalt Opaque** | `MeshStandardMaterial` (`transparent: false`, `depthWrite: true`) + patch `PlanarMirrorRenderer` | Permukaan jalan utama Slamet Riyadi |

---

## 4. Sistem Karakter — 4 Rider Hybrid 1:6 (*Lokal Road Rash*)

Arah desain terkunci adalah **Opsi 2 — Hybrid 1:6 *Lokal Road Rash***: proporsi atletis dewasa (non-chibi) khas anak motor Indonesia yang dipadukan dengan **aksen glow HDR tipis** pada visor/goggles serta **pita/syal dinamis** agar tetap mencolok di mode **Malam Volumetrik**.

![Referensi Visual 4 Karakter Hybrid 1:6 Lokal Road Rash](docs/assets/char_var_b_lokal_roadrash.jpg)

### Anatomi Artikulasi 2-Segmen (Tahap 1)
- **Pinggul/Pelvis** duduk akurat di atas jok motor.
- **Tungkai 2-Segmen (`leftLeg`/`rightLeg` → `leftKnee`/`rightKnee`):** paha miring → sendi lutut (+ *knee slider* hitam untuk `bebek`) → betis turun → sepatu/boot 2-bagian menapak di *footpeg* / dek kaki.
- **Torso Atletis + Leher + Bahu Bulat + Layering Kostum** (hoodie/kerah/lapel rompi/punuk balap/tas selempang/syal batik).
- **Lengan 2-Segmen (`leftArm`/`rightArm` → `leftElbow`/`rightElbow`):** lengan atas → sendi siku tertekuk → lengan bawah → sarung tangan menggenggam stang (*grip*).

| Kelas Motor | Persona Karakter | Helm & Glow HDR | Outfit & Siluet Tampak Belakang | Detail Khas Tahap 1 |
|---|---|---|---|---|
| **`sport`** | **Streetfighter Cakil** | Helm **Cakil matte-black** ber-moncong tajam + strap & **goggles oranye HDR** | **Rompi denim gelap** tanpa lengan di atas hoodie hitam + patch banteng emas punggung | Lengan bawah kulit + sarung tangan *fingerless*, tudung hoodie terlipat di belakang leher, boot tempur |
| **`matic`** | **Sunmori Techwear** | Helm **full-face cyan glossy** + visor gelap bergaris **cyan HDR** + **pita cyan berkibar** | Jaket **windbreaker teal-putih** + **tas selempang hitam diagonal** di punggung | Tali & gesper logam tas selempang, kerah tinggi *techwear*, *joggers* & *chunky sneakers* |
| **`bebek`** | **Joki Road Race** | Helm **aero crimson glossy** + **spoiler emas belakang** + visor **amber HDR** | **Wearpack kulit merah-kuning-putih** pas badan + **punuk aerodinamis punggung** | *Shoulder armor*, *knee sliders* hitam, striping balap prosedural, boot balap |
| **`vespa`** | **Scooterist Bogo Solo** | Helm **Bogo cokelat glossy** + *trim* jahitan + **aviator goggles krom amber HDR** | **Parka militer olive** + **syal Batik Solo (tekstur prosedural) berkibar** | Kerah parka terlipat, saku penutup, celana jeans biru terlipat, sneakers kanvas |

### Animasi Reaktif State
- **Idle / Cruise:** Tangan menggenggam stang, syal/pita berkibar halus (`sin(time)`).
- **NOS:** Kecerahan visor/goggles meningkat, pita/syal berkibar cepat.
- **Pukul (`Q/E`):** Bahu mengayun keluar, siku melurus membentuk *jab* Road Rash tegas.
- **Tendang (`F`):** Pinggul mengayun keluar, lutut melurus membentuk tendangan samping.
- **Finish:** Tangan kanan terangkat tinggi merayakan kemenangan di Bundaran Gladag.

---

## 5. Sistem 4 Motor Procedural Detail Tinggi

![Referensi Visual 4 Motor Procedural Organic 3D](docs/assets/ds_sheet_motorcycles.jpg)

Seluruh motor dibangun **tanpa `BoxGeometry`** dari modul mekanik berlapis:
1. **Roda Gambot & Sistem Rem:** Ban `TorusGeometry`, *dual glowing rim ring* HDR, *hub barrel*, 10–12 jari-jari logam, *disc brake rotor* krom, **kaliper rem metalik**, dan *axle nut caps* (+ **ban *whitewall*** untuk `vespa`).
2. **Inti Mesin Mekanik:** *Crankcase* + silinder miring + **5 sirip pendingin horizontal** + **radiator depan + selang pendingin lengkung** + **pijakan kaki (*footpeg*) metalik** + **rantai & gir belakang** (`sport` & `bebek`).
3. **Kemudi & Kokpit:** *Triple clamp*, stang lengkung + *grip* neon, tuas rem/kopling, panel instrumen speedometer bulat, dan spion oval.
4. **Tail-Tidy & Knalpot:** Lampu rem HDR, dudukan pelat nomor belakang, knalpot lengkung krom/emas + pelindung panas + api NOS 3-tier (`ConeGeometry` aditif).
5. **Pita Angin (*Speed Ribbons*):** 2× `TubeGeometry` aerodinamis yang muncul pada kecepatan tinggi / NOS.

| Kelas | Nama Motor | Warna Utama | Ring Velg HDR | Ciri Mekanik Khas |
|---|---|---|---|---|
| **`sport`** | **Banteng Herex** | Crimson metalik + Emas | Oranye Api (`#ff6a00`) | Fairing tajam berlapis, *windscreen* transparan gelap, *dual projector headlight*, rangka trellis emas terbuka, aksen tanduk banteng emas, knalpot ganda tinggi |
| **`matic`** | **Futura Neo** | Pearl White + Emas | Cyan Neon (`#22d3ee`) | Apron depan lebar, *windscreen touring* bening tinggi, dek kaki rata luas, DRL split LED, *trim* bumerang emas, blok transmisi CVT kiri, *grab rail* belakang |
| **`bebek`** | **Garuda Road Race** | Crimson metalik + Emas | Emas Hangat (`#fbbf24`) | Rangka *underbone* ramping, sayap pelindung kaki aero, **twin shock kuning ber-per koil + tabung gas emas**, knalpot *high-mount* berpelindung krom |
| **`vespa`** | **Tulang Klasik** | Olive metalik + Krom | Magenta (`#e879f9`) | *Legshield* baja ber-*beading* krom, lampu bulat krom, **suspensi depan *springer* koil krom**, tepong *teardrop* dengan kisi ventilasi, rak belakang krom + **ban serep *whitewall*** |

---

## 6. Sistem 8 Hero Landmarks & 5 Modular Fillers (Jalan Slamet Riyadi)

![Referensi Visual 8 Hero Landmarks Jalan Slamet Riyadi Solo](docs/assets/ds_sheet_landmarks.jpg)

Arah lintasan **Barat → Timur (Purwosari → Gladag, 4.800 m)** dengan permukaan datar **`Y = 0`** untuk pantulan planar bersih tanpa *glitch*.

| # | Landmark | Posisi & Sisi (Native `-Z` Maju) | Elemen Arsitektur 3-Tier (Target Tahap 2) |
|---|---|---|---|
| 1 | **Stasiun Purwosari** | `110 m` · **Kanan (Selatan `+X`)** | Teras peron + lengkung masuk, 7 kolom hijau NIS, kanopi kaca-hijau & atap genteng terakota |
| 2 | **Solo Grand Mall (SGM)** | `1.250 m` · **Kiri (Utara `-X`)** | Kanopi *drop-off*, podium kaca + sudut melengkung, sirip merah vertikal, *cornice* LED cyan, teras hijau |
| 3 | **Loji Gandrung** | `2.050 m` · **Kanan (Selatan `+X`)** | Tangga besar & balustrad, 6 pilar Dorik + jendela krepyak hijau, pedimen segitiga & atap perisai |
| 4 | **Taman Sriwedari & GWO** | `2.450 m` · **Kanan (Selatan `+X`)** | Lantai pendopo krem, tiang jati & lentera hangat, **atap Joglo 2-tingkat cekung** + mahkota bubungan |
| 5 | **Museum Radya Pustaka** | `2.740 m` · **Kanan (Selatan `+X`)** | Serambi simetris, 4 pilar Dorik putih gading, atap terakota PBR |
| 6 | **House of Danar Hadi** | `2.940 m` · **Kanan (Selatan `+X`)** | Fasad Indis putih, banner melengkung motif Batik Solo |
| 7 | **Ngarsopuro & Terowongan Neon** | `3.060–3.900 m` · **Kiri / Atas Jalan** | Kabel *catenary* melengkung, 84 lampion emas HDR (`InstancedMesh`), terowongan rusuk baja-neon (`3.520–3.680 m`) |
| 8 | **Bundaran Gladag** | `4.780–4.900 m` · **Poros Finish** | Gapura lengkung cyan-magenta + 5 lampu sorot volumetrik, **Patung Slamet Riyadi** perunggu, **Bank Indonesia Solo** (kubah berusuk, pilaster, jendela lengkung, puncak spire), **Benteng Vastenburg** (bata VOC & bastion oktagonal) |

**5 Modular Fillers (Instanced):** Ruko Solo (awning & balkon), Hotel Modern (LED atap & kaca emissive), Pohon Angsana (tajuk 3-cluster), Tiang Lampu Jalan (bohlam HDR + kerucut volumetrik + bendera Merah-Putih), Billboard Parodi Lokal (`KOPI NGEBUT`, `TIMLO TURBO`, `BATIK DRIFT`, `WEDANG NOS`).

---

## 7. Sistem 11 Traffic, Bahaya Rel & Stunt Props

![Referensi Visual Traffic Solo, Rel Batara Kresna, Halangan & Stunt Props](docs/assets/ds_sheet_obstacles.jpg)

| Kode Warna | Kategori | Aset | Interaksi Utama |
|---|---|---|---|
| **Merah / Kuning Berkedip** | Bahaya Fatal / Destructible | **Kereta Batara Kresna** (2 gerbong di Rel Selatan `+10.1 m` + klakson & lampu palang berkedip), **Bus BST**, **Barier Roadworks** | Kereta = wipeout / `RAIL TAKEDOWN! (+55% NOS)`; Barier hancur saat `NOS Lv.2/3` (`+12% NOS`) |
| **Oranye / Hijau / Ungu** | Traffic / Hazard | **Becak Solo**, **Motor Ojol** (+ boks *delivery*), **Angkot**, **Genangan Oli**, **Tenda Angkringan Citywalk** | Oli = *spin-out* `1.1 s` (kebal saat lompat/NOS); Tenda di jalur *shortcut* Utara |
| **Cyan / Magenta / Emas** | Boost / Stunt / Power-Up | **Jump Ramp** (cyan), **Barrel-Roll Ramp** (magenta), **Boost Pad**, **Crate `?`** | Jump = `+20% NOS` saat mendarat; Barrel Roll = 360° + `+45% NOS`; Pad = `+28% NOS`; Crate = item acak |
