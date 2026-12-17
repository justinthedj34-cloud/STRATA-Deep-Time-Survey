import React, { useEffect, useState } from 'react';
import { SPECIES_CATALOG } from '../data/speciesCatalog';
import {
  Species,
  AnimationState,
  DocumentaryBehaviorKind,
  ExpeditionRegionId,
  PermianStrataEraId,
  AlbertaStrataEraId,
  IceAgeZoneId,
  KemKemZoneId,
  StrataEraSpec,
} from '../types/paleo';
import { PERMIAN_STRATA_ERAS } from '../engine/PermianCutlerBiome';
import { ALBERTA_STRATA_ERAS } from '../engine/AlbertaCanyonBiome';
import { ICE_AGE_ZONES } from '../engine/IceAgeBiome';
import { KEM_KEM_ZONES } from '../engine/KemKemBiome';
import {
  ERA_WORLD_ORDER,
  getEraWorldSpec,
  normalizeExpeditionRegionId,
} from '../engine/EraWorldRegistry';
import { Search, SearchX, RotateCcw, Compass, Volume2, User, X, Sparkles, Move, Layers, Hammer, Check, Leaf, Flame, AlertTriangle, Award, Lock, Trees } from 'lucide-react';
import { RealAudioEngine } from '../engine/RealAudioEngine';
import { ModelPreviewCanvas } from './ModelPreviewCanvas';
import { FloraPreviewCanvas } from './FloraPreviewCanvas';
import { SpecimenMiniCanvas } from './SpecimenMiniCanvas';
import { BOTANICAL_GUIDE_LIST } from '../engine/PrehistoricFruitNodes';
import { MUSEUM_SPECIMEN_CATALOG } from '../data/museumSpecimens';
import { COMPENDIUM_FLORA_CATALOG, AustralianFloraEntry } from '../data/australianFloraCatalog';
import { CRETACEOUS_UNIVERSE_SPECIES_MAP } from '../data/cretaceousUniverseRoster';
import { GeoProjection } from '../engine/GeoProjection';

interface FieldGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSpawnNearby: (species: Species) => void;
  scannedSpeciesIds: Set<string>;
  burrowEcologyLogged?: boolean;
  activeRegion?: ExpeditionRegionId;
  discoveredPermianEras?: Set<PermianStrataEraId>;
  collectedPermianSpecimens?: Set<PermianStrataEraId>;
  discoveredAlbertaEras?: Set<AlbertaStrataEraId>;
  collectedAlbertaSpecimens?: Set<AlbertaStrataEraId>;
  discoveredIceAgeZones?: Set<IceAgeZoneId>;
  collectedIceAgeSpecimens?: Set<IceAgeZoneId>;
  discoveredKemKemZones?: Set<KemKemZoneId>;
  collectedKemKemSpecimens?: Set<KemKemZoneId>;
  unlockedMuseumSpecimens?: Record<string, number>;
  observedBehaviorNotes?: Record<string, DocumentaryBehaviorKind[]>;
}

/**
 * Returns an accurate geological formation badge for each species so true Alberta fossils
 * display Dinosaur Park AB / Horseshoe Canyon AB / Bearpaw Sea AB / Scollard AB / Wally's Beach AB,
 * while Jurassic & Paleozoic species accurately display Morrison FM, Burgess Shale, etc.
 */
function getGeologicalEraBadge(species: Species): { label: string; className: string } {
  const tp = species.timePeriod.toLowerCase();
  if (tp.includes('silurian')) {
    return { label: 'SILURIAN', className: 'bg-indigo-950/80 text-indigo-200 border-indigo-400/55' };
  }
  if (tp.includes('carboniferous') || tp.includes('pennsylvanian') || tp.includes('mississippian')) {
    return { label: 'CARBONIFEROUS', className: 'bg-amber-950/80 text-amber-200 border-amber-500/55' };
  }
  if (tp.includes('devonian')) {
    return { label: 'DEVONIAN', className: 'bg-teal-950/80 text-teal-200 border-teal-400/55' };
  }
  if (tp.includes('ordovician') || tp.includes('cambrian')) {
    return { label: tp.includes('cambrian') ? 'CAMBRIAN' : 'ORDOVICIAN', className: 'bg-cyan-950/80 text-cyan-200 border-cyan-400/55' };
  }
  if (species.era === 'ediacaran' || tp.includes('ediacaran')) {
    return { label: 'EDIACARAN', className: 'bg-violet-950/80 text-violet-200 border-violet-400/55' };
  }
  if (species.era === 'permian' || tp.includes('permian')) {
    return { label: 'PERMIAN', className: 'bg-orange-950/80 text-orange-200 border-orange-400/55' };
  }
  if (species.era === 'triassic' || tp.includes('triassic')) {
    return { label: 'TRIASSIC', className: 'bg-rose-950/80 text-rose-200 border-rose-400/55' };
  }
  if (species.era === 'jurassic' || tp.includes('jurassic')) {
    return { label: 'JURASSIC', className: 'bg-sky-950/80 text-sky-200 border-sky-400/55' };
  }
  if (species.era === 'cretaceous' || tp.includes('cretaceous')) {
    return { label: 'CRETACEOUS', className: 'bg-emerald-950/80 text-emerald-200 border-emerald-400/55' };
  }
  if (tp.includes('paleocene')) {
    return { label: 'PALEOCENE', className: 'bg-emerald-950/80 text-lime-200 border-emerald-400/55' };
  }
  if (species.era === 'eocene' || tp.includes('eocene')) {
    return { label: 'EOCENE', className: 'bg-lime-950/80 text-lime-200 border-lime-400/55' };
  }
  if (species.era === 'oligocene' || tp.includes('oligocene')) {
    return { label: 'OLIGOCENE', className: 'bg-cyan-950/80 text-cyan-200 border-cyan-400/55' };
  }
  if (species.era === 'miocene' || tp.includes('miocene')) {
    return { label: 'MIOCENE', className: 'bg-yellow-950/80 text-yellow-200 border-yellow-400/55' };
  }
  if (species.era === 'modern') {
    return { label: 'MODERN / PLEISTOCENE', className: 'bg-teal-950/80 text-teal-100 border-teal-300/55' };
  }
  if (species.era === 'pleistocene' || tp.includes('pleistocene')) {
    return { label: 'PLEISTOCENE', className: 'bg-sky-950/80 text-sky-100 border-sky-300/55' };
  }
  return { label: species.era.toUpperCase(), className: 'bg-stone-900 text-stone-200 border-stone-500/50' };
}

function getFormationBadge(species: Species): { label: string; className: string } {
  const fm = species.formation.toLowerCase();

  if (fm.includes('jagua formation') || fm.includes('jagua vieja')) {
    return {
      label: 'Jagua Fm · Cuba',
      className: 'bg-teal-950/80 text-teal-200 border-teal-400/55',
    };
  }
  if (fm.includes('san sebastián') || fm.includes('san sebastian')) {
    return {
      label: 'San Sebastián Fm · PR',
      className: 'bg-cyan-950/80 text-cyan-200 border-cyan-400/55',
    };
  }
  if (fm.includes('obsidian caldera')) {
    return {
      label: 'Obsidian Caldera',
      className: 'bg-emerald-950/80 text-emerald-200 border-emerald-400/55',
    };
  }
  if (fm.includes('suncarved')) {
    return {
      label: 'Suncarved Canyons',
      className: 'bg-amber-950/80 text-amber-200 border-amber-400/55',
    };
  }
  if (fm.includes('bad cache rapids') || fm.includes('churchill river') || fm.includes('red river fm')) {
    return {
      label: 'Ordovician Reef MB',
      className: 'bg-teal-950/85 text-teal-200 border-teal-400/55',
    };
  }
  if (fm.includes('winnipegosis') || fm.includes('elm point')) {
    return {
      label: 'Devonian Reef SK/MB',
      className: 'bg-amber-950/85 text-amber-200 border-amber-400/55',
    };
  }
  if (fm.includes('pasquia') || fm.includes('ashville') || fm.includes('favel')) {
    return {
      label: 'Pasquia / Ashville SK',
      className: 'bg-cyan-950/85 text-cyan-200 border-cyan-400/55',
    };
  }
  if (fm.includes('pierre shale') && fm.includes('manitoba')) {
    return {
      label: 'Pierre Shale MB',
      className: 'bg-sky-950/85 text-sky-200 border-sky-400/55',
    };
  }
  if (fm.includes('lake agassiz') || fm.includes('bird / nelson')) {
    return {
      label: 'Lake Agassiz MB/SK',
      className: 'bg-indigo-950/85 text-sky-100 border-sky-300/55',
    };
  }
  if (fm.includes('caturrita')) {
    return {
      label: 'Caturrita FM BR',
      className: 'bg-rose-950/80 text-rose-200 border-rose-400/55',
    };
  }
  if (fm.includes('mccoy brook') || fm.includes('elliot')) {
    return {
      label: 'Elliot / McCoy Brook',
      className: 'bg-sky-950/80 text-sky-200 border-sky-400/55',
    };
  }
  if (fm.includes('chadron')) {
    return {
      label: 'Chadron FM SD',
      className: 'bg-lime-950/80 text-lime-200 border-lime-400/55',
    };
  }
  if (fm.includes('thomas farm')) {
    return {
      label: 'Thomas Farm FL',
      className: 'bg-yellow-950/80 text-yellow-200 border-yellow-400/55',
    };
  }
  if (fm.includes('marsland') || fm.includes('runningwater')) {
    return {
      label: 'Marsland FM NE',
      className: 'bg-yellow-950/80 text-yellow-200 border-yellow-400/55',
    };
  }
  if (fm.includes('sheep creek') || fm.includes('olcott')) {
    return {
      label: 'Sheep Creek NE',
      className: 'bg-amber-950/80 text-amber-200 border-amber-400/55',
    };
  }
  if (fm.includes('shanwang')) {
    return {
      label: 'Shanwang FM CN',
      className: 'bg-emerald-950/80 text-emerald-200 border-emerald-400/55',
    };
  }
  if (fm.includes('ash hollow') || fm.includes('valentine')) {
    return {
      label: 'Ash Hollow NE',
      className: 'bg-amber-950/80 text-amber-200 border-amber-400/55',
    };
  }
  if (fm.includes('mun river')) {
    return {
      label: 'Mun River TH',
      className: 'bg-amber-950/85 text-amber-200 border-amber-400/55',
    };
  }
  if (fm.includes('haile 7g')) {
    return {
      label: 'Haile 7G FL',
      className: 'bg-sky-950/80 text-sky-200 border-sky-400/55',
    };
  }
  if (fm.includes('yangtze')) {
    return {
      label: 'Yangtze Wetlands CN',
      className: 'bg-teal-950/80 text-teal-200 border-teal-400/55',
    };
  }
  if (fm.includes('cypress swamps') || fm.includes('coastal plain')) {
    return {
      label: 'SE USA Wetlands',
      className: 'bg-teal-950/80 text-teal-200 border-teal-400/55',
    };
  }
  if (fm.includes("wally") || fm.includes('st. mary') || species.era === 'pleistocene') {
    return {
      label: "Wally's Beach AB",
      className: 'bg-sky-950/75 text-sky-200 border-sky-400/50',
    };
  }
  if (fm.includes('halgaito')) {
    return {
      label: 'Halgaito FM UT',
      className: 'bg-[#9b3d26]/30 text-[#f4a261] border-[#e76f51]/50',
    };
  }
  if (fm.includes('honaker')) {
    return {
      label: 'Honaker Trail UT',
      className: 'bg-slate-800/85 text-stone-200 border-stone-400/45',
    };
  }
  if (fm.includes('moenkopi')) {
    return {
      label: 'Moenkopi UT',
      className: 'bg-[#b9492c]/30 text-[#ff9f68] border-[#e76f51]/50',
    };
  }
  if (fm.includes('organ rock')) {
    return {
      label: 'Organ Rock UT',
      className: 'bg-[#b9492c]/25 text-[#f4a261] border-[#e76f51]/45',
    };
  }
  if (fm.includes('cutler') || fm.includes('wichita')) {
    return {
      label: 'Cutler Group UT',
      className: 'bg-[#c95b38]/25 text-[#f4a261] border-[#e76f51]/45',
    };
  }
  if (fm.includes('clearwater')) {
    return {
      label: 'Clearwater AB',
      className: 'bg-slate-800/80 text-sky-200 border-sky-400/40',
    };
  }
  if (fm.includes('milk river')) {
    return {
      label: 'Milk River AB',
      className: 'bg-[#b58938]/25 text-[#f6bd60] border-[#d48b28]/45',
    };
  }
  if (fm.includes('oldman') && fm.includes('dinosaur park')) {
    return {
      label: 'Oldman / DP Park AB',
      className: 'bg-[#c97a28]/25 text-[#f6bd60] border-[#e76f51]/45',
    };
  }
  if (fm.includes('oldman')) {
    return {
      label: 'Oldman FM AB',
      className: 'bg-[#b58938]/25 text-[#f6bd60] border-[#d48b28]/45',
    };
  }
  if (fm.includes('dinosaur park')) {
    return {
      label: 'Dinosaur Park AB',
      className: 'bg-[#e76f51]/20 text-[#f4a261] border-[#e76f51]/45',
    };
  }
  if (fm.includes('horseshoe canyon')) {
    return {
      label: 'Horseshoe Canyon AB',
      className: 'bg-[#d48b28]/20 text-[#f6bd60] border-[#d48b28]/45',
    };
  }
  if (fm.includes('bearpaw')) {
    return {
      label: 'Bearpaw Sea AB',
      className: 'bg-cyan-950/60 text-cyan-300 border-cyan-500/40',
    };
  }
  if (fm.includes('paskapoo') || (fm.includes('scollard') && fm.includes('paleocene'))) {
    return {
      label: 'Scollard / Paleocene AB',
      className: 'bg-amber-950/70 text-amber-200 border-amber-400/50',
    };
  }
  if (fm.includes('scollard')) {
    return {
      label: 'Scollard AB',
      className: 'bg-amber-950/60 text-amber-300 border-amber-500/40',
    };
  }
  if (fm.includes('kem kem') || fm.includes('ifezouane') || fm.includes('aoufous')) {
    return {
      label: 'Kem Kem MA',
      className: 'bg-orange-950/75 text-orange-200 border-orange-400/50',
    };
  }
  if (fm.includes('shaximiao')) {
    return {
      label: 'Upper Shaximiao CN',
      className: 'bg-rose-950/75 text-rose-200 border-rose-400/50',
    };
  }
  if (fm.includes('siwalik')) {
    return {
      label: 'Siwalik Delta',
      className: 'bg-amber-950/70 text-amber-200 border-amber-400/50',
    };
  }
  if (fm.includes('pebas')) {
    return {
      label: 'Pebas Marsh',
      className: 'bg-emerald-950/75 text-emerald-200 border-emerald-400/50',
    };
  }
  if (fm.includes('pisco')) {
    return {
      label: 'Pisco Bay PE',
      className: 'bg-cyan-950/75 text-cyan-200 border-cyan-400/50',
    };
  }
  if (fm.includes('tesuque')) {
    return {
      label: 'Tesuque Basin NM',
      className: 'bg-amber-950/70 text-amber-200 border-amber-400/50',
    };
  }
  if (fm.includes('birket qarun') || fm.includes('qasr el sagha') || fm.includes('fayum')) {
    return {
      label: 'Fayum Coast EG',
      className: 'bg-emerald-950/75 text-teal-200 border-teal-400/50',
    };
  }
  if (fm.includes('tremp') || fm.includes('conques') || fm.includes('talarn')) {
    return {
      label: 'Tremp Island ES',
      className: 'bg-orange-950/70 text-amber-200 border-orange-400/50',
    };
  }
  if (fm.includes('golmayo') || fm.includes('las hoyas')) {
    return {
      label: 'Golmayo Basin ES',
      className: 'bg-lime-950/75 text-lime-200 border-lime-400/50',
    };
  }
  if (fm.includes('morrison')) {
    return {
      label: 'Morrison FM',
      className: 'bg-emerald-950/60 text-emerald-300 border-emerald-500/40',
    };
  }
  if (fm.includes('javelina')) {
    return {
      label: 'Javelina FM',
      className: 'bg-orange-950/60 text-orange-300 border-orange-500/40',
    };
  }
  if (fm.includes('tecovas') || fm.includes('dockum')) {
    return {
      label: 'Tecovas FM TX',
      className: 'bg-amber-950/60 text-amber-300 border-amber-500/45',
    };
  }
  if (fm.includes('burgess')) {
    return {
      label: 'Burgess Shale',
      className: 'bg-indigo-950/60 text-indigo-300 border-indigo-500/40',
    };
  }
  if (fm.includes('rawnsley') || fm.includes('nilpena') || fm.includes('ediacara')) {
    return {
      label: 'Nilpena Ediacara SA',
      className: 'bg-teal-950/80 text-teal-200 border-teal-400/55',
    };
  }
  if (fm.includes('hawkesbury') || fm.includes('brookvale') || fm.includes('wianamatta')) {
    return {
      label: 'Hawkesbury / Brookvale NSW',
      className: 'bg-rose-950/75 text-rose-200 border-rose-400/55',
    };
  }
  if (fm.includes('wonthaggi') || fm.includes('flat rocks') || fm.includes('eumeralla')) {
    return {
      label: 'Flat Rocks VIC',
      className: 'bg-emerald-950/70 text-emerald-200 border-emerald-400/50',
    };
  }
  if (fm.includes('gingin') || fm.includes('molecap')) {
    return {
      label: 'Perth Gingin Chalk WA',
      className: 'bg-stone-900/80 text-stone-100 border-stone-300/60',
    };
  }
  if (fm.includes('carnarvon') || fm.includes('birdrong') || fm.includes('miria')) {
    return {
      label: 'Carnarvon Basin WA',
      className: 'bg-amber-950/75 text-amber-200 border-amber-400/55',
    };
  }
  if (fm.includes('maryborough') || fm.includes('laura')) {
    return {
      label: 'Maryborough / Laura QLD',
      className: 'bg-rose-950/75 text-rose-200 border-rose-400/50',
    };
  }
  if (fm.includes('broome')) {
    return {
      label: 'Broome Sandstone WA',
      className: 'bg-orange-950/75 text-orange-200 border-orange-400/55',
    };
  }
  if (fm.includes('wahgi') || fm.includes('ieru') || fm.includes('chim') || fm.includes('mullens') || fm.includes('wapenamanda')) {
    return {
      label: 'PNG Northern Shelf',
      className: 'bg-teal-950/80 text-teal-200 border-teal-400/55',
    };
  }
  if (fm.includes('toolebuc') || fm.includes('winton') || fm.includes('eromanga') || fm.includes('allaru')) {
    return {
      label: 'Eromanga / Winton QLD',
      className: 'bg-cyan-950/75 text-cyan-200 border-cyan-400/50',
    };
  }
  if (fm.includes('conway') || fm.includes('okarahia') || fm.includes('kahuitara')) {
    return {
      label: 'Conway / Okarahia NZ',
      className: 'bg-teal-950/80 text-teal-200 border-teal-400/55',
    };
  }
  if (fm.includes('tahora') || fm.includes('mangahouanga') || fm.includes('zealandia')) {
    return {
      label: 'Tahora / Mangahouanga NZ',
      className: 'bg-emerald-950/80 text-teal-200 border-teal-400/55',
    };
  }
  if (fm.includes('new caledonia')) {
    return {
      label: 'New Caledonia Uplift',
      className: 'bg-emerald-950/80 text-emerald-200 border-emerald-400/55',
    };
  }
  if (fm.includes('malaita') || fm.includes('solomon') || fm.includes('ontong java') || fm.includes('makira')) {
    return {
      label: 'Solomon Pelagic Facies',
      className: 'bg-sky-950/80 text-sky-200 border-sky-400/55',
    };
  }
  if (fm.includes('anacleto')) {
    return {
      label: 'Anacleto FM AR',
      className: 'bg-orange-950/80 text-amber-200 border-orange-400/55',
    };
  }
  if (fm.includes('cedar mountain')) {
    return {
      label: 'Cedar Mountain UT',
      className: 'bg-emerald-950/80 text-emerald-200 border-emerald-400/55',
    };
  }
  if (fm.includes('pen formation') || fm.includes('coahuila')) {
    return {
      label: 'Pen FM · Coahuila MX',
      className: 'bg-lime-950/80 text-lime-200 border-lime-400/55',
    };
  }
  if (fm.includes('folkestone')) {
    return {
      label: 'Folkestone Chalk UK',
      className: 'bg-slate-800/85 text-slate-100 border-slate-300/60',
    };
  }
  if (fm.includes('two medicine')) {
    return {
      label: 'Two Medicine MT',
      className: 'bg-amber-950/80 text-amber-200 border-amber-400/55',
    };
  }
  if (fm.includes('hell creek')) {
    return {
      label: 'Hell Creek MT',
      className: 'bg-emerald-950/80 text-emerald-200 border-emerald-400/55',
    };
  }
  if (fm.includes('antlers')) {
    return {
      label: 'Antlers FM OK',
      className: 'bg-orange-950/80 text-orange-200 border-orange-400/55',
    };
  }
  if (fm.includes('bajo de la carpa')) {
    return {
      label: 'Bajo de la Carpa AR',
      className: 'bg-rose-950/80 text-amber-200 border-rose-400/55',
    };
  }
  if (fm.includes('bayan shireh')) {
    return {
      label: 'Bayan Shireh MN',
      className: 'bg-amber-950/80 text-yellow-200 border-amber-400/55',
    };
  }
  if (fm.includes('alagteeg')) {
    return {
      label: 'Alagteeg FM Gobi',
      className: 'bg-orange-950/80 text-amber-200 border-orange-400/55',
    };
  }
  if (fm.includes('adamantina') || fm.includes('bauru')) {
    return {
      label: 'Adamantina FM BR',
      className: 'bg-amber-950/80 text-amber-200 border-amber-400/55',
    };
  }
  if (fm.includes('nemegt') || fm.includes('bugin tsav')) {
    return {
      label: 'Nemegt FM Gobi',
      className: 'bg-red-950/80 text-orange-200 border-red-400/55',
    };
  }
  if (fm.includes('wahweap') || fm.includes('grand staircase')) {
    return {
      label: 'Wahweap FM UT',
      className: 'bg-teal-950/80 text-teal-200 border-teal-400/55',
    };
  }
  if (fm.includes('sebe') || fm.includes('hațeg') || fm.includes('hateg')) {
    return {
      label: 'Sebeș · Hațeg RO',
      className: 'bg-purple-950/80 text-purple-200 border-purple-400/55',
    };
  }
  if (fm.includes('jiufotang') || fm.includes('jehol') || fm.includes('yixian') || fm.includes('chaoyang')) {
    return {
      label: fm.includes('jiufotang') ? 'Jiufotang · Jehol CN' : 'Jehol Group CN',
      className: 'bg-sky-950/80 text-sky-200 border-sky-400/55',
    };
  }
  if (fm.includes('cañadón asfalto') || fm.includes('canadon asfalto')) {
    return {
      label: 'Cañadón Asfalto AR',
      className: 'bg-amber-950/80 text-amber-200 border-amber-400/55',
    };
  }
  if (fm.includes('romualdo') || fm.includes('araripe')) {
    return {
      label: 'Romualdo · Araripe BR',
      className: 'bg-teal-950/80 text-emerald-200 border-teal-400/55',
    };
  }
  if (fm.includes('xiaoxiong') || fm.includes('tangshang') || fm.includes('linhai')) {
    return {
      label: 'Xiaoxiong FM CN',
      className: 'bg-orange-950/80 text-orange-200 border-orange-400/55',
    };
  }
  if (fm.includes('pant quarry')) {
    return {
      label: 'Pant Quarry Wales',
      className: 'bg-sky-950/80 text-sky-200 border-sky-400/55',
    };
  }
  if (fm.includes('tiaojishan') || fm.includes('rhaetic')) {
    return {
      label: 'Tiaojishan / Rhaetic',
      className: 'bg-indigo-950/80 text-indigo-200 border-indigo-400/55',
    };
  }
  if (fm.includes('ksar metlili') || fm.includes('anoual')) {
    return {
      label: 'Ksar Metlili MA',
      className: 'bg-amber-950/80 text-amber-200 border-amber-400/55',
    };
  }
  if (fm.includes('shar teg') || fm.includes('ulaan malgait')) {
    return {
      label: 'Shar Teg MN',
      className: 'bg-lime-950/80 text-lime-200 border-lime-400/55',
    };
  }
  if (fm.includes('chinle')) {
    return {
      label: 'Chinle FM AZ/NM',
      className: 'bg-rose-950/80 text-amber-200 border-rose-400/55',
    };
  }
  if (fm.includes('cerrejón') || fm.includes('cerrejon')) {
    return {
      label: 'Cerrejón FM Colombia',
      className: 'bg-emerald-950/80 text-emerald-200 border-emerald-400/55',
    };
  }
  if (fm.includes('solimões') || fm.includes('solimoes') || fm.includes('acre basin')) {
    return {
      label: 'Solimões FM Brazil',
      className: 'bg-yellow-950/80 text-yellow-200 border-yellow-400/55',
    };
  }
  if (fm.includes('maevarano') || fm.includes('mahajanga')) {
    return {
      label: 'Maevarano FM MG',
      className: 'bg-amber-950/80 text-amber-200 border-amber-400/55',
    };
  }
  if (fm.includes('santa maria') || fm.includes('ischigualasto')) {
    return {
      label: fm.includes('ischigualasto') ? 'Ischigualasto AR' : 'Santa Maria BR',
      className: 'bg-rose-950/80 text-amber-200 border-rose-400/55',
    };
  }
  if (fm.includes('stubensandstein') || fm.includes('löwenstein') || fm.includes('lowenstein')) {
    return {
      label: 'Stubensandstein DE',
      className: 'bg-rose-950/80 text-rose-200 border-rose-400/55',
    };
  }
  if (fm.includes('britta dal') || fm.includes('celsius bjerg')) {
    return {
      label: 'Celsius Bjerg GL',
      className: 'bg-teal-950/80 text-teal-200 border-teal-400/55',
    };
  }
  if (fm.includes('loanhead') || fm.includes('lower limestone')) {
    return {
      label: 'Midlothian Coal UK',
      className: 'bg-amber-950/80 text-amber-200 border-amber-500/55',
    };
  }
  if (fm.includes('linton') || fm.includes('allegheny')) {
    return {
      label: 'Linton Coal OH',
      className: 'bg-amber-950/80 text-amber-200 border-amber-500/55',
    };
  }
  if (fm.includes('garnett') || fm.includes('rock lake')) {
    return {
      label: 'Garnett Shale KS',
      className: 'bg-amber-950/80 text-amber-200 border-amber-500/55',
    };
  }
  if (fm.includes('speiser shale')) {
    return {
      label: 'Speiser Shale KS',
      className: 'bg-orange-950/80 text-orange-200 border-orange-400/55',
    };
  }
  if (fm.includes('autun') || fm.includes('muse shale')) {
    return {
      label: 'Autun Basin FR',
      className: 'bg-orange-950/80 text-orange-200 border-orange-400/55',
    };
  }
  if (fm.includes('knocklofty') || fm.includes('blina')) {
    return {
      label: 'Knocklofty / Blina AU',
      className: 'bg-rose-950/80 text-rose-200 border-rose-400/55',
    };
  }
  if (fm.includes('argana') || fm.includes('timezgadiouine')) {
    return {
      label: 'Argana Basin MA',
      className: 'bg-rose-950/80 text-amber-200 border-rose-400/55',
    };
  }
  if (fm.includes('cambridge greensand')) {
    return {
      label: 'Cambridge Greensand UK',
      className: 'bg-blue-950/80 text-sky-200 border-blue-400/55',
    };
  }
  if (fm.includes('speeton') || fm.includes('cremlingen')) {
    return {
      label: 'Speeton Shelf DE/UK',
      className: 'bg-cyan-950/80 text-cyan-200 border-cyan-400/55',
    };
  }
  if (fm.includes('purbeck') || fm.includes('swanage')) {
    return {
      label: 'Purbeck Lagoons UK',
      className: 'bg-lime-950/80 text-lime-200 border-lime-400/55',
    };
  }
  if (fm.includes('allen formation') || fm.includes('cerro de guerra')) {
    return {
      label: 'Allen FM Patagonia',
      className: 'bg-amber-950/80 text-amber-200 border-amber-400/55',
    };
  }
  if (fm.includes('tarrant')) {
    return {
      label: 'Tarrant FM TX',
      className: 'bg-sky-950/80 text-cyan-200 border-sky-400/55',
    };
  }
  if (fm.includes('bissekty') || fm.includes('kyzylkum')) {
    return {
      label: 'Bissekty FM UZ',
      className: 'bg-lime-950/80 text-lime-200 border-lime-400/55',
    };
  }
  if (fm.includes('laño') || fm.includes('lano') || fm.includes('trevi')) {
    return {
      label: 'Laño Beds ES',
      className: 'bg-emerald-950/80 text-emerald-200 border-emerald-400/55',
    };
  }
  if (fm.includes('lo hueco') || fm.includes('villalba')) {
    return {
      label: 'Lo Hueco ES',
      className: 'bg-emerald-950/80 text-teal-200 border-emerald-400/55',
    };
  }
  if (fm.includes('bahariya') || fm.includes('gebel el dist')) {
    return {
      label: 'Bahariya FM EG',
      className: 'bg-amber-950/80 text-amber-200 border-amber-400/55',
    };
  }
  if (fm.includes('huincul') || fm.includes('candeleros') || fm.includes('neuqu')) {
    return {
      label: 'Neuquén Basin AR',
      className: 'bg-orange-950/80 text-orange-200 border-orange-400/55',
    };
  }
  if (fm.includes('santa marta') || fm.includes('snow hill') || fm.includes('bertodano') || fm.includes('antarct')) {
    return {
      label: 'James Ross Polar AQ',
      className: 'bg-sky-950/80 text-sky-200 border-sky-300/55',
    };
  }
  if (fm.includes('miria') || fm.includes('gingin') || fm.includes('molecap')) {
    return {
      label: 'WA Chalk & Miria',
      className: 'bg-slate-800/85 text-slate-100 border-slate-300/60',
    };
  }
  if (fm.includes('tasman') || fm.includes('lord howe')) {
    return {
      label: 'Tasman Spreading Rift',
      className: 'bg-teal-950/80 text-teal-200 border-teal-400/55',
    };
  }
  if (fm.includes('prince creek') || fm.includes('nanushuk')) {
    return {
      label: 'Prince Creek Arctic AK',
      className: 'bg-blue-950/80 text-blue-200 border-blue-400/55',
    };
  }
  if (fm.includes('aguja') || fm.includes('blufftown')) {
    return {
      label: 'Aguja / Blufftown',
      className: 'bg-teal-950/75 text-teal-200 border-teal-400/50',
    };
  }
  if (fm.includes('rio do rasto') || fm.includes('pangaean') || fm.includes('saar-nahe')) {
    return {
      label: 'Pangaean Bayou',
      className: 'bg-emerald-950/70 text-teal-200 border-teal-500/45',
    };
  }
  if (fm.includes('solnhofen')) {
    return {
      label: 'Solnhofen DE',
      className: 'bg-cyan-950/70 text-teal-200 border-teal-400/50',
    };
  }
  if (fm.includes('brunn')) {
    return {
      label: 'Brunn Quarry DE',
      className: 'bg-rose-950/60 text-rose-300 border-rose-500/45',
    };
  }
  if (fm.includes('blue lias') || fm.includes('charmouth')) {
    return {
      label: 'Jurassic Sea',
      className: 'bg-sky-950/60 text-sky-300 border-sky-500/40',
    };
  }
  if (fm.includes('escuminac')) {
    return {
      label: 'Escuminac QC',
      className: 'bg-violet-950/60 text-violet-300 border-violet-500/40',
    };
  }
  if (fm.includes('fram')) {
    return {
      label: 'Arctic Devonian',
      className: 'bg-teal-950/60 text-teal-300 border-teal-500/40',
    };
  }
  if (fm.includes('cleveland') || fm.includes('klerf')) {
    return {
      label: 'Devonian Sea',
      className: 'bg-slate-800/80 text-slate-300 border-slate-500/40',
    };
  }
  if (fm.includes('churchill') || fm.includes('trenton')) {
    return {
      label: 'Ordovician Sea',
      className: 'bg-blue-950/60 text-blue-300 border-blue-500/40',
    };
  }

  return {
    label: species.era.toUpperCase(),
    className: 'bg-stone-800 text-stone-300 border-stone-600/40',
  };
}

export const FieldGuideModal: React.FC<FieldGuideModalProps> = ({
  isOpen,
  onClose,
  onSpawnNearby,
  scannedSpeciesIds,
  burrowEcologyLogged = false,
  activeRegion = 'lost_basin',
  discoveredPermianEras,
  collectedPermianSpecimens,
  discoveredAlbertaEras,
  collectedAlbertaSpecimens,
  discoveredIceAgeZones,
  collectedIceAgeSpecimens,
  discoveredKemKemZones,
  collectedKemKemSpecimens,
  unlockedMuseumSpecimens = {},
  observedBehaviorNotes = {},
}) => {
  const normalizedActive = normalizeExpeditionRegionId(activeRegion);
  const [activeTab, setActiveTab] = useState<'species' | 'flora' | 'strata' | 'botanical' | 'specimens'>('species');
  const [strataRegionTab, setStrataRegionTab] = useState<ExpeditionRegionId>(
    normalizedActive === 'lost_basin' ||
      normalizedActive === 'cutler_permian' ||
      normalizedActive === 'pleistocene_ice_age' ||
      normalizedActive === 'kem_kem'
      ? normalizedActive
      : 'lost_basin'
  );
  const [selectedSpecies, setSelectedSpecies] = useState<Species>(SPECIES_CATALOG[0]);
  const [selectedFlora, setSelectedFlora] = useState<AustralianFloraEntry>(COMPENDIUM_FLORA_CATALOG[0]);
  const [floraSearchQuery, setFloraSearchQuery] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [regionFilter, setRegionFilter] = useState<string>('all');
  const [eraFilter, setEraFilter] = useState<string>('all');
  const [dietFilter, setDietFilter] = useState<string>('all');
  const [habitatFilter, setHabitatFilter] = useState<string>('all');
  const [currentAnim, setCurrentAnim] = useState<AnimationState>('idle');
  const [showHumanScale, setShowHumanScale] = useState(false);

  useEffect(() => {
    if (isOpen) {
      if (
        normalizedActive === 'lost_basin' ||
        normalizedActive === 'cutler_permian' ||
        normalizedActive === 'pleistocene_ice_age' ||
        normalizedActive === 'kem_kem'
      ) {
        setStrataRegionTab(normalizedActive);
      } else {
        setStrataRegionTab(normalizedActive);
      }
    }
  }, [isOpen, normalizedActive]);

  // Strict zero-duplicate Field Guide entry list
  const uniqueSpeciesCatalog = Array.from(
    new Map(SPECIES_CATALOG.map((species) => [species.id, species])).values()
  );
  const speciesScannedCount = uniqueSpeciesCatalog.filter((s) => scannedSpeciesIds.has(s.id)).length;
  const floraScannedCount = COMPENDIUM_FLORA_CATALOG.filter((f) => scannedSpeciesIds.has(f.id)).length;
  const filteredFlora = COMPENDIUM_FLORA_CATALOG.filter((f) => {
    const q = floraSearchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      f.name.toLowerCase().includes(q) ||
      f.scientificName.toLowerCase().includes(q) ||
      f.formation.toLowerCase().includes(q) ||
      f.distribution.toLowerCase().includes(q) ||
      f.lineage.toLowerCase().includes(q) ||
      (f.eraTag?.toLowerCase().includes(q) ?? false)
    );
  });

  const selectedRegionSpec =
    regionFilter !== 'all' &&
    regionFilter !== 'cretaceous_universe' &&
    regionFilter !== 'obsidian_caldera' &&
    regionFilter !== 'redstone_plateau'
      ? getEraWorldSpec(regionFilter as ExpeditionRegionId)
      : null;

  const OBSIDIAN_CALDERA_COMPENDIUM_IDS = new Set([
    'budurovignathus',
    'carnepigondolella',
    'carniodus',
    'cavusgnathus',
    'chiosella',
    'chirodella',
    'kockelella',
    'beelzebufo',
    'zhyraornis',
    'argentinadraco',
    'balaenognathus',
    'adeopapposaurus',
    'adratiklit',
    'adamantisaurus',
    'adasaurus',
    'adelolophus',
  ]);

  const REDSTONE_PLATEAU_COMPENDIUM_IDS = new Set([
    'feitianius',
    'ozraptor',
    'haliskia',
    'tenuicruris',
    'aerodraco',
    'adelolophus',
  ]);

  const filteredSpecies = uniqueSpeciesCatalog.filter((s) => {
    const q = searchQuery.toLowerCase();
    const matchSearch =
      s.name.toLowerCase().includes(q) ||
      s.scientificName.toLowerCase().includes(q) ||
      s.clade.toLowerCase().includes(q) ||
      (s.cladeDisplayLabel?.toLowerCase().includes(q) ?? false) ||
      s.formation.toLowerCase().includes(q) ||
      s.timePeriod.toLowerCase().includes(q);
    const matchRegion =
      regionFilter === 'all' ||
      (regionFilter === 'obsidian_caldera' && OBSIDIAN_CALDERA_COMPENDIUM_IDS.has(s.id)) ||
      (regionFilter === 'redstone_plateau' && REDSTONE_PLATEAU_COMPENDIUM_IDS.has(s.id)) ||
      (regionFilter === 'cretaceous_universe' && CRETACEOUS_UNIVERSE_SPECIES_MAP.has(s.id)) ||
      s.regionId === regionFilter ||
      Boolean(selectedRegionSpec?.nativeSpeciesIds.includes(s.id)) ||
      (regionFilter === 'lost_basin' && !s.regionId && s.drumhellerNative);
    const tp = s.timePeriod.toLowerCase();
    const matchEra =
      eraFilter === 'all' ||
      s.era === eraFilter ||
      (eraFilter === 'modern' && (s.era === 'modern' || tp.includes('modern'))) ||
      (eraFilter === 'pleistocene' && (s.era === 'pleistocene' || tp.includes('pleistocene'))) ||
      (eraFilter === 'paleozoic' && (s.era === 'paleozoic' || s.era === 'permian')) ||
      (eraFilter === 'oligocene' && (s.era === 'oligocene' || tp.includes('oligocene'))) ||
      (eraFilter === 'eocene' && (s.era === 'eocene' || tp.includes('eocene'))) ||
      (eraFilter === 'paleocene' && tp.includes('paleocene')) ||
      (eraFilter === 'carboniferous' && (tp.includes('carboniferous') || tp.includes('pennsylvanian') || tp.includes('mississippian'))) ||
      (eraFilter === 'pennsylvanian' && tp.includes('pennsylvanian')) ||
      (eraFilter === 'devonian' && tp.includes('devonian')) ||
      (eraFilter === 'silurian' && tp.includes('silurian')) ||
      (eraFilter === 'ordovician' && tp.includes('ordovician')) ||
      (eraFilter === 'cambrian' && tp.includes('cambrian')) ||
      (eraFilter === 'ediacaran' && (s.era === 'ediacaran' || tp.includes('ediacaran')));
    const matchDiet = dietFilter === 'all' || s.diet === dietFilter;
    const matchHabitat = habitatFilter === 'all' || s.habitat === habitatFilter;
    return matchSearch && matchRegion && matchEra && matchDiet && matchHabitat;
  });

  const playVocalization = () => {
    RealAudioEngine.playCreatureCall(selectedSpecies.soundType, selectedSpecies.lengthMeters, 0);
  };

  if (!isOpen) return null;

  const selectedBadge = getFormationBadge(selectedSpecies);
  const selectedUniverseEntry = CRETACEOUS_UNIVERSE_SPECIES_MAP.get(selectedSpecies.id);
  const selectedDossierRegionSpec = selectedSpecies.regionId
    ? getEraWorldSpec(selectedSpecies.regionId)
    : undefined;
  const selectedLocalityOrigin =
    selectedSpecies.coordinates ??
    (selectedUniverseEntry
      ? selectedUniverseEntry.coordinates
      : selectedSpecies.regionId
        ? GeoProjection.getOriginForRegion(selectedSpecies.regionId)
        : undefined);

  const handleResetFilters = () => {
    setSearchQuery('');
    setRegionFilter('all');
    setEraFilter('all');
    setDietFilter('all');
    setHabitatFilter('all');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-[#06080b]/82 backdrop-blur-md">
      <div className="relative w-full max-w-6xl h-[94vh] sm:h-[90vh] bg-[#0c1014] border border-white/15 rounded-2xl flex flex-col overflow-hidden shadow-2xl shadow-black/95 font-['Inter']">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 px-5 sm:px-6 py-3 sm:py-4 border-b border-white/10 bg-[#121820] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 bg-[#d48b28]/20 border border-[#d48b28]/40 rounded-lg text-[#f4a261] shrink-0">
              <Compass className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-xl font-bold tracking-wide text-[#fdf0d5] font-['Chakra_Petch'] truncate">
                PALEO FIELD GUIDE COMPENDIUM
              </h2>
              <p className="text-[11px] sm:text-xs text-stone-400 truncate">
                {uniqueSpeciesCatalog.length} Documented Species · Blockbench Cuboid Rigs &amp; PBR Taxonomy
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 max-w-full min-w-0 w-full sm:w-auto justify-between sm:justify-end">
            <div className="paleo-scrollbar flex items-center bg-[#090d11] border border-white/12 rounded-lg p-0.5 text-[11px] sm:text-xs font-mono overflow-x-auto max-w-full">
              <button
                onClick={() => setActiveTab('species')}
                className={`px-2.5 sm:px-3 py-1.5 rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  activeTab === 'species'
                    ? 'bg-[#d48b28] text-black font-bold'
                    : 'text-stone-300 hover:text-white'
                }`}
              >
                Species ({speciesScannedCount}/{uniqueSpeciesCatalog.length})
              </button>
              <button
                onClick={() => setActiveTab('flora')}
                className={`px-2.5 sm:px-3 py-1.5 rounded-md flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  activeTab === 'flora'
                    ? 'bg-emerald-500 text-black font-bold'
                    : 'text-stone-300 hover:text-white'
                }`}
              >
                <Trees className="w-3.5 h-3.5 shrink-0" />
                Flora ({floraScannedCount}/{COMPENDIUM_FLORA_CATALOG.length})
              </button>
              <button
                onClick={() => setActiveTab('strata')}
                className={`px-2.5 sm:px-3 py-1.5 rounded-md flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  activeTab === 'strata'
                    ? normalizedActive === 'kem_kem'
                      ? 'bg-orange-500 text-black font-bold'
                      : normalizedActive === 'pleistocene_ice_age'
                        ? 'bg-sky-400 text-[#061822] font-bold'
                        : normalizedActive === 'cutler_permian'
                          ? 'bg-[#c95b38] text-[#fff3e6] font-bold'
                          : 'bg-[#d48b28] text-black font-bold'
                    : 'text-stone-300 hover:text-white'
                }`}
              >
                <Layers className="w-3.5 h-3.5 shrink-0" />
                {normalizedActive === 'kem_kem'
                  ? `Kem Kem Zones (${discoveredKemKemZones?.size ?? 1}/${KEM_KEM_ZONES.length})`
                  : normalizedActive === 'pleistocene_ice_age'
                    ? `Glacial Zones (${discoveredIceAgeZones?.size ?? 1}/4)`
                    : normalizedActive === 'cutler_permian'
                      ? `Utah Strata (${discoveredPermianEras?.size ?? 1}/${PERMIAN_STRATA_ERAS.length})`
                      : normalizedActive === 'lost_basin'
                        ? `Alberta Strata (${discoveredAlbertaEras?.size ?? 1}/7)`
                        : `Formations & Outcrops (${ERA_WORLD_ORDER.length})`}
              </button>
              <button
                onClick={() => setActiveTab('botanical')}
                className={`px-2.5 sm:px-3 py-1.5 rounded-md flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  activeTab === 'botanical'
                    ? 'bg-emerald-500 text-black font-bold'
                    : 'text-stone-300 hover:text-white'
                }`}
              >
                <Leaf className="w-3.5 h-3.5 shrink-0" />
                Botanical Flora ({BOTANICAL_GUIDE_LIST.length})
              </button>
              <button
                onClick={() => setActiveTab('specimens')}
                className={`px-2.5 sm:px-3 py-1.5 rounded-md flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  activeTab === 'specimens'
                    ? 'bg-amber-400 text-black font-bold'
                    : 'text-stone-300 hover:text-white'
                }`}
              >
                <Award className="w-3.5 h-3.5 shrink-0" />
                Museum Specimens ({Object.keys(unlockedMuseumSpecimens).length}/{MUSEUM_SPECIMEN_CATALOG.length})
              </button>
            </div>
            <button
              onClick={onClose}
              className="p-2 text-stone-400 hover:text-white rounded-lg hover:bg-stone-800/60 transition-colors cursor-pointer shrink-0"
              aria-label="Close Field Guide"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {activeTab === 'flora' ? (
          <>
            <div className="px-3 sm:px-6 py-3 bg-[#161310] border-b border-[#2d251d] flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="relative w-full sm:max-w-sm">
                <Search className="absolute left-3 top-2.5 w-4 h-4 text-stone-400" />
                <input
                  type="text"
                  placeholder="Search Australian Cretaceous & Suncarved Desert flora..."
                  value={floraSearchQuery}
                  onChange={(e) => setFloraSearchQuery(e.target.value)}
                  className="w-full bg-[#0d0c0a] border border-[#3e3428] rounded-lg pl-9 pr-4 py-2 text-xs text-white placeholder-stone-500 focus:outline-none focus:border-emerald-400"
                />
              </div>
              <div className="text-[11px] font-mono text-emerald-300">
                Australia &amp; Suncarved Canyons · [5] Bio-Scanner Logs Taxa (+XP)
              </div>
            </div>

            <div className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden">
              <div className="paleo-scrollbar w-full md:w-[36%] max-h-[34vh] md:max-h-none border-b md:border-b-0 md:border-r border-[#2d251d] bg-[#110f0d] overflow-y-auto overscroll-contain p-3 sm:p-4 pb-10 flex flex-col gap-2.5 shrink-0">
                {filteredFlora.map((f) => {
                  const isSelected = selectedFlora.id === f.id;
                  const isScanned = scannedSpeciesIds.has(f.id);
                  return (
                    <div
                      key={f.id}
                      onClick={() => setSelectedFlora(f)}
                      className={`p-3 rounded-xl border cursor-pointer transition-all ${
                        isSelected
                          ? 'bg-emerald-500/15 border-emerald-400 shadow-md'
                          : 'bg-[#181512] border-[#2c241b] hover:border-emerald-400/60 hover:bg-[#1f1b17]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <h4 className="text-sm font-bold text-white font-['Chakra_Petch'] truncate">
                          {f.name}
                        </h4>
                        {isScanned && (
                          <span className="text-[10px] bg-emerald-950/70 text-emerald-300 border border-emerald-500/40 px-1.5 py-0.5 rounded font-mono shrink-0">
                            SCANNED
                          </span>
                        )}
                      </div>
                      <div className="text-xs italic text-stone-400 mb-2">{f.scientificName}</div>
                      <div className="flex flex-wrap gap-1.5 text-[10px] font-mono">
                        <span className="bg-black/50 px-2 py-0.5 rounded text-emerald-300">{f.ageMa}</span>
                        <span className="bg-black/50 px-2 py-0.5 rounded text-amber-300">{f.heightMeters}m tall</span>
                        <span className="bg-black/50 px-2 py-0.5 rounded text-stone-300">{f.harvestMethod}</span>
                        {f.eraTag && (
                          <span
                            className={`px-2 py-0.5 rounded border ${
                              f.eraTag.includes('Cretaceous')
                                ? 'bg-emerald-950/75 text-emerald-200 border-emerald-500/40'
                                : 'bg-amber-950/75 text-amber-200 border-amber-500/40'
                            }`}
                          >
                            {f.eraTag}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="paleo-scrollbar flex-1 flex flex-col bg-[#0e0c0a] min-h-0 overflow-y-auto overscroll-contain">
                <div className="px-4 py-2.5 bg-[#161310] border-b border-[#2d251d] flex flex-wrap items-center justify-between gap-2 shrink-0">
                  <button
                    onClick={() => setShowHumanScale(!showHumanScale)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-mono flex items-center gap-1.5 border transition-colors cursor-pointer ${
                      showHumanScale
                        ? 'bg-emerald-500/20 border-emerald-400 text-emerald-100'
                        : 'bg-[#0e0c0a] border-[#3e3428] text-stone-300 hover:border-emerald-400/60'
                    }`}
                  >
                    <User className="w-3.5 h-3.5 text-emerald-300" />
                    1.75m Human Scale
                  </button>

                  <div className="flex items-center gap-3 text-[11px] font-mono text-stone-400">
                    <span>H: <strong className="text-emerald-300">{selectedFlora.heightMeters}m</strong></span>
                    <span>W: <strong className="text-emerald-300">{selectedFlora.widthMeters}m</strong></span>
                    <span className="hidden sm:inline-flex items-center gap-1 text-stone-500">
                      <Move className="w-3 h-3" /> Drag to Orbit
                    </span>
                  </div>
                </div>

                <FloraPreviewCanvas entry={selectedFlora} showHumanScale={showHumanScale} />

                <div className="p-4 sm:p-5 pb-10 bg-[#161310] flex-1 flex flex-col gap-3 border-t border-[#2d251d]">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center flex-wrap gap-2">
                        <h3 className="text-lg font-bold text-white font-['Chakra_Petch']">
                          {selectedFlora.name}
                        </h3>
                        <span
                          className="text-[10px] font-mono px-2 py-0.5 rounded border"
                          style={{
                            borderColor: `${selectedFlora.accentHex}70`,
                            color: '#e5e7eb',
                            backgroundColor: `${selectedFlora.accentHex}24`,
                          }}
                        >
                          {selectedFlora.lineage}
                        </span>
                        {selectedFlora.eraTag && (
                          <span
                            className={`text-[10px] font-mono px-2 py-0.5 rounded border ${
                              selectedFlora.eraTag.includes('Cretaceous')
                                ? 'bg-emerald-950/75 text-emerald-200 border-emerald-500/40'
                                : 'bg-amber-950/75 text-amber-200 border-amber-500/40'
                            }`}
                          >
                            {selectedFlora.eraTag}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-emerald-300 font-mono mt-1">
                        {selectedFlora.formation} · {selectedFlora.ageMa}
                      </p>
                    </div>
                    <span
                      className={`text-[10px] font-mono px-2.5 py-1 rounded border ${
                        scannedSpeciesIds.has(selectedFlora.id)
                          ? 'bg-emerald-950/75 text-emerald-300 border-emerald-500/45'
                          : 'bg-stone-900 text-amber-300 border-amber-500/35'
                      }`}
                    >
                      {scannedSpeciesIds.has(selectedFlora.id)
                        ? `SCANNED (+${selectedFlora.xpReward} XP)`
                        : `[5] Scan Wild Specimen (+${selectedFlora.xpReward} XP)`}
                    </span>
                  </div>

                  <p className="text-xs text-stone-300 leading-relaxed">{selectedFlora.description}</p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    <div className="bg-[#0f0d0b] border border-[#2d251d] p-3 rounded-lg text-stone-300">
                      <div className="text-[10px] font-mono uppercase tracking-wider text-emerald-400 mb-1">
                        Distribution &amp; Habitat
                      </div>
                      {selectedFlora.distribution}
                    </div>
                    <div className="bg-[#0f0d0b] border border-[#2d251d] p-3 rounded-lg text-stone-300">
                      <div className="text-[10px] font-mono uppercase tracking-wider text-amber-400 mb-1">
                        Harvest ({selectedFlora.harvestMethod})
                      </div>
                      {selectedFlora.harvestDropsLabel}
                    </div>
                  </div>

                  <div className="text-xs bg-[#0f0d0b] border border-[#2d251d] p-3 rounded-lg text-stone-400 leading-relaxed">
                    <span className="text-emerald-400 font-semibold">Paleoclimate Role: </span>
                    {selectedFlora.paleoclimateRole}
                  </div>
                </div>
              </div>
            </div>
          </>
        ) : activeTab === 'specimens' ? (
          <div className="paleo-scrollbar flex-1 overflow-y-auto p-3 sm:p-6 pb-10 bg-[#110f0d]">
            <div className="max-w-5xl mx-auto flex flex-col gap-4">
              <div className="rounded-xl border border-amber-400/35 bg-[#181410] p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-amber-300">
                    Field-Camp Specimen Display Shelf
                  </div>
                  <h3 className="text-base font-bold text-[#fdf0d5] font-['Chakra_Petch'] mt-0.5">
                    Excavated Museum Specimens ({Object.keys(unlockedMuseumSpecimens).length} / {MUSEUM_SPECIMEN_CATALOG.length} Recovered)
                  </h3>
                  <p className="text-xs text-stone-300 mt-1">
                    Chip through 3 overburden rock stages with <span className="font-mono text-amber-300">[1] Rock Hammer</span> at fossil outcrops, then scan the exposed fossil slab with <span className="font-mono text-cyan-300">[5] Bio-Scanner</span> to curate interactive 3D museum displays.
                  </p>
                </div>
                <div className="px-3 py-2 rounded-xl bg-amber-500/15 border border-amber-400/40 text-amber-200 font-mono text-xs font-bold shrink-0">
                  Drag any unlocked 3D display to inspect
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {MUSEUM_SPECIMEN_CATALOG.map((spec) => {
                  const unlockedTs = unlockedMuseumSpecimens[spec.id];
                  const isUnlocked = Boolean(unlockedTs);
                  return (
                    <div
                      key={spec.id}
                      className={`rounded-xl border overflow-hidden flex flex-col ${
                        isUnlocked
                          ? 'bg-[#171310] border-amber-400/50 shadow-lg shadow-black/50'
                          : 'bg-[#141210] border-stone-800/90'
                      }`}
                    >
                      <SpecimenMiniCanvas
                        visualKind={spec.visualKind}
                        locked={!isUnlocked}
                      />
                      <div className="p-3.5 flex flex-col gap-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <h4 className="text-sm font-bold text-[#fdf0d5] font-['Chakra_Petch']">
                                {spec.name}
                              </h4>
                              {isUnlocked ? (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-400/20 border border-amber-300/60 text-amber-200 text-[9.5px] font-mono font-bold uppercase">
                                  <Award className="w-3 h-3" />
                                  Curated
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-stone-900 border border-stone-700 text-stone-400 text-[9.5px] font-mono uppercase">
                                  <Lock className="w-2.5 h-2.5" />
                                  Unexcavated
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] italic text-stone-400 mt-0.5">{spec.subtitle}</div>
                          </div>
                          <span
                            className="text-[10px] font-mono font-bold px-2 py-0.5 rounded border shrink-0"
                            style={{
                              borderColor: `${spec.accentHex}66`,
                              color: spec.accentHex,
                              backgroundColor: `${spec.accentHex}18`,
                            }}
                          >
                            {spec.ageMaLabel}
                          </span>
                        </div>

                        <p className="text-xs text-stone-300 leading-relaxed">{spec.description}</p>

                        <div className="pt-1.5 border-t border-white/10 flex items-center justify-between text-[10.5px] font-mono text-stone-400">
                          <span>{spec.eraLabel}</span>
                          {isUnlocked ? (
                            <span className="text-emerald-300">
                              Logged {new Date(unlockedTs).toLocaleDateString()}
                            </span>
                          ) : (
                            <span className="text-amber-300/90">
                              [1] Hammer (3×) → [5] Scan Outcrop
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : activeTab === 'botanical' ? (
          <div className="paleo-scrollbar flex-1 overflow-y-auto p-3 sm:p-6 pb-10 bg-[#110f0d]">
            <div className="max-w-5xl mx-auto flex flex-col gap-4">
              {/* Paleobotany comparison header */}
              <div className="rounded-xl border border-emerald-500/35 bg-[#151a14] p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-lg border border-amber-500/30 bg-[#1a1610] p-3.5">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-amber-300 mb-1">
                    Permian – Early Cretaceous · Pre-Angiosperm
                  </div>
                  <h3 className="text-sm font-bold text-[#fdf0d5] font-['Chakra_Petch'] mb-1">
                    Gymnosperm Cones, Arils &amp; Naked Seeds
                  </h3>
                  <p className="text-xs text-stone-300 leading-relaxed">
                    Long before flowers existed, conifers (<em>Podocarpus</em>, <em>Araucaria</em>), ginkgos, cycads, and gnetophytes (<em>Ephedra</em>) produced naked seeds—sometimes wrapped in colourful fleshy cone scales ("arils") to attract Jurassic birds and small dinosaurs. Ginkgo husks and Cycad scarlet seeds require <span className="text-amber-300 font-semibold">Campfire Roasting</span> to neutralize bitterness or toxins.
                  </p>
                </div>
                <div className="rounded-lg border border-emerald-500/30 bg-[#111c14] p-3.5">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-emerald-300 mb-1">
                    Mid-Cretaceous (~102–94 Ma) → Modern
                  </div>
                  <h3 className="text-sm font-bold text-[#fdf0d5] font-['Chakra_Petch'] mb-1">
                    Early True Angiosperm Fruits (<em>Lovellea wintonensis</em>)
                  </h3>
                  <p className="text-xs text-stone-300 leading-relaxed">
                    In Mid-Cretaceous Queensland, Victoria, and NSW, true flowering plants enclosed seeds inside ripened ovary walls for the first time—producing glossy ~1cm laurel berries (<em>Lovellea wintonensis</em>) and water-lily tubers, paving the way for Late Cretaceous magnolias, Ice Age bearberries, and modern Costa Rican coconuts, papayas, guavas, and cacao.
                  </p>
                </div>
              </div>

              {/* Harvestable species cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {BOTANICAL_GUIDE_LIST.map((plant) => {
                  const swatch = `#${plant.primaryHex.toString(16).padStart(6, '0')}`;
                  const accent = `#${plant.secondaryHex.toString(16).padStart(6, '0')}`;
                  return (
                    <div
                      key={plant.id}
                      className="rounded-xl border border-[#322a22] bg-[#171411] p-3.5 flex flex-col gap-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <div
                            className="w-8 h-8 rounded-lg border border-white/15 shrink-0 flex items-center justify-center"
                            style={{ background: `linear-gradient(135deg, ${swatch}, ${accent})` }}
                          >
                            <Leaf className="w-4 h-4 text-white drop-shadow" />
                          </div>
                          <div>
                            <div className="text-sm font-bold text-[#fdf0d5] leading-tight">{plant.name}</div>
                            <div className="text-[11px] italic text-stone-400">{plant.scientificName}</div>
                          </div>
                        </div>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#231e18] border border-[#3e3428] text-amber-200 shrink-0">
                          {plant.eraLabel}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
                        <span className="px-2 py-0.5 rounded bg-emerald-950/70 border border-emerald-500/35 text-emerald-200">
                          {plant.botanicalGroup}
                        </span>
                        {plant.edibleRaw ? (
                          <span className="px-2 py-0.5 rounded bg-sky-950/70 border border-sky-500/35 text-sky-200">
                            Safe Raw · [E] Forage
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded bg-rose-950/75 border border-rose-500/40 text-rose-200 inline-flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3" />
                            <Flame className="w-3 h-3" />
                            Roast at Campfire
                          </span>
                        )}
                        {plant.herbivoreBait && (
                          <span className="px-2 py-0.5 rounded bg-amber-950/70 border border-amber-500/35 text-amber-200">
                            Herbivore Trough Bait
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-stone-300 leading-relaxed">{plant.summary}</p>
                      <p className="text-[11px] text-stone-400 border-t border-[#2a231c] pt-1.5 leading-relaxed">
                        <span className="text-emerald-300 font-semibold">Paleobotany:</span> {plant.paleoNote}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : activeTab === 'strata' ? (() => {
          const isPermianTab = strataRegionTab === 'cutler_permian';
          const isIceAgeTab = strataRegionTab === 'pleistocene_ice_age';
          const isKemKemTab = strataRegionTab === 'kem_kem';
          const isAlbertaTab = strataRegionTab === 'lost_basin';
          const isStandaloneTab = !isPermianTab && !isIceAgeTab && !isKemKemTab && !isAlbertaTab;

          const standaloneWorldEras: StrataEraSpec[] = ERA_WORLD_ORDER.flatMap((id, idx) => {
            const w = getEraWorldSpec(id);
            const outcrops = w.outcrops.length > 0 ? w.outcrops : [undefined];
            return outcrops.map((outcrop, oIdx) => ({
              id: oIdx === 0 ? w.id : `${w.id}__${outcrop?.id ?? oIdx}`,
              order: idx * 10 + oIdx,
              name: oIdx === 0 ? w.name : `${w.shortName} · ${outcrop?.name ?? 'Outcrop'}`,
              shortName: w.shortName,
              ageLabel: w.paleoGeographyBadge ?? w.ageMaLabel,
              stageLabel: outcrop?.strataLabel ?? w.eraLabel,
              tagline: oIdx === 0 ? w.paleoReconstructionNote : w.eraLabel,
              elevationRangeLabel: `${Math.round(w.expectedFloorASL)}m ASL`,
              minASL: w.expectedFloorASL,
              maxASL: w.originElevationASL,
              hexColor: outcrop?.hexColor ?? w.accentHex,
              accentColor: w.accentHex,
              specimenName: outcrop?.name ?? `${w.shortName} Formation Slab`,
              specimenDescription: outcrop?.description ?? w.summary,
              specimenXP: outcrop?.xp ?? 200,
              targetX: outcrop?.x ?? 0,
              targetZ: outcrop?.z ?? 0,
              targetASL: w.originElevationASL,
              landmarkName: w.locationLabel,
            }));
          });

          const erasList: StrataEraSpec[] = isStandaloneTab
            ? standaloneWorldEras
            : isKemKemTab
              ? KEM_KEM_ZONES
              : isIceAgeTab
                ? ICE_AGE_ZONES
                : isPermianTab
                  ? PERMIAN_STRATA_ERAS
                  : ALBERTA_STRATA_ERAS;
          const discoveredSet: Set<string> = isStandaloneTab
            ? new Set([
                normalizedActive,
                ...standaloneWorldEras
                  .filter((e) => e.id.startsWith(`${normalizedActive}__`))
                  .map((e) => e.id),
              ])
            : isKemKemTab
              ? (discoveredKemKemZones ?? new Set(['taouz_oasis_flats']))
              : isIceAgeTab
                ? (discoveredIceAgeZones ?? new Set(['mammoth_steppe']))
                : isPermianTab
                  ? (discoveredPermianEras ?? new Set(['cedar_mesa']))
                  : (discoveredAlbertaEras ?? new Set(['horseshoe_canyon']));
          const collectedSet: Set<string> = isStandaloneTab
            ? new Set()
            : isKemKemTab
              ? (collectedKemKemSpecimens ?? new Set())
              : isIceAgeTab
                ? (collectedIceAgeSpecimens ?? new Set())
                : isPermianTab
                  ? (collectedPermianSpecimens ?? new Set())
                  : (collectedAlbertaSpecimens ?? new Set());
          const totalCount = erasList.length;

          return (
          <div className="paleo-scrollbar flex-1 overflow-y-auto p-3 sm:p-6 pb-10 bg-[#110f0d]">
            <div className="max-w-4xl mx-auto flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#2d251d]">
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-2">
                    <button
                      onClick={() => setStrataRegionTab('lost_basin')}
                      className={`px-3 py-1 rounded-md text-xs font-mono border transition-colors cursor-pointer ${
                        isAlbertaTab
                          ? 'bg-[#d48b28] text-black border-[#f4a261] font-bold'
                          : 'bg-[#181512] text-stone-300 border-[#3e3428] hover:text-white'
                      }`}
                    >
                      Alberta Strata (115–64 Ma) · {discoveredAlbertaEras?.size ?? 1}/7
                    </button>
                    <button
                      onClick={() => setStrataRegionTab('cutler_permian')}
                      className={`px-3 py-1 rounded-md text-xs font-mono border transition-colors cursor-pointer ${
                        isPermianTab
                          ? 'bg-[#c95b38] text-[#fff3e6] border-[#e76f51] font-bold'
                          : 'bg-[#181512] text-stone-300 border-[#3e3428] hover:text-white'
                      }`}
                    >
                      Utah Strata (305–245 Ma) · {discoveredPermianEras?.size ?? 1}/{PERMIAN_STRATA_ERAS.length}
                    </button>
                    <button
                      onClick={() => setStrataRegionTab('pleistocene_ice_age')}
                      className={`px-3 py-1 rounded-md text-xs font-mono border transition-colors cursor-pointer ${
                        isIceAgeTab
                          ? 'bg-sky-400 text-[#061822] border-sky-300 font-bold'
                          : 'bg-[#181512] text-stone-300 border-[#3e3428] hover:text-white'
                      }`}
                    >
                      Ice Age Zones (13–11 ka) · {discoveredIceAgeZones?.size ?? 1}/4
                    </button>
                    <button
                      onClick={() => setStrataRegionTab('kem_kem')}
                      className={`px-3 py-1 rounded-md text-xs font-mono border transition-colors cursor-pointer ${
                        isKemKemTab
                          ? 'bg-orange-500 text-black border-orange-300 font-bold'
                          : 'bg-[#181512] text-stone-300 border-[#3e3428] hover:text-white'
                      }`}
                    >
                      Kem Kem Morocco (100–94 Ma) · {discoveredKemKemZones?.size ?? 1}/{KEM_KEM_ZONES.length}
                    </button>
                    <button
                      onClick={() => setStrataRegionTab('solnhofen_lagoons')}
                      className={`px-3 py-1 rounded-md text-xs font-mono border transition-colors cursor-pointer ${
                        isStandaloneTab
                          ? 'bg-emerald-400 text-[#051a12] border-emerald-300 font-bold'
                          : 'bg-[#181512] text-stone-300 border-[#3e3428] hover:text-white'
                      }`}
                    >
                      All {ERA_WORLD_ORDER.length} 1:1 Era Worlds
                    </button>
                  </div>
                  <h3 className="text-base font-bold text-[#fdf0d5] font-['Chakra_Petch'] uppercase tracking-wide">
                    {isStandaloneTab
                      ? `Unified 1:1 Real-World Paleo-DEM Atlas (${ERA_WORLD_ORDER.length} Geological Worlds)`
                      : isKemKemTab
                        ? 'Kem Kem Escarpment — Taouz Oasis, Gara Sbaa Delta & Tethys Mouth (100–94 Ma)'
                        : isIceAgeTab
                          ? "Wally's Beach / St. Mary Glacial Corridor (13–11 ka BP)"
                          : isPermianTab
                            ? 'Southeastern Utah Permian–Triassic Stratigraphy & Pangaean Bayou (305–245 Ma)'
                            : 'Alberta Badlands & Bearpaw Seaway Stratigraphy (115–64 Ma)'}
                  </h3>
                  <p className="text-xs text-stone-400 mt-0.5">
                    {isStandaloneTab
                      ? 'Every geological era is a standalone 4000×4000m true 1:1 real-world AWS Terrarium DEM map reconstructed with ancient sea levels and paleo-climate. Strike outcrops with '
                      : isKemKemTab
                        ? 'Explore a full 4000×4000m Moroccan Cenomanian delta bordered by towering crimson Hamada sandstone mesas, palm-lined oasis floodplains, braided Onchopristis river channels, and the Tethys Sea mouth. Strike outcrops with '
                        : isIceAgeTab
                          ? "Explore across Southwestern Alberta's Late Pleistocene Ice-Free Corridor from Wally's Beach braided meltwater trackways and sweeping Mammoth Steppe to frozen kettle ponds and the towering Laurentide Glacier Face. Strike glacial outcrops with "
                          : isPermianTab
                            ? 'Travel continuously on foot, Dirtbike, or 4×4 Rover across 8 zones from deep Honaker Trail crinoid gorges and Late Permian Pangaean Bayou tarns up to Moenkopi Ripple Flats. Strike outcrops with '
                            : 'Explore continuously on foot, Dirtbike, or 4×4 Rover across 7 formations from 115 Ma Clearwater tar sands & 83 Ma Milk River hoodoos up to the 66–64 Ma K–Pg bench. Strike outcrops with '}
                    <span className="text-amber-300 font-mono">[LMB / F]</span> to collect era rock samples.
                  </p>
                </div>
                <div className="flex items-center gap-3 text-xs font-mono tabular-nums">
                  <span className="bg-[#181512] border border-[#3e3428] px-3 py-1.5 rounded-lg text-emerald-400">
                    {isStandaloneTab ? 'Real-World Maps' : isKemKemTab || isIceAgeTab ? 'Zones Reached' : 'Eras Reached'}: {discoveredSet.size} / {totalCount}
                  </span>
                  <span className="bg-[#181512] border border-[#3e3428] px-3 py-1.5 rounded-lg text-amber-300">
                    Specimens: {collectedSet.size} / {totalCount}
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-3">
                {[...erasList].sort((a, b) => b.order - a.order).map((era) => {
                  const isDiscovered = discoveredSet.has(era.id);
                  const isSampled = collectedSet.has(era.id);
                  return (
                    <div
                      key={era.id}
                      className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                        isDiscovered
                          ? 'bg-[#171411] border-[#d48b28]/45'
                          : 'bg-[#12100e] border-[#29221a] opacity-80'
                      }`}
                    >
                      <div className="flex items-start gap-3.5 min-w-0">
                        <div
                          className="w-4 h-16 rounded-sm shrink-0 border border-white/25 mt-0.5"
                          style={{ backgroundColor: era.hexColor }}
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h4 className="text-sm font-bold text-white font-['Chakra_Petch']">
                              {era.name}
                            </h4>
                            <span className="text-[11px] font-mono text-[#f4a261] tabular-nums">
                              {era.ageLabel}
                            </span>
                            <span className="text-[10px] font-mono text-stone-400 tabular-nums">
                              {era.elevationRangeLabel}
                            </span>
                          </div>
                          <div className="text-[11px] font-mono text-stone-400 mt-0.5">
                            {era.stageLabel} · Landmark: {era.landmarkName}
                          </div>
                          <p className="text-xs text-stone-300 mt-1.5 leading-relaxed">
                            {era.tagline} — {era.specimenDescription}
                          </p>
                        </div>
                      </div>

                      <div className="flex sm:flex-col items-end justify-between gap-2 shrink-0 min-w-[190px] bg-[#0e0c0a] border border-white/10 rounded-lg p-3">
                        <div className="flex items-center gap-1.5 text-[11px] font-mono">
                          {isDiscovered ? (
                            <span className="flex items-center gap-1 text-emerald-400 font-bold">
                              <Check className="w-3.5 h-3.5" /> ERA DISCOVERED
                            </span>
                          ) : (
                            <span className="text-stone-500">UNDISCOVERED</span>
                          )}
                        </div>
                        <div className="text-right">
                          <div className="flex items-center justify-end gap-1.5 text-xs font-mono text-amber-200">
                            <Hammer className="w-3.5 h-3.5 text-[#f4a261]" />
                            <span>{era.specimenName}</span>
                          </div>
                          <div className="text-[10px] font-mono mt-0.5 tabular-nums">
                            {isSampled ? (
                              <span className="text-emerald-400">SAMPLED (+{era.specimenXP} XP)</span>
                            ) : (
                              <span className="text-stone-400">Strike outcrop for +{era.specimenXP} XP</span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
          );
        })() : (
          <>

        {/* Search & Filter Bar */}
        <div className="px-3 sm:px-6 py-3 bg-[#161310] border-b border-[#2d251d] flex flex-wrap items-center gap-2.5 sm:gap-3.5 shrink-0">
          <div className="relative w-full sm:flex-1 sm:min-w-[200px] min-w-0">
            <Search className="absolute left-3 top-2.5 w-4 h-4 text-stone-400" />
            <input
              type="text"
              placeholder="Search species, clade, or formation..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-[#0d0c0a] border border-[#3e3428] rounded-lg pl-9 pr-4 py-2 text-xs text-white placeholder-stone-500 focus:outline-none focus:border-[#d48b28]"
            />
          </div>

          <div className="flex items-center gap-1.5 min-w-0 max-w-full">
            <span className="text-xs text-stone-400 shrink-0">Region:</span>
            <select
              value={regionFilter}
              onChange={(e) => setRegionFilter(e.target.value)}
              className="bg-[#0d0c0a] border border-[#3e3428] rounded-lg px-2 py-1.5 text-xs text-white focus:outline-none max-w-[210px] sm:max-w-none truncate"
            >
              <option value="all">All {ERA_WORLD_ORDER.length} Formations</option>
              <option value="obsidian_caldera">Obsidian Caldera · Multi-Era Island (16 Species)</option>
              <option value="redstone_plateau">Redstone Plateau · East Tropical Island (6 Species)</option>
              <option value="cretaceous_universe">Universe Sectors · Global Cretaceous</option>
              {ERA_WORLD_ORDER.map((id) => {
                const w = getEraWorldSpec(id);
                return (
                  <option key={id} value={id}>
                    {w.name} ({w.ageMaLabel})
                  </option>
                );
              })}
            </select>
          </div>

          <div className="flex items-center gap-1.5 min-w-0 max-w-full">
            <span className="text-xs text-stone-400 shrink-0">Era:</span>
            <select
              value={eraFilter}
              onChange={(e) => setEraFilter(e.target.value)}
              className="bg-[#0d0c0a] border border-[#3e3428] rounded-lg px-2 py-1.5 text-xs text-white focus:outline-none max-w-[200px] sm:max-w-none truncate"
            >
              <option value="all">All Eras</option>
              <option value="modern">Modern / Pleistocene (Extant)</option>
              <option value="pleistocene">Pleistocene Ice Age (2.5 Ma–11 ka)</option>
              <option value="miocene">Miocene (23–5 Ma)</option>
              <option value="oligocene">Oligocene (34–23 Ma · Greater Antilles)</option>
              <option value="eocene">Late Eocene (37–34 Ma)</option>
              <option value="paleocene">Early Paleocene (64 Ma)</option>
              <option value="cretaceous">Cretaceous (145–66 Ma)</option>
              <option value="jurassic">Jurassic (201–145 Ma)</option>
              <option value="triassic">Triassic (252–201 Ma · Hawkesbury / Caldera)</option>
              <option value="permian">Early Permian (Cutler)</option>
              <option value="carboniferous">Carboniferous (359–299 Ma)</option>
              <option value="pennsylvanian">Pennsylvanian (Honaker Trail)</option>
              <option value="paleozoic">All Paleozoic</option>
              <option value="devonian">Devonian</option>
              <option value="silurian">Silurian (444–419 Ma)</option>
              <option value="ordovician">Ordovician</option>
              <option value="cambrian">Cambrian</option>
              <option value="ediacaran">Ediacaran (~555 Ma · Nilpena Seafloor)</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-xs text-stone-400">Diet:</span>
            <select
              value={dietFilter}
              onChange={(e) => setDietFilter(e.target.value)}
              className="bg-[#0d0c0a] border border-[#3e3428] rounded-lg px-2 py-1.5 text-xs text-white focus:outline-none"
            >
              <option value="all">All Diets</option>
              <option value="herbivore">Herbivores</option>
              <option value="carnivore">Carnivores</option>
              <option value="omnivore">Omnivores</option>
              <option value="piscivore">Piscivores</option>
              <option value="insectivore">Insectivores</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-xs text-stone-400">Habitat:</span>
            <select
              value={habitatFilter}
              onChange={(e) => setHabitatFilter(e.target.value)}
              className="bg-[#0d0c0a] border border-[#3e3428] rounded-lg px-2 py-1.5 text-xs text-white focus:outline-none"
            >
              <option value="all">All Habitats</option>
              <option value="terrestrial">Terrestrial</option>
              <option value="aquatic">Aquatic</option>
              <option value="aerial">Aerial</option>
            </select>
          </div>
        </div>

        {/* Main Body: Species Directory (Left) + 3D Specimen Inspector (Right) */}
        <div className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden">
          {/* Species List (Left 36% on desktop, stacked top strip on mobile) */}
          <div className="paleo-scrollbar w-full md:w-[36%] max-h-[34vh] md:max-h-none border-b md:border-b-0 md:border-r border-[#2d251d] bg-[#110f0d] overflow-y-auto overscroll-contain p-3 sm:p-4 pb-10 flex flex-col gap-2.5 shrink-0">
            {filteredSpecies.length === 0 ? (
              <div className="my-auto py-8 px-4 rounded-xl border border-white/10 bg-[#171310] text-center flex flex-col items-center gap-2.5">
                <div className="p-2.5 rounded-full bg-amber-950/80 border border-amber-400/35 text-amber-300">
                  <SearchX className="w-5 h-5" />
                </div>
                <div className="text-sm font-bold font-['Chakra_Petch'] text-[#fdf0d5]">
                  No Matching Species Found
                </div>
                <p className="text-xs text-stone-400 max-w-xs leading-relaxed">
                  {searchQuery.trim()
                    ? `No catalog entries matched "${searchQuery.trim()}" with the selected formation/era/diet filters.`
                    : 'No species matched the current combination of Region, Era, Diet, and Habitat filters.'}
                </p>
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="mt-1 px-3.5 py-2 rounded-lg bg-[#d48b28] hover:bg-[#f4a261] text-black font-bold text-xs uppercase tracking-wider font-['Chakra_Petch'] flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset All Filters</span>
                </button>
              </div>
            ) : (
              filteredSpecies.map((s) => {
                const isSelected = selectedSpecies.id === s.id;
                const isScanned = scannedSpeciesIds.has(s.id);
                const hasMuseumSpecimen = MUSEUM_SPECIMEN_CATALOG.some(
                  (m) => m.linkedSpeciesId === s.id && Boolean(unlockedMuseumSpecimens[m.id])
                );
                const badge = getFormationBadge(s);
                const eraBadge = getGeologicalEraBadge(s);

                return (
                  <div
                    key={s.id}
                    onClick={() => {
                      setSelectedSpecies(s);
                      setCurrentAnim(s.habitat === 'aquatic' ? 'swim' : 'idle');
                    }}
                    className={`p-3 rounded-xl border cursor-pointer transition-all ${
                      isSelected
                        ? 'bg-[#d48b28]/20 border-[#d48b28] shadow-md'
                        : 'bg-[#181512] border-[#2c241b] hover:border-[#d48b28]/60 hover:bg-[#1f1b17]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <div className="flex items-center flex-wrap gap-1.5 min-w-0">
                        <h4 className="text-sm font-bold text-white font-['Chakra_Petch'] truncate">
                          {s.name}
                        </h4>
                        <span className={`text-[9px] border px-1.5 py-0.5 rounded font-mono font-bold uppercase tracking-wider whitespace-nowrap ${eraBadge.className}`}>
                          {eraBadge.label}
                        </span>
                        <span className={`text-[10px] border px-1.5 py-0.5 rounded font-mono whitespace-nowrap ${badge.className}`}>
                          {badge.label}
                        </span>
                        {hasMuseumSpecimen && (
                          <span className="text-[9px] border border-amber-300/75 bg-amber-400/20 text-amber-200 px-1.5 py-0.5 rounded font-mono font-bold uppercase tracking-wider whitespace-nowrap inline-flex items-center gap-1">
                            <Award className="w-2.5 h-2.5" />
                            Museum Specimen
                          </span>
                        )}
                        {s.isNewResearch && (
                          <span className="text-[9px] border border-amber-400/60 bg-amber-950/70 text-amber-300 px-1.5 py-0.5 rounded font-mono uppercase tracking-wider whitespace-nowrap">
                            {s.researchBadgeLabel ?? 'NEW RESEARCH (2025–2026)'}
                          </span>
                        )}
                      </div>
                      {isScanned && (
                        <span className="text-[10px] bg-emerald-950/60 text-emerald-400 border border-emerald-500/30 px-1.5 py-0.5 rounded font-mono shrink-0">
                          SCANNED
                        </span>
                      )}
                    </div>

                    <div className="text-xs italic text-stone-400 mb-2">
                      {s.scientificName}
                    </div>

                    <div className="flex flex-wrap gap-1.5 text-[10px] font-mono">
                      <span className="bg-black/50 px-2 py-0.5 rounded text-stone-300">{s.clade}</span>
                      <span className="bg-black/50 px-2 py-0.5 rounded text-amber-300">{s.lengthMeters}m</span>
                      <span className="bg-black/50 px-2 py-0.5 rounded text-emerald-300">{s.diet}</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* 3D Specimen Inspector & Paleobiology Dossier (Right 64%) */}
          <div className="paleo-scrollbar flex-1 flex flex-col bg-[#0e0c0a] min-h-0 overflow-y-auto overscroll-contain">
            {/* TOP TOOLBAR BAR — CLEANLY OUTSIDE THE 3D VIEWPORT */}
            <div className="px-4 py-2.5 bg-[#161310] border-b border-[#2d251d] flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowHumanScale(!showHumanScale)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-mono flex items-center gap-1.5 border transition-colors cursor-pointer ${
                    showHumanScale
                      ? selectedSpecies.habitat === 'aquatic'
                        ? 'bg-cyan-500/20 border-cyan-400 text-cyan-100'
                        : 'bg-[#d48b28]/20 border-[#d48b28] text-[#fdf0d5]'
                      : 'bg-[#0e0c0a] border-[#3e3428] text-stone-300 hover:border-[#d48b28]/60'
                  }`}
                >
                  <User className={`w-3.5 h-3.5 ${selectedSpecies.habitat === 'aquatic' ? 'text-cyan-300' : 'text-[#f4a261]'}`} />
                  {selectedSpecies.habitat === 'aquatic' ? '1.75m Diver Scale' : '1.75m Human Scale'}
                </button>

                <button
                  onClick={playVocalization}
                  className={`px-3 py-1.5 rounded-lg text-xs font-mono flex items-center gap-1.5 bg-[#0e0c0a] border border-[#3e3428] transition-colors cursor-pointer ${
                    selectedSpecies.habitat === 'aquatic'
                      ? 'text-cyan-300 hover:border-cyan-400'
                      : 'text-amber-300 hover:border-amber-400'
                  }`}
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  {selectedSpecies.habitat === 'aquatic' ? 'Underwater Bio-Acoustic Call' : 'Bio-Acoustic Call'}
                </button>
              </div>

              <div className="flex items-center gap-3 text-[11px] font-mono text-stone-400">
                <span>L: <strong className="text-amber-300">{selectedSpecies.lengthMeters}m</strong></span>
                <span>H: <strong className="text-amber-300">{selectedSpecies.heightMeters}m</strong></span>
                <span className="hidden sm:inline-flex items-center gap-1 text-stone-500">
                  <Move className="w-3 h-3" /> Drag to Orbit
                </span>
              </div>
            </div>

            {/* UNOBSTRUCTED 360px 3D BLOCKBENCH VIEWPORT */}
            <ModelPreviewCanvas
              species={selectedSpecies}
              animation={currentAnim}
              showHumanScale={showHumanScale}
            />

            {/* BOTTOM ANIMATION BAR — CLEANLY OUTSIDE THE 3D VIEWPORT */}
            <div className="px-4 sm:px-6 py-2 bg-[#14110e] border-y border-[#2d251d] flex flex-wrap items-center justify-between gap-2 shrink-0">
              <span className="text-[11px] font-mono uppercase tracking-wider text-stone-400 shrink-0">
                Behavior Rig Pose
              </span>
              <div className="flex items-center gap-1.5 flex-wrap">
                {(selectedSpecies.rigTemplate === 'spinosaur_sail'
                  ? (['idle', 'walk', 'swim', 'threat', 'bite_lunge', 'roar'] as AnimationState[])
                  : selectedSpecies.rigTemplate === 'carcharodontosaur'
                    ? (['idle', 'walk', 'threat', 'bite_lunge', 'roar'] as AnimationState[])
                    : selectedSpecies.rigTemplate === 'sawfish_rostrum' ||
                        selectedSpecies.rigTemplate === 'killer_sperm_whale' ||
                        selectedSpecies.id === 'kronosaurus' ||
                        selectedSpecies.id === 'platypterygius'
                      ? (['idle', 'swim', 'charge', 'bite_lunge'] as AnimationState[])
                      : selectedSpecies.id === 'eromanga_ammonite' ||
                          selectedSpecies.id === 'miria_ammonite' ||
                          selectedSpecies.id === 'chimbuites_ammonite' ||
                          selectedSpecies.id === 'turonian_ammonite' ||
                          selectedSpecies.id === 'clearwater_ammonite' ||
                          selectedSpecies.id === 'eromanga_belemnite' ||
                          selectedSpecies.id === 'png_belemnite'
                        ? (['idle', 'swim'] as AnimationState[])
                      : selectedSpecies.rigTemplate === 'azhdarchid_pterosaur'
                        ? (['idle', 'walk', 'fly', 'glide', 'swoop_skim', 'perch_idle'] as AnimationState[])
                        : selectedSpecies.rigTemplate === 'diplodocid_whiptail'
                          ? (['idle', 'walk', 'threat', 'tail_whip', 'rear_stomp', 'roar'] as AnimationState[])
                          : selectedSpecies.rigTemplate === 'mamenchisaur' ||
                              selectedSpecies.rigTemplate === 'rebbachisaur_arch'
                            ? (['idle', 'walk', 'browse_high', 'threat', 'rear_stomp', 'roar'] as AnimationState[])
                            : selectedSpecies.rigTemplate === 'giant_gharial' ||
                                selectedSpecies.rigTemplate === 'pancake_caiman'
                              ? (['idle', 'walk', 'swim', 'bite_lunge', 'tail_strike'] as AnimationState[])
                              : selectedSpecies.rigTemplate === 'archaeopteryx'
                                ? (['idle', 'walk', 'fly', 'glide', 'perch_idle'] as AnimationState[])
                                : selectedSpecies.id === 'steropodon'
                                  ? (['idle', 'walk', 'swim', 'forage_insects', 'crouch_freeze'] as AnimationState[])
                                  : selectedSpecies.rigTemplate === 'gondwanan_mammal'
                                    ? (['idle', 'scurry', 'sniff_rear', 'forage_insects', 'crouch_freeze'] as AnimationState[])
                                  : selectedSpecies.rigTemplate === 'terror_croc' ||
                                      selectedSpecies.rigTemplate === 'shieldcroc'
                                    ? (['idle', 'walk', 'sun_bask', 'swim', 'bite_lunge', 'tail_strike'] as AnimationState[])
                                    : selectedSpecies.rigTemplate === 'iguanodontian'
                                      ? (['idle', 'walk', 'trot', 'graze', 'thumb_spike_slash', 'roar'] as AnimationState[])
                                      : selectedSpecies.rigTemplate === 'bone_crushing_canid'
                                        ? (['idle', 'stalk', 'walk', 'trot', 'bite_lunge', 'roar'] as AnimationState[])
                                        : selectedSpecies.rigTemplate === 'eocene_bat'
                                          ? (['idle', 'fly', 'glide', 'swoop_skim', 'perch_idle'] as AnimationState[])
                                          : selectedSpecies.rigTemplate === 'archegosaur_gharial'
                                            ? (['idle', 'walk', 'swim', 'bite_lunge'] as AnimationState[])
                                            : selectedSpecies.rigTemplate === 'horseshoe_crab' ||
                                                selectedSpecies.rigTemplate === 'gilled_amphibian'
                                              ? (['idle', 'swim'] as AnimationState[])
                                              : selectedSpecies.rigTemplate === 'proboscidean_mammoth'
                                                ? (['idle', 'walk', 'trunk_sweep', 'tusk_toss', 'roar'] as AnimationState[])
                                                : selectedSpecies.rigTemplate === 'sabertooth_felid'
                                                  ? (['idle', 'stalk', 'walk', 'bite_lunge', 'roar'] as AnimationState[])
                                                  : selectedSpecies.rigTemplate === 'bovid_horned'
                                                    ? (['idle', 'walk', 'graze', 'threat', 'horn_thrust'] as AnimationState[])
                                                    : selectedSpecies.rigTemplate === 'ursid_bear'
                                                      ? (['idle', 'walk', 'threat', 'bite_lunge', 'roar'] as AnimationState[])
                                                      : selectedSpecies.rigTemplate === 'cynodont_mammaliaform'
                                                        ? (['idle', 'scurry', 'sniff_rear', 'forage_insects', 'crouch_freeze', 'peek_tunnel'] as AnimationState[])
                                                        : selectedSpecies.rigTemplate === 'parareptile_micro'
                                                          ? (['idle', 'scurry', 'forage_insects', 'crouch_freeze'] as AnimationState[])
                                                          : selectedSpecies.rigTemplate === 'prehistoric_insect'
                                                            ? (['idle', 'fly'] as AnimationState[])
                                                            : selectedSpecies.rigTemplate === 'arthropleurid'
                                                              ? (['idle', 'walk', 'curl_defense'] as AnimationState[])
                                                              : selectedSpecies.rigTemplate === 'pachycephalosaur'
                                                                ? (['idle', 'walk', 'threat', 'dome_ram'] as AnimationState[])
                                                                : selectedSpecies.id === 'borealopelta'
                                                                  ? (['idle', 'walk', 'threat', 'shoulder_gore'] as AnimationState[])
                                                                  : selectedSpecies.rigTemplate === 'rhamphorhynchid_pterosaur'
                                                                    ? (['idle', 'fly', 'glide', 'swoop_skim', 'perch_idle'] as AnimationState[])
                                                                    : selectedSpecies.rigTemplate === 'sailback_synapsid'
                                                                      ? (['idle', 'walk', 'sun_bask', 'threat_display', 'attack'] as AnimationState[])
                                                                      : selectedSpecies.rigTemplate === 'giant_amphibian'
                                                                        ? (['idle', 'walk', 'sun_bask', 'swim', 'attack'] as AnimationState[])
                                                                        : selectedSpecies.rigTemplate === 'boomerang_amphibian' ||
                                                                            selectedSpecies.rigTemplate === 'freshwater_shark' ||
                                                                            selectedSpecies.habitat === 'aquatic'
                                                                          ? (['idle', 'swim', 'attack'] as AnimationState[])
                                                                          : (['idle', 'walk', 'threat', 'roar'] as AnimationState[])
                ).map((anim) => (
                  <button
                    key={anim}
                    onClick={() => setCurrentAnim(anim)}
                    className={`px-3 py-1 rounded-lg text-xs font-mono uppercase tracking-wider transition-colors cursor-pointer ${
                      currentAnim === anim
                        ? 'bg-[#d48b28] text-black font-bold'
                        : 'bg-[#1c1814] text-stone-300 hover:bg-[#2a231c]'
                    }`}
                  >
                    {anim.replace('_', ' ')}
                  </button>
                ))}
              </div>
            </div>

            {/* Paleobiology Dossier Panel */}
            <div className="p-4 sm:p-5 pb-10 bg-[#161310] flex-1 flex flex-col gap-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center flex-wrap gap-2">
                    <h3 className="text-lg font-bold text-white font-['Chakra_Petch']">
                      {selectedSpecies.name}{' '}
                      <span className="text-xs font-normal italic text-stone-400">
                        ({selectedSpecies.scientificName})
                      </span>
                    </h3>
                    <span className={`text-[10px] border px-1.5 py-0.5 rounded font-mono ${selectedBadge.className}`}>
                      {selectedBadge.label}
                    </span>
                    {MUSEUM_SPECIMEN_CATALOG.some(
                      (m) => m.linkedSpeciesId === selectedSpecies.id && Boolean(unlockedMuseumSpecimens[m.id])
                    ) && (
                      <span className="text-[10px] border border-amber-300/75 bg-amber-400/20 text-amber-200 px-2 py-0.5 rounded font-mono font-bold uppercase tracking-wider inline-flex items-center gap-1">
                        <Award className="w-3 h-3" />
                        Museum Specimen Curated
                      </span>
                    )}
                    {selectedSpecies.socialStructure && (
                      <span className="text-[10px] border border-sky-400/50 bg-sky-950/60 text-sky-200 px-1.5 py-0.5 rounded font-mono uppercase tracking-wider">
                        Social: {selectedSpecies.socialStructure}
                      </span>
                    )}
                    {selectedSpecies.isNewResearch && (
                      <span className="text-[10px] border border-amber-400/60 bg-amber-950/70 text-amber-300 px-1.5 py-0.5 rounded font-mono uppercase tracking-wider">
                        {selectedSpecies.researchBadgeLabel ?? 'NEW RESEARCH (2025–2026)'}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#f4a261] font-mono mt-0.5">
                    {selectedSpecies.timePeriod} · {selectedSpecies.formation}
                  </p>
                </div>

                <button
                  onClick={() => onSpawnNearby(selectedSpecies)}
                  className="px-4 py-2 bg-[#d48b28] hover:bg-[#f4a261] text-black font-bold text-xs uppercase tracking-wider rounded-lg shadow-lg font-['Chakra_Petch'] flex items-center gap-2 cursor-pointer transition-all active:scale-95 shrink-0"
                >
                  <Sparkles className="w-4 h-4" />
                  Spawn Near Explorer
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono">
                <div className="bg-[#0f0d0b] border border-[#2d251d] rounded-lg px-2.5 py-1.5 min-w-0">
                  <div className="text-[9.5px] uppercase tracking-wider text-stone-500">Clade</div>
                  <div className="text-stone-200 font-semibold truncate">
                    {selectedSpecies.cladeDisplayLabel ??
                      selectedUniverseEntry?.cladeDisplayLabel ??
                      (selectedSpecies.clade === 'Alligatoridae'
                        ? 'Alligatoridae (True Alligators)'
                        : selectedSpecies.clade === 'Tritheledontidae'
                          ? 'Mammaliamorphia · Tritheledontidae'
                          : selectedSpecies.clade === 'Anura'
                            ? 'Amphibian Frog (Anura)'
                            : selectedSpecies.clade === 'Urodela'
                              ? 'Amphibian Salamander (Urodela)'
                              : selectedSpecies.clade === 'Morganucodonta'
                                ? 'Early Mammaliaform (Morganucodonta)'
                                : selectedSpecies.clade === 'Eusuchia'
                                  ? 'Crocodyliform (Eusuchia)'
                                  : selectedSpecies.clade === 'Notosuchia'
                                    ? 'Notosuchian Crocodyliform (Notosuchia)'
                                : selectedSpecies.clade === 'Anthozoa'
                                  ? 'Scleractinian Coral & Rudist Reef (Anthozoa)'
                                  : selectedSpecies.clade === 'Crinoidea'
                                    ? 'Stalked Sea Lily (Crinoidea)'
                                    : selectedSpecies.clade === 'Echinoidea'
                                      ? 'Irregular Echinoid / Sea Biscuit (Echinoidea)'
                                      : selectedSpecies.clade === 'Actinopterygii'
                                        ? 'Bony Fish (Actinopterygii)'
                                        : selectedSpecies.clade === 'Avialae' ||
                                            selectedSpecies.clade === 'Ornithurae' ||
                                            selectedSpecies.clade === 'Enantiornithes' ||
                                            selectedSpecies.clade === 'Ichthyornithiformes' ||
                                            selectedSpecies.clade === 'Hesperornithiformes' ||
                                            selectedSpecies.clade === 'Charadriiformes'
                                          ? `Avian Dinosaur / Bird (${selectedSpecies.clade})`
                                          : selectedSpecies.clade === 'Pterosauria' ||
                                              selectedSpecies.clade === 'Anhangueria' ||
                                              selectedSpecies.clade === 'Azhdarchidae' ||
                                              selectedSpecies.clade === 'Rhamphorhynchidae' ||
                                              selectedSpecies.clade === 'Rhamphorhynchinae'
                                            ? `Pterosaur (${selectedSpecies.clade})`
                                            : selectedSpecies.clade === 'Ichthyosauria'
                                              ? 'Ichthyosaur (Ichthyosauria)'
                                              : selectedSpecies.clade === 'Albanerpetontidae' ||
                                                  selectedSpecies.clade === 'Branchiosauridae' ||
                                                  selectedSpecies.clade === 'Temnospondyli' ||
                                                  selectedSpecies.clade === 'Diplocaulidae' ||
                                                  selectedSpecies.clade === 'Archegosauridae'
                                                ? `Amphibian (${selectedSpecies.clade})`
                                                : selectedSpecies.clade)}
                  </div>
                </div>
                <div className="bg-[#0f0d0b] border border-[#2d251d] rounded-lg px-2.5 py-1.5 min-w-0">
                  <div className="text-[9.5px] uppercase tracking-wider text-stone-500">Age</div>
                  <div className="text-amber-300 font-semibold truncate">
                    {selectedUniverseEntry?.ageRangeLabel ?? selectedDossierRegionSpec?.ageMaLabel ?? selectedSpecies.era.toUpperCase()}
                  </div>
                </div>
                <div className="bg-[#0f0d0b] border border-[#2d251d] rounded-lg px-2.5 py-1.5 min-w-0">
                  <div className="text-[9.5px] uppercase tracking-wider text-stone-500">Country / Locality</div>
                  <div className="text-emerald-300 font-semibold truncate">
                    {selectedUniverseEntry?.country ?? selectedDossierRegionSpec?.shortName ?? 'Field Basin'}
                  </div>
                </div>
                <div className="bg-[#0f0d0b] border border-[#2d251d] rounded-lg px-2.5 py-1.5 min-w-0">
                  <div className="text-[9.5px] uppercase tracking-wider text-stone-500">Coordinates</div>
                  <div className="text-cyan-300 font-semibold truncate">
                    {selectedLocalityOrigin
                      ? GeoProjection.formatCoordinates(selectedLocalityOrigin.lat, selectedLocalityOrigin.lon)
                      : selectedSpecies.discoveredFossilLocation}
                  </div>
                </div>
              </div>

              <p className="text-xs text-stone-300 leading-relaxed">
                {selectedSpecies.description}
              </p>

              <div className="text-xs bg-[#0f0d0b] border border-[#2d251d] p-3 rounded-lg text-stone-400 leading-relaxed font-['Inter']">
                <span className="text-[#f4a261] font-semibold">Paleobiology Notes: </span>
                {selectedSpecies.paleoNotes}
              </div>

              {(selectedSpecies.id === 'adelobasileus' ||
                selectedSpecies.id === 'parectypodus' ||
                selectedSpecies.id === 'multituberculate' ||
                selectedSpecies.id === 'albanerpetontid' ||
                selectedSpecies.id === 'bishops_whitmorei' ||
                selectedSpecies.id === 'onchopristis' ||
                selectedSpecies.id === 'acrophyseter' ||
                selectedSpecies.id === 'aegyptonycteris' ||
                selectedSpecies.id === 'aelurodon') && (
                <div className="text-xs bg-[#111412] border border-emerald-500/30 p-3 rounded-lg text-stone-300 leading-relaxed font-['Inter']">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-emerald-400 font-semibold font-['Chakra_Petch'] uppercase tracking-wide text-[11px]">
                      {selectedSpecies.id === 'onchopristis'
                        ? 'Viviparous Sawfish · Zero Egg Nests'
                        : selectedSpecies.id === 'acrophyseter'
                          ? 'Live-Bearing Marine Cetacean · Zero Egg Nests'
                          : selectedSpecies.id === 'aegyptonycteris'
                            ? 'Live-Bearing Eocene Bat · Mangrove Roost Ecology'
                            : selectedSpecies.id === 'aelurodon'
                              ? 'Live-Bearing Pack Canid · Sandstone Den Ecology'
                              : selectedSpecies.id === 'bishops_whitmorei'
                                ? 'Polar Riverbank Burrow & Live-Birth Ecology'
                                : selectedSpecies.id === 'multituberculate'
                                  ? 'Longest-Lived Cretaceous Mammal Lineage · Burrow Ecology'
                                  : selectedSpecies.id === 'albanerpetontid'
                                    ? 'Ballistic-Tongue Cretaceous Lissamphibian · Leaf-Litter Ecology'
                                    : selectedSpecies.id === 'parectypodus'
                                      ? 'Paleocene Fern-Spike & Root Burrow Ecology'
                                      : 'Burrow & Nocturnal Ecology'}
                    </span>
                    <span
                      className={`text-[10px] font-mono px-2 py-0.5 rounded border ${
                        burrowEcologyLogged ||
                        selectedSpecies.id === 'onchopristis' ||
                        selectedSpecies.id === 'acrophyseter' ||
                        selectedSpecies.id === 'aegyptonycteris' ||
                        selectedSpecies.id === 'aelurodon' ||
                        selectedSpecies.id === 'multituberculate' ||
                        selectedSpecies.id === 'albanerpetontid'
                          ? 'bg-emerald-950/70 text-emerald-300 border-emerald-500/40'
                          : 'bg-stone-900 text-stone-400 border-stone-700'
                      }`}
                    >
                      {selectedSpecies.id === 'onchopristis' ||
                      selectedSpecies.id === 'acrophyseter' ||
                      selectedSpecies.id === 'aegyptonycteris' ||
                      selectedSpecies.id === 'aelurodon' ||
                      selectedSpecies.id === 'multituberculate'
                        ? 'LIVE BIRTH · NO EGG NESTS'
                        : selectedSpecies.id === 'albanerpetontid'
                          ? 'MOIST LEAF-LITTER AMPHIBIAN'
                          : burrowEcologyLogged
                            ? 'LOGGED VIA BIO-SCANNER'
                            : 'UNSCANNED TUNNEL BEHAVIOR'}
                    </span>
                  </div>
                  <p className="text-stone-400">
                    {selectedSpecies.id === 'onchopristis'
                      ? 'Cartilaginous sclerorhynchid sawfish inhabiting deep braided Kem Kem river channels (~100–94 Ma). Gives live birth in river channels and never builds shore egg nests; darts rapidly away when Spinosaurus wades in to hunt.'
                      : selectedSpecies.id === 'acrophyseter'
                        ? 'Miocene macroraptorial sperm whale (~10–7 Ma) patrolling deep coastal upwelling bays off Pisco. Gives live birth at sea and never constructs shoreline egg nests.'
                        : selectedSpecies.id === 'aegyptonycteris'
                          ? 'Giant Late Eocene (~37 Ma) Egyptian chiropteran roosting along mangrove estuaries and warm Tethys lagoon overhangs. Launches into fast twilight swoops to catch coastal insects and fruit. Live-bearing placental mammal — never builds egg nests.'
                          : selectedSpecies.id === 'aelurodon'
                            ? 'Middle–Late Miocene (~12 Ma) borophagine bone-crushing canid patrolling Rio Grande rift savannas in coordinated howling packs, retreating to shaded sandstone boulder dens when injured. Live-bearing placental mammal — never builds egg nests.'
                            : selectedSpecies.id === 'bishops_whitmorei'
                              ? 'Early Cretaceous (~126 Ma) Gondwanan ausktribosphenid mammal inhabiting cool misty Victorian polar forests. Scuttles swiftly between Araucaria logs and tree-fern gullies hunting insects, bolting into riverbank burrows when startled. Live-bearing mammal — never builds egg nests.'
                              : selectedSpecies.id === 'multituberculate'
                                ? 'Mesodma belongs to Multituberculata—the most diverse and abundant mammal group of the Cretaceous and the longest-lived mammal lineage in Earth history. Armed with blade-like slicing premolars and chisel incisors, it forages seeds, ferns, and beetles around dusk and shelters in root-framed burrows.'
                                : selectedSpecies.id === 'albanerpetontid'
                                  ? 'Albanerpeton represents an extinct clade of armored, scale-skinned lissamphibians alongside Cretaceous frogs and salamanders. Thriving in damp moss and fern litter near freshwater floodplains, it fires a ballistic tongue to ambush passing insects.'
                                  : selectedSpecies.id === 'parectypodus'
                                    ? 'Post-impact Danian (~64–60 Ma) multituberculate pioneer thriving strictly above the 66 Ma K–Pg clay rim (819.5 m+ ASL). Active around dawn, dusk, and fern-spike wetlands, Parectypodus shelters inside root-framed Paleocene burrows and peeks cautiously before emerging to forage seeds and insects alongside Champsosaurus.'
                                    : 'Crepuscular & nocturnal insectivore active from dusk through dawn (18:00–07:30), cautiously approaching lit campfires at night to snap firelight insects. During bright midday heat (08:30–17:00) and heavy monsoon storms, individuals retreat into root-framed riverbank tunnels and cliff-base crevices—occasionally peeking snout and whiskers out to scan before emerging or bolting back underground when threats approach within 9 m.'}
                  </p>
                </div>
              )}

              {(observedBehaviorNotes[selectedSpecies.id]?.length ?? 0) > 0 && (
                <div className="text-xs bg-[#101513] border border-teal-500/35 p-3 rounded-lg text-stone-300 leading-relaxed font-['Inter']">
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="text-teal-300 font-semibold font-['Chakra_Petch'] uppercase tracking-wide text-[11px]">
                      Documentary Field Notes · Observed Wild Behaviors
                    </span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded border bg-teal-950/70 text-teal-200 border-teal-500/40">
                      {observedBehaviorNotes[selectedSpecies.id].length} LOGGED
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {observedBehaviorNotes[selectedSpecies.id].map((b) => {
                      const desc =
                        b === 'brooding_nest'
                          ? 'Brooding Nest — Guarded clutch / parental care observed at nesting colony.'
                          : b === 'lookout_scan'
                            ? 'Sentinel Lookout — Elevated alert posture scanning horizon for predators.'
                            : b === 'cautious_crossing'
                              ? 'Cautious River Crossing — Stopped at shoreline to inspect water before wading.'
                              : b === 'phalanx_defense'
                                ? 'Herd Phalanx Defense — Formed protective perimeter shielding juveniles.'
                                : 'Courtship Display — Rhythmic crest/plume display recorded in the wild.';
                      return (
                        <div
                          key={b}
                          className="text-[11px] bg-black/35 border border-teal-500/25 rounded px-2.5 py-1 text-stone-300"
                        >
                          {desc}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
          </>
        )}

        {/* Footer */}
        <div className="px-5 sm:px-6 py-3 border-t border-[#3e3428] bg-[#161310] flex flex-wrap items-center justify-between gap-2 text-xs text-stone-400 shrink-0">
          <span>Explore and scan living dinosaurs in the valley to unlock research XP.</span>
          <span className="font-mono text-[#f4a261]">[G] Close Guide</span>
        </div>
      </div>
    </div>
  );
};
