import { GeoProjection, RealLocality } from '../engine/GeoProjection';
import { AlbertaStrataEraId } from '../types/paleo';

interface CustomLocalitySpec {
  id: string;
  name: string;
  worldX: number;
  worldZ: number;
  elevationASL: number;
  category: RealLocality['category'];
  description: string;
  historicalSignificance: string;
  albertaEraId?: AlbertaStrataEraId;
}

const RAW_LOST_BASIN_LOCALITIES: CustomLocalitySpec[] = [
  {
    id: 'crash_plateau',
    name: 'Crash Plateau (Overlook)',
    worldX: 0,
    worldZ: 0,
    elevationASL: 796.0,
    category: 'crash_site',
    albertaEraId: 'horseshoe_canyon',
    description:
      'High windswept badlands plateau anchored by your crashed bush plane, supply camp, dirtbike, and 4x4 rover overlooking the carved S-curving river canyon.',
    historicalSignificance:
      'Elevated Cretaceous caprock shelf standing 116 meters above the sunken Lost Basin river valley and braided gravel crossings.',
  },
  {
    id: 'cascade_gorge',
    name: 'Cascade Gorge & Plunge Pool',
    worldX: -202,
    worldZ: -166,
    elevationASL: 682.0,
    category: 'river',
    albertaEraId: 'dinosaur_park',
    description:
      'Spectacular 14-meter tiered sandstone waterfall fed by the western coulee stream, plunging into a deep emerald pool teeming with fish and marine predators.',
    historicalSignificance:
      'Stepped coulee knickpoint exposing fresh sandstone ledges, mist-drenched tree ferns, and deep underwater scouring channels.',
  },
  {
    id: 'great_bend_ford',
    name: 'Great Bend Ford',
    worldX: 145,
    worldZ: -35,
    elevationASL: 680.0,
    category: 'river',
    albertaEraId: 'oldman',
    description:
      'Wide shallow braided gravel bar where dinosaur herds wade across the winding river and off-road vehicles can safely cross to Dinosaur Park.',
    historicalSignificance:
      'Point-bar cobble riffle formed below the Cascade tributary confluence, preserving overlapping ceratopsian, hadrosaur, and theropod trackways.',
  },
  {
    id: 'cypress_oxbow',
    name: 'Cypress Oxbow Lagoon',
    worldX: 270,
    worldZ: 145,
    elevationASL: 681.0,
    category: 'swamp',
    albertaEraId: 'dinosaur_park',
    description:
      'Tranquil crescent-shaped meander cutoff shaded by towering Taxodium swamp cypress, water-lilies, and mud-loving benthic prey.',
    historicalSignificance:
      'Abandoned river bend creating low-energy anoxic backwaters ideal for delicate fern frond and ammonite preservation.',
  },
  {
    id: 'amber_ridge',
    name: 'Amber Ridge',
    worldX: 980,
    worldZ: -640,
    elevationASL: 774.0,
    category: 'geological',
    albertaEraId: 'horseshoe_canyon',
    description:
      'Sun-baked northeast sandstone overlook rich in exposed coal-seam amber, fossil nodules, and thermal-soaring pterosaurs.',
    historicalSignificance:
      'High northeast stratigraphic ridge overlooking the central valley, eastern floodplains, and distant Clearwater canyon.',
  },
  {
    id: 'clearwater_tar_gorge',
    name: 'Clearwater Tar-Sand Gorge (~115 Ma)',
    worldX: 180,
    worldZ: -1580,
    elevationASL: 742.0,
    category: 'geological',
    albertaEraId: 'clearwater',
    description:
      'Deeply incised far-northern bitumen sandstone gorge framed by cool boreal conifers and exposed Ruopodosaurus ankylosaur trackways.',
    historicalSignificance:
      'Early Cretaceous (Albian) tar-impregnated marine-deltaic sandstone preserving rare armored-dinosaur trackway slabs.',
  },
  {
    id: 'milk_river_badlands',
    name: 'Milk River Hoodoo Badlands (~83 Ma)',
    worldX: -1460,
    worldZ: 1340,
    elevationASL: 722.0,
    category: 'geological',
    albertaEraId: 'milk_river',
    description:
      'Sculpted southwest pediment of golden cross-bedded sandstone hoodoo spires, eroded wind-arches, and branching dry canyon washes.',
    historicalSignificance:
      'Santonian–Campanian Milk River Formation sandstones famous for towering mushroom-capped hoodoos and early dry-wash vertebrates.',
  },
  {
    id: 'oldman_river_delta',
    name: 'Oldman River Delta (~78 Ma)',
    worldX: -280,
    worldZ: 1160,
    elevationASL: 683.0,
    category: 'swamp',
    albertaEraId: 'oldman',
    description:
      'Broad southern S-bend delta plain: braided ochre gravel bars, warm cypress backwaters, fossilized amber, Plesiolophus, and Tromerosaurus.',
    historicalSignificance:
      'Middle Campanian Oldman / Foremost deltaic channels preserving golden taxodiaceous resin amber and crested hadrosaurs.',
  },
  {
    id: 'tyrant_flats',
    name: 'Tyrant Flats (~76 Ma)',
    worldX: 560,
    worldZ: 140,
    elevationASL: 688.0,
    category: 'paleo_site',
    albertaEraId: 'dinosaur_park',
    description:
      'Lush east-central Dinosaur Park floodplain where Gorgosaurus hunts browsing herds and iridescent Cordualadensa dragonflies swarm over marshes.',
    historicalSignificance:
      'Dense Late Campanian bonebed and alluvial corridor linking the central river meanders toward the Bearpaw Sea coast.',
  },
  {
    id: 'bearpaw_sea_coast',
    name: 'Bearpaw Sea Coast (~74 Ma)',
    worldX: 1140,
    worldZ: 980,
    elevationASL: 684.0,
    category: 'river',
    albertaEraId: 'bearpaw',
    description:
      'Sweeping organic saltwater bay of the Western Interior Seaway with curving sandy barrier spits, tidal lagoons, and dark-slate shale headlands.',
    historicalSignificance:
      'Transgressive marine Bearpaw Shale shoreline packed with coiled iridescent ammonite shells, Plesiosaurus, and Mosasaurus.',
  },
  {
    id: 'horseshoe_coal_swamps',
    name: 'Horseshoe Coal Swamps (~71 Ma)',
    worldX: -1180,
    worldZ: -180,
    elevationASL: 758.0,
    category: 'swamp',
    albertaEraId: 'horseshoe_canyon',
    description:
      'Misty western estuarine bayous and tree-fern thickets cut into badlands cliffs streaked with black lignite coal seams and pale mudstone.',
    historicalSignificance:
      'Campanian–Maastrichtian coal-forming coastal plain patrolled by Albertosaurus and scavenging dromaeosaurid packs.',
  },
  {
    id: 'scollard_kpg_rim',
    name: '66 Ma K–Pg & Paleocene Bench',
    worldX: -1520,
    worldZ: -1260,
    elevationASL: 825.0,
    category: 'geological',
    albertaEraId: 'scollard_kpg',
    description:
      'Highest northwest stepped plateau of fractured pale-ash sandstone & Paleocene fern recovery flats above a razor-thin dark-rust iridium cliff seam.',
    historicalSignificance:
      'End-Cretaceous extinction boundary: non-avian dinosaurs vanish below the 66.0 Ma iridium cliff seam, giving way to Paleocene mammal burrows.',
  },
];

/**
 * Expanded Lost Basin Prehistoric Canyon & 7-Formation Alberta Localities across +-2050m.
 * Every locality maps 1:1 to exact Three.js world meters and consistent survey coordinates.
 */
export const LOST_BASIN_LOCALITIES: RealLocality[] = RAW_LOST_BASIN_LOCALITIES.map((spec) => {
  const { lat, lon } = GeoProjection.metersToLatLon(spec.worldX, spec.worldZ, 'lost_basin');
  return {
    id: spec.id,
    name: spec.name,
    lat,
    lon,
    elevationASL: spec.elevationASL,
    worldX: spec.worldX,
    worldZ: spec.worldZ,
    category: spec.category,
    description: spec.description,
    historicalSignificance: spec.historicalSignificance,
    albertaEraId: spec.albertaEraId,
  };
});

// Compatibility export alias
export const DRUMHELLER_LOCALITIES: RealLocality[] = LOST_BASIN_LOCALITIES;
