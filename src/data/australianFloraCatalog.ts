import type { PrehistoricFloraKind } from '../engine/FloraLifecycleSystem';

export interface AustralianFloraEntry {
  id: string;
  floraKind: PrehistoricFloraKind;
  name: string;
  scientificName: string;
  lineage: string;
  formation: string;
  ageMa: string;
  distribution: string;
  paleoclimateRole: string;
  description: string;
  heightMeters: number;
  widthMeters: number;
  harvestMethod:
    | '[2] Axe'
    | '[E] Gather'
    | '[2] Axe / [E] Gather'
    | '[E] Gather / [5] Bio-Scan'
    | '[5] Bio-Scan'
    | '[1] Hammer / [5] Bio-Scan';
  harvestDropsLabel: string;
  accentHex: string;
  xpReward: number;
  eraTag?: string;
  biomeScope?: 'australia_png' | 'suncarved_canyons' | 'canadian_corridor' | 'eromanga_winton';
}

export const AUSTRALIAN_FLORA_CATALOG: AustralianFloraEntry[] = [
  {
    id: 'flora_austrosequoia_wintonensis',
    floraKind: 'austrosequoia',
    name: 'Austrosequoia wintonensis',
    scientificName: 'Austrosequoia wintonensis',
    lineage: 'Cupressaceae / Taxodioideae Conifer',
    formation: 'Winton Formation (Eromanga Basin, QLD)',
    ageMa: '102–92 Ma (Late Albian–Cenomanian)',
    distribution: 'Elevated Winton Floodplains & Inland Ridges (QLD)',
    paleoclimateRole:
      'Canopy-forming Southern Hemisphere taxodiaceous redwood anchoring Winton floodplain levees and upland ridges, producing abundant amber resin and spherical ovulate cones.',
    description:
      'A towering Australian Cretaceous redwood with deeply fluted reddish-brown bark, tiered scale-leaved cedar-like boughs, and small woody ovulate cones. First described from silicified cones and foliage in the Winton Formation.',
    heightMeters: 18.5,
    widthMeters: 6.4,
    harvestMethod: '[2] Axe',
    harvestDropsLabel: 'Wood (Timber) + Amber Resin',
    accentHex: '#b4532a',
    xpReward: 120,
  },
  {
    id: 'flora_lovellea_wintonensis',
    floraKind: 'lovellea',
    name: 'Lovellea wintonensis',
    scientificName: 'Lovellea wintonensis',
    lineage: 'Early Angiosperm (Laurales / Paleo-Laurel)',
    formation: 'Winton & Eromanga Formations (QLD / NSW / VIC)',
    ageMa: '105–94 Ma (Late Albian–Cenomanian)',
    distribution: 'Eromanga River Margins & Moist Banks (QLD, NSW, VIC)',
    paleoclimateRole:
      'Australia’s iconic 3D-permineralized Early Cretaceous flowering shrub/tree bearing cream-gold star blossoms and small berry-like fruits that attract primitive Cretaceous pollinators.',
    description:
      'Glossy dark-green oval laurel foliage crowned with delicate cream-gold star-like blossoms and small dark-purple berry fruits. One of the oldest well-preserved angiosperm flowers known from Australia.',
    heightMeters: 3.4,
    widthMeters: 2.8,
    harvestMethod: '[E] Gather',
    harvestDropsLabel: 'Herbs (Lovellea Berries) + Plant Fiber',
    accentHex: '#e6b84c',
    xpReward: 120,
  },
  {
    id: 'flora_taeniopteris_daintreei',
    floraKind: 'taeniopteris',
    name: 'Taeniopteris daintreei',
    scientificName: 'Taeniopteris daintreei (Pentoxylales)',
    lineage: 'Extinct Gondwanan Seed-Plant (Pentoxylales)',
    formation: 'Wonthaggi & Koonwarra Polar Rift (VIC)',
    ageMa: '126–112 Ma (Barremian–Aptian)',
    distribution: 'Cool Victorian Polar Valleys & Shaded Gullies (VIC, TAS)',
    paleoclimateRole:
      'Sprawling woody Gondwanan seed-plant whose dense rosettes of ribbon-like leaves carpeted cool southern polar valleys and shed seasonal leaf mats into Koonwarra lakebeds.',
    description:
      'Woody, low-sprawling Gondwanan shrub topped with rosettes of long, glossy ribbon-like strap leaves marked by a prominent pale midrib and clustered berry-like Carnoconites seed cones.',
    heightMeters: 1.8,
    widthMeters: 2.3,
    harvestMethod: '[E] Gather',
    harvestDropsLabel: 'Plant Fiber + Herbs (Botanical Shoots)',
    accentHex: '#5fa343',
    xpReward: 110,
  },
  {
    id: 'flora_phyllopteroides',
    floraKind: 'phyllopteroides',
    name: 'Phyllopteroides',
    scientificName: 'Phyllopteroides macclymontae / P. westralensis',
    lineage: 'Osmundaceae (Royal Fern Relative)',
    formation: 'Winton / Burrum (QLD) & Broome / Leederville (WA)',
    ageMa: '130–94 Ma (Hauterivian–Cenomanian)',
    distribution: 'Riverbanks & Moist Forest Floors (QLD, WA, VIC)',
    paleoclimateRole:
      'Dense, bright-emerald osmundaceous fern banks stabilizing humid riverbanks and forming a primary low-browse forage layer for ornithopods and small herbivores.',
    description:
      'Lush bright-emerald fern banks composed of broad, arching pinnate fronds with rounded pinnules—represented by P. macclymontae across Queensland basins and P. westralensis in Western Australia.',
    heightMeters: 1.25,
    widthMeters: 1.8,
    harvestMethod: '[E] Gather',
    harvestDropsLabel: 'Plant Fiber + Herbs (Fern Shoots)',
    accentHex: '#34b663',
    xpReward: 110,
  },
  {
    id: 'flora_ginkgo_australis',
    floraKind: 'ginkgo_australis',
    name: 'Ginkgo wintonensis & Ginkgoites',
    scientificName: 'Ginkgo wintonensis / Ginkgoites australis',
    lineage: 'Ginkgoales (Deciduous Gymnosperm)',
    formation: 'Winton Formation (QLD) & Koonwarra Beds (VIC)',
    ageMa: '122–94 Ma (Aptian–Cenomanian)',
    distribution: 'Winton Floodplains (QLD) & Polar Koonwarra Valleys (VIC)',
    paleoclimateRole:
      'Medium-height deciduous gymnosperm shedding bright golden-chartreuse fan leaves across polar Victoria during dark winter months, leaving rich yellow leaf scatter beneath trees.',
    description:
      'Forked dark-barked gymnosperm tree bearing deeply lobed golden-chartreuse fan leaves. Abundant fallen golden leaf scatter carpets the ground beneath Victorian specimens.',
    heightMeters: 9.2,
    widthMeters: 4.8,
    harvestMethod: '[2] Axe / [E] Gather',
    harvestDropsLabel: 'Wood (Timber) / Ginkgo Seeds + Fiber',
    accentHex: '#d4c93a',
    xpReward: 115,
  },
  {
    id: 'flora_phyllotheca_wonthaggiensis',
    floraKind: 'phyllotheca',
    name: 'Phyllotheca wonthaggiensis',
    scientificName: 'Phyllotheca wonthaggiensis',
    lineage: 'Equisetales / Sphenophyta (Gondwanan Horsetail)',
    formation: 'Wonthaggi & Winton Swamp Facies (VIC / QLD / NSW)',
    ageMa: '126–94 Ma (Barremian–Cenomanian)',
    distribution: 'Shallow Water Margins, Mudflats & Billabongs (0 to -0.5m)',
    paleoclimateRole:
      'Emergent swamp sphenophyte colonizing shallow billabong margins and mudflats (water depth 0 to -0.5m), anchoring wet sediments and sheltering early odonates and amphibians.',
    description:
      'Dense clumps of jointed, hollow emerald-green stalks ringed by papery whorled leaf sheaths, thriving strictly in shallow water edges, billabongs, and saturated mudflats.',
    heightMeters: 1.9,
    widthMeters: 1.4,
    harvestMethod: '[E] Gather',
    harvestDropsLabel: 'Plant Fiber',
    accentHex: '#2ea86f',
    xpReward: 110,
  },
  {
    id: 'flora_roebuckia_spatulata',
    floraKind: 'roebuckia',
    name: 'Roebuckia spatulata',
    scientificName: 'Roebuckia spatulata',
    lineage: 'Coastal Pteridophyte / Bennettite-Associate',
    formation: 'Broome Sandstone (Canning Basin, WA)',
    ageMa: '130–125 Ma (Valanginian–Barremian)',
    distribution: 'Sandy Tidal Flats & Broome Dinosaur Trackways (WA)',
    paleoclimateRole:
      'Low wind-swept coastal fern colonizing sandy delta flats and marginal dunes beside Broome’s Early Cretaceous sauropod and theropod tidal trackways.',
    description:
      'Sturdy, low wind-swept clumps of broad spatulate bronze-olive coastal fronds adapted to salt spray and shifting sandy tidal flats of the Broome Sandstone.',
    heightMeters: 0.95,
    widthMeters: 1.5,
    harvestMethod: '[E] Gather',
    harvestDropsLabel: 'Plant Fiber + Herbs (Botanical Shoots)',
    accentHex: '#84a948',
    xpReward: 115,
  },
  {
    id: 'flora_sphenopteris_warragulensis',
    floraKind: 'sphenopteris',
    name: 'Sphenopteris warragulensis',
    scientificName: 'Sphenopteris warragulensis',
    lineage: 'Pteridophyta (Lacy Understory Fern)',
    formation: 'Wonthaggi / Eumeralla (VIC) & Winton Groves (QLD)',
    ageMa: '126–94 Ma (Barremian–Cenomanian)',
    distribution: 'Shaded Conifer Grove Tree Bases (VIC & QLD)',
    paleoclimateRole:
      'Shade-adapted finely divided understory fern forming soft lacy carpets around Araucaria, Austrosequoia, and Podocarp root zones, retaining moisture in cool conifer groves.',
    description:
      'Delicate, finely dissected lacy fronds radiating from damp conifer root bases across Victoria’s polar rift valleys and Queensland’s shaded redwood floodplains.',
    heightMeters: 0.85,
    widthMeters: 1.35,
    harvestMethod: '[E] Gather',
    harvestDropsLabel: 'Plant Fiber + Herbs (Fern Shoots)',
    accentHex: '#63b558',
    xpReward: 110,
  },
  {
    id: 'flora_dicroidium_odontopteroides',
    floraKind: 'dicroidium',
    name: 'Dicroidium Seed-Fern',
    scientificName: 'Dicroidium odontopteroides',
    lineage: 'Corystospermales (Triassic Seed-Fern)',
    formation: 'Hawkesbury Sandstone & Ashfield Shale (Sydney Basin, NSW)',
    ageMa: '245–225 Ma (Middle–Late Triassic)',
    distribution: 'Braided Sandstone Riverbanks & Floodplains (NSW)',
    paleoclimateRole:
      'Signature pre-flowering-plant Gondwanan forked-frond seed-fern dominating Triassic Hawkesbury riverbanks and alluvial bars prior to the rise of dinosaurs or angiosperms.',
    description:
      'Iconic Y-forked bifurcating woody fronds bearing leathery oblong pinnules along Hawkesbury sandstone river deltas—the defining botanical marker of Triassic Gondwana.',
    heightMeters: 1.65,
    widthMeters: 2.1,
    harvestMethod: '[E] Gather',
    harvestDropsLabel: 'Plant Fiber + Herbs (Seed-Fern Fronds)',
    accentHex: '#7da13c',
    xpReward: 120,
  },
  {
    id: 'flora_cylomeia_undulata',
    floraKind: 'cylomeia',
    name: 'Cylomeia Club-Moss',
    scientificName: 'Cylomeia undulata',
    lineage: 'Isoetales / Lycopodiophyta (Triassic Club-Moss)',
    formation: 'Hawkesbury & Narrabeen Marsh Beds (NSW)',
    ageMa: '245–230 Ma (Early–Middle Triassic)',
    distribution: 'Sandstone Seep Marshes & Moist Floodplain Shelves (NSW)',
    paleoclimateRole:
      'Low marsh-dwelling quillwort/club-moss colonizing damp Triassic sandstone shelves beside Phyllotheca horsetail stands, anchoring silts where giant amphibians hauled out.',
    description:
      'Dense spiraled tufts of narrow emerald quill-leaves topped by golden terminal spore cones thriving along damp Sydney Basin river shelves.',
    heightMeters: 0.95,
    widthMeters: 1.15,
    harvestMethod: '[E] Gather',
    harvestDropsLabel: 'Plant Fiber + Herbs (Botanical Spores)',
    accentHex: '#5ca844',
    xpReward: 115,
  },
  {
    id: 'flora_ginkgo_digitata',
    floraKind: 'ginkgo_digitata',
    name: 'Ginkgo digitata',
    scientificName: 'Ginkgo digitata',
    lineage: 'Ginkgoales (Triassic Gymnosperm Tree)',
    formation: 'Hawkesbury Sandstone Terrace Groves (Sydney Basin, NSW)',
    ageMa: '242–225 Ma (Middle–Late Triassic)',
    distribution: 'Elevated Hawkesbury River Sandbars & Sandstone Ledges (NSW)',
    paleoclimateRole:
      'Tall, straight-trunked pre-angiosperm Triassic ginkgo shading sandstone canyon terraces and dropping deeply lobed fan leaves onto riverbanks.',
    description:
      'Deeply cleft, multi-lobed emerald-green fan leaves crowning pale-barked gymnosperm trees rooted across Hawkesbury Sandstone river benches.',
    heightMeters: 10.2,
    widthMeters: 5.0,
    harvestMethod: '[2] Axe / [E] Gather',
    harvestDropsLabel: 'Wood (Timber) / Ginkgo Seeds + Fiber',
    accentHex: '#75ac49',
    xpReward: 120,
  },
];

export const DESERT_FLORA_CATALOG: AustralianFloraEntry[] = [
  {
    id: 'flora_desert_ephedra',
    floraKind: 'ephedra',
    name: 'Ephedra (Mesozoic Joint-Fir Scrub)',
    scientificName: 'Ephedra archaeorhyncha / Ephedra sp.',
    lineage: 'Gnetales (Ephedraceae Gymnosperm)',
    formation: 'Suncarved Canyons · Cretaceous Sandstone Slopes',
    ageMa: '125–92 Ma (Cretaceous)',
    distribution: 'Rocky Sandstone Slopes & Dry Canyon Benches (Suncarved Canyons)',
    paleoclimateRole:
      'Hardy photosynthetic green-stemmed gnetophyte shrub adapted to intense Mesozoic aridity and wind-scoured sandstone talus.',
    description:
      'Wiry clumps of segmented olive-green jointed stems bearing tiny scale leaves and amber-gold pollen cones across sun-baked canyon scree.',
    heightMeters: 1.35,
    widthMeters: 1.65,
    harvestMethod: '[E] Gather',
    harvestDropsLabel: 'Herbs (Fern Shoots) + Stick + Plant Fiber',
    accentHex: '#6d9b42',
    xpReward: 125,
    eraTag: 'Paleobotany · Mesozoic/Cretaceous',
    biomeScope: 'suncarved_canyons',
  },
  {
    id: 'flora_desert_welwitschiophyllum',
    floraKind: 'welwitschiophyllum',
    name: 'Welwitschiophyllum',
    scientificName: 'Welwitschiophyllum austroamericum',
    lineage: 'Gnetales (Welwitschiaceae · Early Cretaceous)',
    formation: 'Suncarved Canyons · Early Cretaceous Gravel & Dune Flats',
    ageMa: '~115 Ma (Aptian Early Cretaceous)',
    distribution: 'Desert Pavement Gravel Flats & Golden Dune Margins (Suncarved Canyons)',
    paleoclimateRole:
      'Bizarre Early Cretaceous desert survivor growing two giant endlessly elongating split ribbon leaves flat across arid gravel pans to trap desert dew.',
    description:
      'A woody corky basal crown issuing two sprawling, wind-shredded grey-green strap leaves that curl outward across golden sand and desert gravel.',
    heightMeters: 0.75,
    widthMeters: 2.8,
    harvestMethod: '[E] Gather',
    harvestDropsLabel: 'Plant Fiber + Herbs + Desert Seeds',
    accentHex: '#738f52',
    xpReward: 135,
    eraTag: 'Paleobotany · Mesozoic/Cretaceous',
    biomeScope: 'suncarved_canyons',
  },
  {
    id: 'flora_desert_saguaro',
    floraKind: 'saguaro_cactus',
    name: 'Saguaro Cactus',
    scientificName: 'Carnegiea gigantea',
    lineage: 'Cactaceae (Columnar Arid Succulent)',
    formation: 'Suncarved Canyons · Multi-Era Desert Shelf',
    ageMa: 'Cenozoic Desert Guild',
    distribution: 'Alluvial Canyon Fans & Red Sandstone Flats (Suncarved Canyons)',
    paleoclimateRole:
      'Towering fluted columnar water reservoir storing storm-season moisture and yielding hydrating pulp and sweet crimson-tipped fruits for arid explorers.',
    description:
      'Tall pleated emerald-sage cactus column raising thick upcurved arms crowned with cream buds and sweet desert fruit.',
    heightMeters: 6.8,
    widthMeters: 2.6,
    harvestMethod: '[2] Axe / [E] Gather',
    harvestDropsLabel: 'Hydration (+22% H2O) + Desert Dates/Berries + Fiber',
    accentHex: '#3f8f4e',
    xpReward: 125,
    eraTag: 'Multi-Era Cenozoic Desert Flora',
    biomeScope: 'suncarved_canyons',
  },
  {
    id: 'flora_desert_organ_pipe',
    floraKind: 'organ_pipe_cactus',
    name: 'Organ Pipe Cactus',
    scientificName: 'Stenocereus thurberi',
    lineage: 'Cactaceae (Clustered Columnar Succulent)',
    formation: 'Suncarved Canyons · Rocky Cliff Bases',
    ageMa: 'Cenozoic Desert Guild',
    distribution: 'South-Facing Stratified Cliff Bases & Basalt Scree (Suncarved Canyons)',
    paleoclimateRole:
      'Clustered upright cactus pipes absorbing solar warmth along cliff bases while holding cool juicy pulp and sweet summer pitaya fruit.',
    description:
      'Tight fan of five to seven slender fluted green columns rising from a woody base near sun-warmed sandstone cliff ledges.',
    heightMeters: 3.8,
    widthMeters: 2.1,
    harvestMethod: '[2] Axe / [E] Gather',
    harvestDropsLabel: 'Hydration (+16% H2O) + Desert Berries + Stick',
    accentHex: '#4d9b56',
    xpReward: 120,
    eraTag: 'Multi-Era Cenozoic Desert Flora',
    biomeScope: 'suncarved_canyons',
  },
  {
    id: 'flora_desert_prickly_pear',
    floraKind: 'prickly_pear',
    name: 'Prickly Pear Cactus',
    scientificName: 'Opuntia engelmannii',
    lineage: 'Cactaceae (Paddle Succulent)',
    formation: 'Suncarved Canyons · Sandy Arroyo Banks',
    ageMa: 'Cenozoic Desert Guild',
    distribution: 'Dry Wash Benches & Stratified Rimrock (Suncarved Canyons)',
    paleoclimateRole:
      'Low branching desert succulent bearing edible crimson-amber tunas and crisp water-rich cladode pads.',
    description:
      'Sprawling clusters of flat green paddle pads dotted with bright crimson and amber cactus tunas.',
    heightMeters: 1.25,
    widthMeters: 1.9,
    harvestMethod: '[E] Gather',
    harvestDropsLabel: 'Desert Berries + Hydration (+14% H2O) + Herbs',
    accentHex: '#d94858',
    xpReward: 115,
    eraTag: 'Multi-Era Cenozoic Desert Flora',
    biomeScope: 'suncarved_canyons',
  },
  {
    id: 'flora_desert_yucca',
    floraKind: 'yucca',
    name: 'Desert Yucca',
    scientificName: 'Yucca schidigera',
    lineage: 'Asparagaceae (Agavoideae Rosette)',
    formation: 'Suncarved Canyons · Arid Gravel Flats',
    ageMa: 'Cenozoic Desert Guild',
    distribution: 'Sandy Bajadas & Mesa Rims (Suncarved Canyons)',
    paleoclimateRole:
      'Tough fibrous desert rosette yielding braided cordage fiber, medicinal saponin shoots, and dry flower stalks for kindling.',
    description:
      'Dense radiating crown of stiff blue-green dagger leaves centered by a tall creamy-white blossom spire.',
    heightMeters: 2.4,
    widthMeters: 1.75,
    harvestMethod: '[E] Gather',
    harvestDropsLabel: 'Plant Fiber + Herbs + Stick',
    accentHex: '#5ca36c',
    xpReward: 115,
    eraTag: 'Multi-Era Cenozoic Desert Flora',
    biomeScope: 'suncarved_canyons',
  },
  {
    id: 'flora_desert_joshua_tree',
    floraKind: 'joshua_tree',
    name: 'Joshua Tree',
    scientificName: 'Yucca brevifolia',
    lineage: 'Asparagaceae (Arborescent Desert Yucca)',
    formation: 'Suncarved Canyons · High Desert Uplands',
    ageMa: 'Cenozoic Desert Guild',
    distribution: 'Elevated Sandstone Plateaus & Red Dunes (Suncarved Canyons)',
    paleoclimateRole:
      'Forked shaggy-barked arborescent desert marker sheltering birds and mammals while supplying lightweight fibrous timber.',
    description:
      'Gnarled shaggy-brown Y-forked trunks capped by bristling olive-green pom-poms of stiff pointed leaves.',
    heightMeters: 6.2,
    widthMeters: 3.4,
    harvestMethod: '[2] Axe / [E] Gather',
    harvestDropsLabel: 'Wood (Timber) + Stick + Plant Fiber',
    accentHex: '#7da14c',
    xpReward: 125,
    eraTag: 'Multi-Era Cenozoic Desert Flora',
    biomeScope: 'suncarved_canyons',
  },
  {
    id: 'flora_desert_bloodwood',
    floraKind: 'desert_bloodwood',
    name: 'Desert Bloodwood',
    scientificName: 'Corymbia terminalis',
    lineage: 'Myrtaceae (Arid Outback Eucalypt)',
    formation: 'Suncarved Canyons · Red-Earth Arroyo Rims',
    ageMa: 'Cenozoic Desert Guild',
    distribution: 'Dry Creek Margins & Red-Sand Flats (Suncarved Canyons ONLY)',
    paleoclimateRole:
      'Deep-rooted arid woodland tree exuding thick crimson-amber kino resin pockets from tessellated bark—vital for crafting and fire-tending.',
    description:
      'Gnarled desert tree with checkerboard grey-ochre bark, weeping narrow olive foliage, and generous ruby-amber resin seams along its trunk.',
    heightMeters: 7.4,
    widthMeters: 4.5,
    harvestMethod: '[2] Axe',
    harvestDropsLabel: 'Wood (Timber) + Stick + Amber Resin (2–3×)',
    accentHex: '#b83c2b',
    xpReward: 130,
    eraTag: 'Multi-Era Cenozoic Desert Flora',
    biomeScope: 'suncarved_canyons',
  },
  {
    id: 'flora_desert_date_palm',
    floraKind: 'date_palm',
    name: 'Desert Date Palm',
    scientificName: 'Phoenix dactylifera',
    lineage: 'Arecaceae (Oasis Palm)',
    formation: 'Suncarved Canyons · Crater Oases & Aquifer Grotto Mouths',
    ageMa: 'Cenozoic Desert Guild',
    distribution: 'Strictly Clustered Around Crater Oases & Water Cave Mouths',
    paleoclimateRole:
      'Groundwater-dependent oasis canopy casting cool shade over desert springs and bearing sweet amber dates rich in calories and hydration.',
    description:
      'Ringed fibrous trunk crowned by arching feather-like fronds and heavy golden-amber clusters of sweet desert dates.',
    heightMeters: 9.5,
    widthMeters: 4.8,
    harvestMethod: '[2] Axe / [E] Gather',
    harvestDropsLabel: 'Desert Dates (Food + H2O) / Wood + Fiber',
    accentHex: '#d49428',
    xpReward: 130,
    eraTag: 'Multi-Era Cenozoic Desert Flora',
    biomeScope: 'suncarved_canyons',
  },
  {
    id: 'flora_desert_saxaul',
    floraKind: 'saxaul',
    name: 'Saxaul Scrub-Tree',
    scientificName: 'Haloxylon ammodendron',
    lineage: 'Amaranthaceae (Hyper-Arid Dune Tree)',
    formation: 'Suncarved Canyons · Wind-Rippled Golden Dunes',
    ageMa: 'Cenozoic Desert Guild',
    distribution: 'Wind-Rippled Golden Sand Dunes & Slipfaces (Suncarved Canyons)',
    paleoclimateRole:
      'Twisted, silvery-barked dune stabilizer growing ultra-dense iron-hard firewood that burns hot through freezing desert nights.',
    description:
      'Wind-sculpted pale silver-grey twisted trunks supporting wispy sage-emerald photosynthetic shoots across shifting sand dunes.',
    heightMeters: 3.9,
    widthMeters: 3.1,
    harvestMethod: '[2] Axe / [E] Gather',
    harvestDropsLabel: 'Dense Firewood (Wood + Stick)',
    accentHex: '#8da67a',
    xpReward: 120,
    eraTag: 'Multi-Era Cenozoic Desert Flora',
    biomeScope: 'suncarved_canyons',
  },
];

export const CANADIAN_PREHISTORIC_FLORA_CATALOG: AustralianFloraEntry[] = [
  {
    id: 'flora_pinus_mundayi',
    floraKind: 'pinus_mundayi',
    name: 'Pinus mundayi (Oldest Known Pine)',
    scientificName: 'Pinus mundayi',
    lineage: 'Pinaceae (Earliest Crown-Group Pine Conifer)',
    formation: 'Chaswood Formation · Musquodoboit Basin (Nova Scotia)',
    ageMa: '~135 Ma (Early Cretaceous · Valanginian)',
    distribution: 'Musquodoboit / Chaswood Silica-Kaolin River Basin (NS · Cretaceous Horizon ONLY)',
    paleoclimateRole:
      'World’s oldest known true pine tree, thriving in wildfire-prone Early Cretaceous Appalachia river valleys where charcoalified wood, resin ducts, and golden amber pockets were preserved together.',
    description:
      'Straight reddish-brown pine trunk showing dark wildfire-charred basal bark patches and gleaming golden amber resin beads beneath whorled clusters of resinous pine needles and ovoid seed cones.',
    heightMeters: 14.5,
    widthMeters: 5.4,
    harvestMethod: '[2] Axe',
    harvestDropsLabel: 'Wood + Stick + Amber Resin',
    accentHex: '#d98d1a',
    xpReward: 165,
    eraTag: 'Early Cretaceous · ~135 Ma (Chaswood Fm, NS)',
    biomeScope: 'canadian_corridor',
  },
  {
    id: 'flora_gunflint_stromatolite',
    floraKind: 'gunflint_stromatolite',
    name: 'Gunflint Stromatolite Mounds',
    scientificName: 'Gunflintia / Animikiea Microbialites',
    lineage: 'Paleoproterozoic Cyanobacterial Stromatolite Reef',
    formation: 'Gunflint Iron Formation · Lake Superior / Slate Islands (Ontario)',
    ageMa: '~1.88 Ga (Paleoproterozoic · Orosirian)',
    distribution: 'Lake Superior / Slate Islands Shield Shore (ON · ~1.88 Ga Before Dinos Horizon ONLY)',
    paleoclimateRole:
      'Ancient oxygen-generating cyanobacterial mats that trapped dissolved ferrous iron along primordial Lake Superior shores, precipitating banded red-jasper chert and Banded Iron Formations 1.4 billion years before land plants existed.',
    description:
      'Domed and conical laminated microbialite mounds alternating crimson red-jasper and dark gunmetal chert bands along iron-tinted shallow shores, flanked by mineable Banded Iron Ore veins.',
    heightMeters: 0.92,
    widthMeters: 1.95,
    harvestMethod: '[1] Hammer / [5] Bio-Scan',
    harvestDropsLabel: 'Banded Iron Ore + Flint (Ore Veins) / Bio-Scan XP',
    accentHex: '#b44333',
    xpReward: 190,
    eraTag: 'Paleoproterozoic · ~1.88 Ga (Gunflint Iron Fm, ON)',
    biomeScope: 'canadian_corridor',
  },
  {
    id: 'flora_silurian_horn_coral_crinoid',
    floraKind: 'silurian_horn_coral_crinoid',
    name: 'Silurian Horn Coral & Crinoid Patch Reef',
    scientificName: 'Enterolasma & Silurian Crinoidea',
    lineage: 'Rugosa / Tabulata Corals & Crinoid Sea-Lilies',
    formation: 'Lockport / Amabel Dolostone · Halton / Niagara Escarpment (Ontario)',
    ageMa: '~430 Ma (Middle Silurian · Wenlock)',
    distribution: 'Halton / Niagara Escarpment Dolostone Shelf (ON · Silurian Shallow Sea Horizon ONLY)',
    paleoclimateRole:
      'Warm tropical carbonate reef engineers that built the vast Lockport and Amabel dolostone bioherms of the Niagara Escarpment, sheltering trilobites, nautiloids, and patrolling Eurypterus remipes sea scorpions.',
    description:
      'Sunlit pale dolostone reef mounds encrusted with fluted solitary horn corals (Enterolasma), honeycomb tabulate patch corals, and slender stalked sea-lily crinoids swaying gently in warm Silurian currents.',
    heightMeters: 1.45,
    widthMeters: 2.15,
    harvestMethod: '[5] Bio-Scan',
    harvestDropsLabel: 'Silurian Dolostone Bioherm Scan XP',
    accentHex: '#6ba08d',
    xpReward: 175,
    eraTag: 'Middle Silurian · ~430 Ma (Lockport / Amabel Dolostone, ON)',
    biomeScope: 'canadian_corridor',
  },
];

export const PREHISTORIC_FLOWER_CATALOG: AustralianFloraEntry[] = [
  {
    id: 'flora_leefructus_mirus',
    floraKind: 'leefructus_mirus',
    name: 'Leefructus mirus (Jehol Buttercup-Like Angiosperm)',
    scientificName: 'Leefructus mirus',
    lineage: 'Basal Eudicot (Ranunculales · Early Flowering Plant)',
    formation: 'Yixian Formation · Jehol Biota, Chaoyang (Liaoning, China)',
    ageMa: '~125 Ma (Early Cretaceous · Barremian–Aptian)',
    distribution: 'Jehol Chaoyang & Yixian Volcanic-Ash Lakes ONLY (Liaoning, China)',
    paleoclimateRole:
      'One of the world’s earliest known fossil eudicot flowering plants, thriving along volcanic-ash lakeshores alongside early pollinating lacewings and primitive feathered birds.',
    description:
      'Compact 16cm marsh-edge flowering herb with deeply 5-lobed bright green leaves and a delicate 5-petal golden-amber cup flower perched atop slender stems.',
    heightMeters: 0.18,
    widthMeters: 0.24,
    harvestMethod: '[E] Gather / [5] Bio-Scan',
    harvestDropsLabel: 'Herbs + Seeds',
    accentHex: '#f5b82e',
    xpReward: 135,
    eraTag: 'Early Cretaceous · ~125 Ma (Jehol / Yixian, China)',
    biomeScope: 'eromanga_winton',
  },
  {
    id: 'flora_archaeanthus_linnenbergeri',
    floraKind: 'archaeanthus_linnenbergeri',
    name: 'Archaeanthus linnenbergeri (Cretaceous Magnolia)',
    scientificName: 'Archaeanthus linnenbergeri',
    lineage: 'Magnoliidae (Early Cretaceous Woody Angiosperm)',
    formation: 'Dakota & Western Interior Formations (KS / SK / MT)',
    ageMa: '~99–68 Ma (Mid–Late Cretaceous)',
    distribution: 'Kansas Chalk Coast, Cretaceous Saskatchewan Riverbanks & Montana Floodplains ONLY (ZERO Paleozoic / Ice Age)',
    paleoclimateRole:
      'Early magnolia-relative woody riverbank shrub marking the rapid mid-Cretaceous rise of showy insect-pollinated flowers along Western Interior Seaway floodplains.',
    description:
      'Aromatic 1.4m Cretaceous riverbank shrub bearing broad oval glossy leaves, creamy parchment-ivory tulip-shaped magnolia blossoms, and bumpy green-ochre cone-like fruiting clusters.',
    heightMeters: 1.45,
    widthMeters: 1.25,
    harvestMethod: '[E] Gather / [5] Bio-Scan',
    harvestDropsLabel: 'Herbs + Seeds',
    accentHex: '#ebd69c',
    xpReward: 145,
    eraTag: 'Mid–Late Cretaceous · ~99 Ma (Western Interior Seaway)',
    biomeScope: 'eromanga_winton',
  },
  {
    id: 'flora_montsechia_vidalii',
    floraKind: 'montsechia_vidalii',
    name: 'Montsechia vidalii (Earliest Aquatic Angiosperm)',
    scientificName: 'Montsechia vidalii',
    lineage: 'Ceratophyllales-Grade Aquatic Flowering Plant',
    formation: 'El Montsec & Iberian Limestone Lagoons (Spain)',
    ageMa: '~130–72 Ma (Cretaceous Iberian Lagoons)',
    distribution: 'Spanish Carbonate Lagoons ONLY (Lo Hueco · Laño · Tremp · Golmayo)',
    paleoclimateRole:
      'Ancient fully submerged and shallow-margin aquatic flowering plant thriving in clear calcareous Iberian lakes, anchoring aquatic food webs with tiny underwater fruits.',
    description:
      'Slender 22cm submerged aquatic angiosperm forming pale olive-sage feathery stem mats in sunlit shallow limestone lagoons, tipped with minute cream-green seed-bearing nodes.',
    heightMeters: 0.22,
    widthMeters: 0.35,
    harvestMethod: '[E] Gather / [5] Bio-Scan',
    harvestDropsLabel: 'Herbs + Seeds',
    accentHex: '#7da864',
    xpReward: 140,
    eraTag: 'Cretaceous · Iberian Limestone Lagoons (Spain)',
    biomeScope: 'eromanga_winton',
  },
];

export const COMPENDIUM_FLORA_CATALOG: AustralianFloraEntry[] = [
  ...AUSTRALIAN_FLORA_CATALOG,
  ...DESERT_FLORA_CATALOG,
  ...CANADIAN_PREHISTORIC_FLORA_CATALOG,
  ...PREHISTORIC_FLOWER_CATALOG,
];

export const AUSTRALIAN_FLORA_BY_ID: Record<string, AustralianFloraEntry> = Object.fromEntries(
  COMPENDIUM_FLORA_CATALOG.map((entry) => [entry.id, entry])
);

const FLORA_KIND_TO_ENTRY: Partial<Record<PrehistoricFloraKind, AustralianFloraEntry>> = Object.fromEntries(
  COMPENDIUM_FLORA_CATALOG.map((entry) => [entry.floraKind, entry])
);

export function getAustralianFloraByKind(
  kind: PrehistoricFloraKind
): AustralianFloraEntry | undefined {
  return FLORA_KIND_TO_ENTRY[kind];
}
