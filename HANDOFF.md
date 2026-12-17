# STRATA — Prehistoric World Explorer & Paleontology Expedition Handoff

## 1. Architecture Overview

**STRATA** is a browser-native 3D paleontology expedition simulator built with **React 19**, **TypeScript**, **Tailwind CSS v4**, **Vite 8**, and **Three.js (`three` 0.187)**. All terrain, fossils, prehistoric flora, and multi-jointed fauna rigs are procedurally generated on the client using a strict **Blockbench nested-FK cuboid + `THREE.NearestFilter` pixel-art PBR** pipeline with zero external asset CDN dependencies.

### Core Subsystems

| Layer | Key Modules | Responsibility |
| --- | --- | --- |
| **App Shell & HUD** | `src/App.tsx`, `src/components/GameCanvas.tsx`, `src/components/HUD.tsx` | Main WebGL render loop, first/third-person explorer controls, photo mode, survival vitals, WCAG AA (`>= 4.5:1`) high-contrast obsidian HUD |
| **Terrain & World Streaming** | `src/engine/ChunkManager.ts`, `src/engine/TerrainNoise.ts`, `src/engine/TerrainQuadtree.ts`, `src/engine/CustomRiverSystem.ts` | Smooth heightmap quadtree terrain patches, region-specific geological strata, dynamic Eromanga Sea-Level Time Slices, and zero-seam river/coastline evaluation |
| **Procedural Fauna & Rig Optimization** | `src/engine/BlockbenchModelFactory.ts`, `src/engine/RigOptimizationUtils.ts`, `src/engine/SmartSpawner.ts`, `src/engine/BlockbenchAquaticPrey.ts`, `src/engine/CretaceousInsectsSystem.ts` | Nested-FK vertebrate rigs (dinosaurs, marine reptiles, early mammals, pterosaurs, fish, cephalopods), static bone-part geometry merging, atlas baking, distance culling, and instanced insect/fish/ammonite swarms |
| **Flora & Deep-Ocean Ecology** | `src/engine/BlockbenchFloraFactory.ts`, `src/engine/FloraLifecycleSystem.ts`, `src/engine/SolomonPelagicEcology.ts` | Instanced Mesozoic flora pools, water algae/lilies, and the Solomon Pelagic Sea volcanic plateau (Malaita pillow basalts, hydrothermal black smokers, foraminiferal ooze, radiolarian chert, OAE1a black shale, and marine snow plankton) |
| **Global 28-Site Schema & Paleo Globe** | `src/data/siteSchema.ts`, `src/data/promotedSiteRosters.json`, `src/data/speciesCatalog.ts`, `src/engine/EraWorldRegistry.ts`, `src/engine/PaleoEarthData.ts`, `src/components/PaleoEarthModal.tsx`, `src/components/MapModal.tsx` | Verified 28-site paleontological dataset, promoted static JSON rosters, interactive 3D Paleo Globe with glowing route bridges & 6 missing-link corridors, and the Australia + PNG Continent/Local Sector Explorer |
| **Survival, Harvest & Compendium** | `src/engine/CraftingSystem.ts`, `src/engine/BaseBuildingSystem.ts`, `src/engine/SurvivalSystem.ts`, `src/engine/VehicleController.ts`, `src/components/FieldGuideModal.tsx` | Resource harvesting, base building, camp resting, expedition vehicles, bio-scanner specimen cataloging, and `[G]` Compendium |

---

## 2. Completed Phases (Phases 1–10)

- **Phases 1–5 (Core World, Australia+PNG Explorer, Global 28-Site Network & Solomon Pelagic Sea)**:
  - Established smooth heightmap terrain, Australian Mesozoic land/sky/marine fauna (*Kronosaurus*, *Platypterygius*, *Umoonasaurus*, *Steropodon*, Koonwarra/Winton insects), `[M]` Continent ↔ Local Sector Map with 3 Eromanga Sea-Level Time Slices, promoted sparse-site rosters (`tremp_basin`, `aguja_bayou`, `kem_kem`), 3D Paleo Globe with 6 missing-link corridors, and the Solomon Pelagic Sea deep-ocean volcanic plateau.
- **Phase 6 (Articulated Blockbench Creature AI & Full Non-Dinosaur Cretaceous Codex)**:
  - Upgraded active zone wildlife with multi-part articulated nested-FK neck/tail chains, sculpted non-flat bellies, CPU heightfield slope-pitching, obstacle avoidance, shoreline drinking/browsing, and non-dinosaur Cretaceous codex coverage (fungi, insects, early mammals, marine & freshwater reptiles).
- **Phase 7 (Realistic PBR Visual Overhaul)**:
  - Enabled `ACESFilmicToneMapping`, `PCFShadowMap` sunlight shadows, warm hemisphere/rim lighting, atmospheric sky dome gradient with 2-layer sunlit volumetric cumulus clouds, animated 512×512 Sobel normal-mapped water ripples, 512×512 procedural PBR ground textures (wet tideline sand, claypan, forest loam, bedrock), and 512×512 hero creature PBR textures with 64×64 glossy wet eyes — with strictly zero undefined `bumpMap`/`normalMap`/`roughnessMap` properties.
- **Phase 8 (Core Gameplay Loop: 3-Stage Excavation, Fishing, Campfire & Day/Night Cycle)**:
  - Added 3-stage `[1]` Rock Hammer overburden chipping + `[5]` Bio-Scanner fossil extraction unlocking **Museum Specimen** badges and 3D shelf displays inside `[G]` Compendium (`src/data/museumSpecimens.ts`, `src/components/SpecimenMiniCanvas.tsx`).
  - Enabled `[3]` Spear & `[4]` Bow fishing targeting aquatic prey while protecting scanned friendly study subjects, functional Campfire Hearth cooking (`rawFish`, **Algal Rations**, water desalination), `[B]` Build Grid Snap with **Field Beacon**, continuous Day/Night solar cycle with polar aurora, `[L]` Headlamp toggle, and monsoon rain hydration refill.
- **Phase 9 (Deep-Time Gate Era Switcher, 66.0 Ma K–Pg Boundary Event & 5 Australian Deep-Time Eras)**:
  - Upgraded HUD `GATE` (`PrehistoricGateModal.tsx`) into a **Deep-Time Era Switcher** with an **Australian Deep-Time Timeline (555 Ma → 50 ka)**:
    1. **Ediacaran Seafloor · Nilpena SA (~555 Ma)**: Microbial-mat seafloor with quilted soft-bodied *Dickinsonia*, *Spriggina*, *Charniodiscus* (zero land plants, insects, fish, or bones).
    2. **Triassic Hawkesbury · Sydney Basin (~240 Ma)**: Pre-flowering *Dicroidium* seed-fern riverbanks, sandstone cliffs, and *Paracyclotosaurus* temnospondyls.
    3. **Late Jurassic · Walloon QLD & Talbragar Lake NSW (162–151 Ma)**: Pre-flowering *Agathis* conifers, *Rhoetosaurus brownei*, schooling *Cavenderichthys* / *Aphnelepis* lake fish, and excavatable white fish/leaf shale.
    4. **Early Eocene · Tingamarra QLD (54.6 Ma)**: Warm greenhouse angiosperm rainforest with early marsupials (*Djarthia*), *Tingamarra* fauna, and zero non-avian dinosaurs.
    5. **Pleistocene Megafauna · Lake Callabonna SA & Darling Downs (~50 ka / 0.05 Ma)**: Semi-arid Eucalyptus/Acacia salt-lake claypans & mound springs with *Diprotodon optatum*, *Thylacoleo carnifex*, *Procoptodon goliah*, and *Megalania*.
  - Activated toggleable **66.0 Ma K–Pg Impact Boundary Event** across all 4 end-Cretaceous sites (`lost_basin`, `wa_gingin_miria`, `antarctica_james_ross`, `tremp_basin`): smoky amber sky, distant horizon flash, falling golden ejecta spherules & ash particles, and scannable grey-rust Iridium Clay Horizon.
- **Phase 10 (Auto-Save Persistence, Procedural WebAudio, `[P]` Photo Mode & Touch Controls)**:
  - Rolling auto-save & auto-restore on launch (`localStorage` + `Export Save (.json)`, `Import Save`, and 2-click `Reset Save` in `[Esc]` Settings) covering XP, quests, compendium, Museum Specimens, inventory, placed camp buildings per site, and active Zone/Era.
  - Zero-asset procedural WebAudio soundscapes (`RealAudioEngine.ts`) with smooth `BiquadFilterNode` low-pass underwater filter (20 kHz → 380 Hz), biome wind/shore/hydro-rumble/K–Pg drone/campfire ambience, surface-aware footsteps, and Master Volume + Mute toggle.
  - Unconditional **`[P]` Field Photo Mode** with Freeze / Slow-Mo / Live wildlife time-scale toggle, smooth orbit & FOV zoom, optional corner expedition watermark (`STRATA · [Zone] · [Age Ma] · [Coords]`), and crisp PNG export.
  - Auto-detected **Mobile & Tablet Touch Controls** (`TouchControlsOverlay.tsx` + `Auto / On / Off` toggle in `[Esc]` Settings): floating left-thumb virtual joystick (drag further to Sprint) + right-thumb swipe-orbit & compact Jump/Swim, Dive, `[5]` Scan, `[1]`/`[2]` Tool Swing, and `[E]` Gather pads.

---

## 3. Verified Performance & Quality Metrics

- **Verified Draw Calls**: Strictly **`< 200` active draw calls** during live world rendering (`~155` baseline via `InstancedMesh` flora/fungi/insects/ediacaran pools, merged bone groups, and 80 m shadow-caster culling).
- **Perf Telemetry Guardrail**: `[STRATA Perf]` warning threshold in `src/components/GameCanvas.tsx` is set to **`drawCalls > 250`** (30 s cooldown, respecting the `<500` ceiling). Live telemetry remains inspectable via `window.__STRATA_RENDER_STATS__`.
- **Console Hygiene**: Zero TypeScript errors (`npm run lint`), zero Vite bundle errors (`npm run build`), zero undefined material maps (`bumpMap`/`normalMap`/`roughnessMap`), and full WCAG AA (`>= 4.5:1`) HUD contrast.

---

## 4. Local Development & Verification Commands

```bash
# Install dependencies
npm ci

# Start local dev server on port 3000
npm run dev

# Type-check entire codebase (zero errors expected)
npm run lint

# Production static build (outputs to ./dist)
npm run build

# Preview production build locally
npm run preview
```

---

## 5. Cloud Run Publish Steps

STRATA compiles to a self-contained static SPA bundle in `dist/` (no database or runtime secrets required). To deploy to **Google Cloud Run**:

### Option A: Deploy directly from source with `Dockerfile` (Recommended)

1. Create a lightweight static server `Dockerfile` (e.g., Node/Express or `nginx:alpine` listening on `$PORT` / `8080`):
   ```dockerfile
   FROM node:22-alpine AS builder
   WORKDIR /app
   COPY package*.json ./
   RUN npm ci
   COPY . .
   RUN npm run build

   FROM nginx:alpine
   COPY --from=builder /app/dist /usr/share/nginx/html
   RUN printf 'server {\n  listen 8080;\n  server_name _;\n  root /usr/share/nginx/html;\n  index index.html;\n  location / { try_files $uri $uri/ /index.html; }\n  location ~* \\.(js|css|png|jpg|svg|ico|woff2)$ { expires 7d; add_header Cache-Control "public, immutable"; }\n}\n' > /etc/nginx/conf.d/default.conf
   EXPOSE 8080
   CMD ["nginx", "-g", "daemon off;"]
   ```

2. Authenticate and target your GCP project:
   ```bash
   gcloud auth login
   gcloud config set project <YOUR_GCP_PROJECT_ID>
   gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com
   ```

3. Build & deploy to Cloud Run:
   ```bash
   gcloud run deploy strata-paleo-explorer \
     --source . \
     --region us-central1 \
     --allow-unauthenticated \
     --port 8080 \
     --memory 512Mi \
     --cpu 1
   ```

4. Verify the live deployment URL returned by Cloud Run:
   - Confirm WebGL canvas initializes smoothly with `0` console errors.
   - Open **`[M]` Map** (verify Continent ↔ Local Sector & Eromanga Sea-Level Time Slices) and **Paleo Globe** (verify all 28 sites, glowing route bridges, and 6 missing-link corridors).
   - Travel to **Solomon Pelagic Sea** and dive underwater to confirm deep blue-teal exponential fog, marine snow plankton, pillow basalt ridges, black-smoker hydrothermal vents, and pelagic fauna (`Cretolamna`, `Platypterygius`, `Umoonasaurus`, teleosts, belemnites, ammonites).
   - Inspect `window.__STRATA_RENDER_STATS__.drawCalls` in DevTools (`~155`, strictly `<500`).
