import React, { useEffect, useState } from 'react';
import {
  CapturedSpecimen,
  EraCategoryId,
  ExpeditionRegionId,
  SanctuaryAnimal,
} from '../types/paleo';
import {
  ERA_CATEGORY_META,
  ERA_WORLD_ORDER,
  getEraWorldSpec,
  getWorldsByEraCategory,
} from '../engine/EraWorldRegistry';
import {
  EROMANGA_TIME_SLICES,
  EromangaSliceId,
  UNIFIED_CRETACEOUS_SECTORS,
} from '../engine/EromangaBiome';
import {
  ZEALANDIA_TIME_SLICES,
  ZealandiaTimeSliceId,
} from '../engine/ZealandiaBiome';
import { PrehistoricGateSystem } from '../engine/PrehistoricGateSystem';
import { SPECIES_CATALOG } from '../data/speciesCatalog';
import { KPG_END_CRETACEOUS_REGIONS } from '../engine/AssetCache';
import {
  Sparkles,
  Globe,
  X,
  ArrowRight,
  TreePalm,
  ShieldCheck,
  Trash2,
  Compass,
  Flame,
  Clock,
} from 'lucide-react';

interface PrehistoricGateModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeRegion: ExpeditionRegionId;
  onWarpToWorld: (regionId: ExpeditionRegionId, targetX?: number, targetZ?: number) => void;
  onOpenPaleoGlobe: () => void;
  onReleaseToCostaRica: (specimenId: string, customNickname?: string) => void;
  eromangaSlice?: EromangaSliceId;
  onChangeEromangaSlice?: (slice: EromangaSliceId) => void;
  zealandiaSlice?: ZealandiaTimeSliceId;
  onChangeZealandiaSlice?: (slice: ZealandiaTimeSliceId) => void;
  kpgAshCoalEnabled?: boolean;
  onToggleKpgAshCoal?: () => void;
}

const AUSTRALIAN_DEEP_TIME_ERAS: {
  regionId: ExpeditionRegionId;
  age: string;
  title: string;
  tag: string;
  accent: string;
}[] = [
  {
    regionId: 'ediacaran_nilpena',
    age: '555 Ma',
    title: 'Ediacaran Seafloor · Nilpena',
    tag: 'Quilted Soft-Bodies · No Plants/Bones',
    accent: '#2dd4bf',
  },
  {
    regionId: 'triassic_hawkesbury',
    age: '240 Ma',
    title: 'Triassic Hawkesbury · Sydney',
    tag: 'Dicroidium Seed-Ferns & Temnospondyls',
    accent: '#f59e0b',
  },
  {
    regionId: 'jurassic_walloon_talbragar',
    age: '162–151 Ma',
    title: 'Late Jurassic · Walloon & Talbragar',
    tag: 'Rhoetosaurus & Volcanic Fish Lake',
    accent: '#a3e635',
  },
  {
    regionId: 'eromanga_winton',
    age: '130–90 Ma',
    title: 'Cretaceous Australia + PNG',
    tag: 'Diamantinasaurus · Eromanga Sea',
    accent: '#38bdf8',
  },
  {
    regionId: 'eocene_tingamarra',
    age: '54.6 Ma',
    title: 'Early Eocene · Tingamarra QLD',
    tag: 'Rainforest Marsupials · 0 Non-Avian Dinos',
    accent: '#34d399',
  },
  {
    regionId: 'pleistocene_australia',
    age: '0.05 Ma (50 ka)',
    title: 'Pleistocene Megafauna · Callabonna',
    tag: 'Diprotodon · Thylacoleo · Megalania',
    accent: '#fb923c',
  },
];

export const PrehistoricGateModal: React.FC<PrehistoricGateModalProps> = ({
  isOpen,
  onClose,
  activeRegion,
  onWarpToWorld,
  onOpenPaleoGlobe,
  onReleaseToCostaRica,
  eromangaSlice = 'albian_high_sea',
  onChangeEromangaSlice,
  zealandiaSlice = 'nz_late_cretaceous',
  onChangeZealandiaSlice,
  kpgAshCoalEnabled = false,
  onToggleKpgAshCoal,
}) => {
  const [activeTab, setActiveTab] = useState<'transfer' | 'portal'>('portal');
  const [eraTab, setEraTab] = useState<EraCategoryId>(() => getEraWorldSpec(activeRegion).eraCategory);
  const [captured, setCaptured] = useState<CapturedSpecimen[]>(() =>
    PrehistoricGateSystem.getCapturedSpecimens()
  );
  const [residents, setResidents] = useState<SanctuaryAnimal[]>(() =>
    PrehistoricGateSystem.getSanctuaryAnimals()
  );
  const [nicknames, setNicknames] = useState<Record<string, string>>({});

  useEffect(() => {
    const refresh = () => {
      setCaptured(PrehistoricGateSystem.getCapturedSpecimens());
      setResidents(PrehistoricGateSystem.getSanctuaryAnimals());
    };
    refresh();
    return PrehistoricGateSystem.subscribe(refresh);
  }, []);

  useEffect(() => {
    setEraTab(getEraWorldSpec(activeRegion).eraCategory);
  }, [activeRegion]);

  if (!isOpen) return null;

  const activeSpec = getEraWorldSpec(activeRegion);
  const eraWorlds = getWorldsByEraCategory(eraTab);
  const isCostaRica = activeRegion === 'costa_rica_sanctuary';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/85 font-['Inter']">
      <div className="relative w-full max-w-5xl h-[94vh] sm:h-[86vh] bg-[#0f1318] border border-cyan-400/45 rounded-2xl flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 px-3 sm:px-6 py-3 sm:py-4 border-b border-cyan-500/25 bg-[#121922]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 bg-cyan-500/15 border border-cyan-400/50 rounded-xl text-cyan-300 shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-cyan-300 truncate">
                Deep-Time Era Switcher &amp; Transfer Gate · Current: {activeSpec.name}
              </div>
              <h2 className="text-base sm:text-xl font-bold tracking-wide text-white font-['Chakra_Petch'] truncate">
                DEEP-TIME CHRONO GATE &amp; SANCTUARY HUB
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => {
                onClose();
                onOpenPaleoGlobe();
              }}
              className="px-2.5 sm:px-3 py-1.5 rounded-xl bg-sky-950/80 hover:bg-sky-900/80 border border-sky-400/50 text-sky-200 text-[11px] sm:text-xs font-mono font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Globe className="w-4 h-4 text-sky-300" />
              <span className="hidden sm:inline">Open Paleo Earth 3D Globe</span>
              <span className="sm:hidden">Paleo Globe</span>
            </button>
            <button
              onClick={onClose}
              className="p-2 text-stone-400 hover:text-white rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
              aria-label="Close Prehistoric Gate"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="px-3 sm:px-6 py-2.5 bg-[#0c1015] border-b border-white/10 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 overflow-x-auto paleo-scrollbar max-w-full">
            <button
              onClick={() => setActiveTab('portal')}
              className={`px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-mono font-bold uppercase tracking-wider transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                activeTab === 'portal'
                  ? 'bg-amber-400 text-black'
                  : 'bg-white/5 text-stone-300 hover:bg-white/10'
              }`}
            >
              <Compass className="w-3.5 h-3.5" />
              <span>Deep-Time Era Switcher ({ERA_WORLD_ORDER.length})</span>
            </button>
            <button
              onClick={() => setActiveTab('transfer')}
              className={`px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-mono font-bold uppercase tracking-wider transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                activeTab === 'transfer'
                  ? 'bg-cyan-400 text-black'
                  : 'bg-white/5 text-stone-300 hover:bg-white/10'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Gate Transfer ({captured.length}) &amp; Costa Rica ({residents.length})</span>
            </button>
          </div>

          {!isCostaRica && (
            <button
              onClick={() => {
                onClose();
                onWarpToWorld('costa_rica_sanctuary');
              }}
              className="px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/60 text-emerald-200 text-xs font-mono font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <TreePalm className="w-3.5 h-3.5 text-emerald-300" />
              <span>Step to Costa Rica Sanctuary (0 Ma)</span>
            </button>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto paleo-scrollbar overscroll-contain p-3 sm:p-6 pb-10">
          {activeTab === 'transfer' ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Left: Captured Specimens Ready to Release */}
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold font-['Chakra_Petch'] uppercase tracking-wider text-cyan-200">
                    Sedated Gate Cargo ({captured.length})
                  </h3>
                  <span className="text-[11px] font-mono text-stone-400">
                    Sedate with [6] Tranq Rifle, then [E] Capture
                  </span>
                </div>

                {captured.length === 0 ? (
                  <div className="bg-[#141a22] border border-white/10 rounded-xl p-6 text-center text-xs text-stone-400 leading-relaxed">
                    No tranquilized specimens in Gate Transfer storage yet. Equip the <strong className="text-cyan-300">[6] Tranq Rifle</strong> in any prehistoric expedition map, fill a creature&apos;s Torpor meter to 100%, and press <strong className="text-cyan-300">[E] Capture</strong> to transport it safely here.
                  </div>
                ) : (
                  <div className="flex flex-col gap-3">
                    {captured.map((cap) => {
                      const sp = SPECIES_CATALOG.find((s) => s.id === cap.speciesId);
                      const nick = nicknames[cap.id] ?? '';
                      return (
                        <div
                          key={cap.id}
                          className="bg-[#141b24] border border-cyan-500/35 rounded-xl p-4 flex flex-col gap-3"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-white font-['Chakra_Petch'] text-base">
                                  {cap.speciesName}
                                </span>
                                {cap.isJuvenile && (
                                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-amber-200">
                                    JUVENILE
                                  </span>
                                )}
                              </div>
                              <div className="text-xs italic text-stone-400">{cap.scientificName}</div>
                              <div className="text-[11px] font-mono text-cyan-300 mt-1">
                                Origin: {cap.originRegionName}
                                {sp ? ` · ${sp.habitat} · ${sp.diet}` : ''}
                              </div>
                            </div>
                            <button
                              onClick={() => PrehistoricGateSystem.removeCapturedSpecimen(cap.id)}
                              title="Remove from manifest"
                              className="p-1.5 text-stone-500 hover:text-rose-400 rounded-lg hover:bg-white/5 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>

                          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                            <input
                              type="text"
                              value={nick}
                              maxLength={28}
                              onChange={(e) =>
                                setNicknames((prev) => ({ ...prev, [cap.id]: e.target.value }))
                              }
                              placeholder="Optional custom nickname (e.g. Rexy)"
                              className="flex-1 bg-[#0b1016] border border-white/15 focus:border-emerald-400/70 rounded-lg px-3 py-1.5 text-xs text-white placeholder:text-stone-500 outline-none"
                            />
                            <button
                              onClick={() => {
                                onReleaseToCostaRica(cap.id, nick.trim() || undefined);
                                onClose();
                              }}
                              className="px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-black font-['Chakra_Petch'] font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0"
                            >
                              <span>
                                {isCostaRica
                                  ? 'Release to Costa Rica Paddock'
                                  : 'Transfer & Release in Costa Rica'}
                              </span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Right: Costa Rica 77 km² Sanctuary Island Roster */}
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold font-['Chakra_Petch'] uppercase tracking-wider text-emerald-300">
                    Costa Rica 77 km² Sanctuary Residents ({residents.length})
                  </h3>
                  <span className="text-[11px] font-mono text-stone-400">
                    0 Initial Wild Dinos · Persistent Island Population
                  </span>
                </div>

                {residents.length === 0 ? (
                  <div className="bg-[#111915] border border-emerald-500/25 rounded-xl p-6 text-center text-xs text-stone-400 leading-relaxed">
                    Costa Rica Sanctuary Island currently holds <strong className="text-emerald-300">0 prehistoric residents</strong>. Build Perimeter Fences ([B]) and Observation Decks overlooking the caldera valley, then release your captured specimens here!
                  </div>
                ) : (
                  <div className="flex flex-col gap-2.5">
                    {residents.map((res) => {
                      const sp = SPECIES_CATALOG.find((s) => s.id === res.speciesId);
                      const originSpec = getEraWorldSpec(res.originRegionId);
                      return (
                        <div
                          key={res.id}
                          className="bg-[#111b16] border border-emerald-500/35 rounded-xl px-4 py-3 flex items-center justify-between gap-3"
                        >
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-white font-['Chakra_Petch'] text-sm">
                                {res.customNickname
                                  ? `${res.customNickname} (${sp?.name ?? res.speciesId})`
                                  : sp?.name ?? res.speciesId}
                              </span>
                              {res.isJuvenile && (
                                <span className="text-[9.5px] font-mono px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-200">
                                  JUV
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] font-mono text-emerald-300/90 mt-0.5">
                              Origin: {originSpec.shortName} ({originSpec.ageMaLabel}) · Coords ({Math.round(res.x)}m, {Math.round(res.z)}m)
                            </div>
                          </div>
                          <button
                            onClick={() => PrehistoricGateSystem.removeSanctuaryAnimal(res.id)}
                            title="Return specimen to deep-time archive"
                            className="p-1.5 text-stone-500 hover:text-rose-400 rounded-lg hover:bg-white/5 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {/* Australian Deep-Time Timeline (555 Ma -> 50 ka) */}
              <div className="bg-[#0e151d] border border-amber-400/40 rounded-xl p-3.5 flex flex-col gap-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.16em] text-amber-300 font-bold">
                    <Clock className="w-3.5 h-3.5" />
                    <span>Australian Deep-Time Timeline (555 Ma → 50 ka)</span>
                  </div>
                  <span className="text-[10px] font-mono text-stone-400">
                    One-click Chrono Gate warp across 6 playable Australian epochs
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {AUSTRALIAN_DEEP_TIME_ERAS.map((era) => {
                    const isHere = activeRegion === era.regionId;
                    return (
                      <button
                        key={era.regionId}
                        disabled={isHere}
                        onClick={() => {
                          onClose();
                          onWarpToWorld(era.regionId);
                        }}
                        className={`p-2.5 rounded-lg border text-left transition-all ${
                          isHere
                            ? 'bg-cyan-950/55 border-cyan-400/75 cursor-default'
                            : 'bg-[#131a23] border-white/12 hover:border-amber-400/65 hover:bg-[#19222d] cursor-pointer'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="text-[10px] font-mono font-bold uppercase"
                            style={{ color: era.accent }}
                          >
                            {era.age}
                          </span>
                          <span className="text-[9.5px] font-mono text-stone-400">
                            {isHere ? 'ACTIVE' : 'WARP →'}
                          </span>
                        </div>
                        <div className="text-xs font-bold font-['Chakra_Petch'] text-white mt-0.5 leading-snug">
                          {era.title}
                        </div>
                        <div className="text-[10px] font-mono text-stone-400 mt-0.5 truncate">
                          {era.tag}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 66.0 Ma K-Pg Impact Boundary Event Banner */}
              <div className="bg-[#1b110d] border border-orange-500/45 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-[10.5px] font-mono uppercase tracking-[0.16em] text-orange-300 font-bold">
                    <Flame className="w-3.5 h-3.5 text-orange-400" />
                    <span>66.0 Ma K–Pg Impact Boundary Event</span>
                  </div>
                  <div className="text-xs text-stone-300 mt-0.5 leading-relaxed">
                    Toggle smoky amber skies, distant atmospheric flash, falling golden ejecta spherules &amp; scannable grey-rust Iridium Clay Horizon in the unified Cretaceous World.
                  </div>
                </div>
                {KPG_END_CRETACEOUS_REGIONS.has(activeRegion) && onToggleKpgAshCoal ? (
                  <button
                    onClick={() => onToggleKpgAshCoal()}
                    className={`px-3.5 py-2 rounded-lg text-xs font-bold font-['Chakra_Petch'] uppercase tracking-wider border transition-colors cursor-pointer shrink-0 ${
                      kpgAshCoalEnabled
                        ? 'bg-orange-500 text-black border-orange-300'
                        : 'bg-orange-950/70 hover:bg-orange-900/70 text-orange-200 border-orange-400/60'
                    }`}
                  >
                    {kpgAshCoalEnabled ? '66.0 Ma Event: ACTIVE (Disable)' : 'Activate 66.0 Ma K–Pg Event'}
                  </button>
                ) : (
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {(
                      [
                        ['Winton QLD', 980, -1420],
                        ['Hell Creek MT', 2820, -2950],
                        ['Patagonia AR', -3550, 3250],
                      ] as [string, number, number][]
                    ).map(([label, wx, wz]) => (
                      <button
                        key={label}
                        onClick={() => {
                          if (!kpgAshCoalEnabled && onToggleKpgAshCoal) onToggleKpgAshCoal();
                          onClose();
                          onWarpToWorld('eromanga_winton', wx, wz);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-orange-950/75 hover:bg-orange-500 hover:text-black border border-orange-400/50 text-orange-200 text-[10.5px] font-mono font-bold transition-colors cursor-pointer"
                      >
                        {label} (66 Ma)
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Spotlight Costa Rica Sanctuary */}
              <div className="bg-[#101c16] border border-emerald-400/50 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-[10px] font-mono uppercase tracking-widest text-emerald-300">
                    Modern 0 Ma Sanctuary Hub · 9.8030° N, -88.6120° W · 77 km² Volcanic Coast
                  </div>
                  <div className="text-base font-bold font-['Chakra_Petch'] text-white mt-0.5">
                    Costa Rica Sanctuary Island (Cocos Volcanic Ridge · 0 Wild Predators)
                  </div>
                  <div className="text-xs text-stone-300 mt-1">
                    Construct custom paddocks with [B] Perimeter Fences &amp; Observation Decks, drive from the Research Dock &amp; Garage, and release Gate-captured fauna.
                  </div>
                </div>
                <button
                  disabled={isCostaRica}
                  onClick={() => {
                    onClose();
                    onWarpToWorld('costa_rica_sanctuary');
                  }}
                  className={`px-4 py-2.5 rounded-xl text-xs font-bold font-['Chakra_Petch'] uppercase tracking-wider transition-colors ${
                    isCostaRica
                      ? 'bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 cursor-default'
                      : 'bg-emerald-400 hover:bg-emerald-300 text-black cursor-pointer'
                  }`}
                >
                  {isCostaRica ? 'Currently Here' : 'Step Through Gate →'}
                </button>
              </div>

              {/* Era Category Tabs */}
              <div className="flex flex-wrap items-center gap-1.5">
                {ERA_CATEGORY_META.map((cat) => {
                  const selected = eraTab === cat.id;
                  return (
                    <button
                      key={cat.id}
                      onClick={() => setEraTab(cat.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-mono uppercase tracking-wider border transition-colors cursor-pointer ${
                        selected
                          ? 'font-bold text-black'
                          : 'bg-[#151920] border-white/10 text-stone-300 hover:border-white/30'
                      }`}
                      style={selected ? { backgroundColor: cat.accentHex, borderColor: cat.accentHex } : undefined}
                    >
                      {cat.label} ({getWorldsByEraCategory(cat.id).length})
                    </button>
                  );
                })}
              </div>

              {/* Unified Cretaceous World — Continental Sector Fast-Travel Bridges */}
              {eraTab === 'CRETACEOUS' && (
                <div className="bg-[#0d141d] border border-cyan-400/35 rounded-xl p-3.5 flex flex-col gap-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-cyan-300 font-bold">
                      Cretaceous World · Expandable Continental Atlas
                    </div>
                    <span className="text-[10px] font-mono text-stone-400">
                      Click any continent node to land directly at that sector
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-[10.5px] font-mono">
                    <div className="bg-[#111924] border border-sky-400/25 rounded-lg p-2.5 flex flex-col gap-1.5">
                      <div className="text-[9.5px] uppercase tracking-wider text-sky-300 font-bold">
                        Heartland · Australia + PNG &amp; Offshore Islands
                      </div>
                      <div className="flex flex-wrap items-center gap-1">
                        <button
                          onClick={() => {
                            onClose();
                            onWarpToWorld('eromanga_winton', 980, -1420);
                          }}
                          className="px-2 py-0.5 rounded border bg-cyan-400/15 border-cyan-400/50 text-cyan-100 hover:bg-cyan-400/30 cursor-pointer transition-colors"
                        >
                          Winton QLD (Default)
                        </button>
                        <button
                          onClick={() => {
                            onClose();
                            onWarpToWorld('eromanga_winton', 1420, 1460);
                          }}
                          className="px-2 py-0.5 rounded border bg-black/40 border-white/15 text-stone-200 hover:border-cyan-400/60 cursor-pointer transition-colors"
                        >
                          Lightning Ridge NSW
                        </button>
                        <button
                          onClick={() => {
                            onClose();
                            onWarpToWorld('eromanga_winton', 980, 2120);
                          }}
                          className="px-2 py-0.5 rounded border bg-black/40 border-white/15 text-stone-200 hover:border-cyan-400/60 cursor-pointer transition-colors"
                        >
                          Wonthaggi VIC
                        </button>
                        <button
                          onClick={() => {
                            onClose();
                            onWarpToWorld('eromanga_winton', 3965, 1565);
                          }}
                          className="px-2 py-0.5 rounded border bg-orange-400/15 border-orange-400/45 text-orange-100 hover:bg-orange-400/30 cursor-pointer transition-colors"
                        >
                          Redstone Plateau Island
                        </button>
                        <button
                          onClick={() => {
                            onClose();
                            onWarpToWorld('eromanga_winton', 4965, 4425);
                          }}
                          className="px-2 py-0.5 rounded border bg-purple-400/15 border-purple-400/45 text-purple-100 hover:bg-purple-400/30 cursor-pointer transition-colors"
                        >
                          Obsidian Caldera Island
                        </button>
                      </div>
                      <div className="text-[9.5px] text-sky-300/85">
                        100% Authentic Australian &amp; PNG Fauna + Offshore Islands
                      </div>
                    </div>

                    <div className="bg-[#111924] border border-orange-400/25 rounded-lg p-2.5 flex flex-col gap-1.5">
                      <div className="text-[9.5px] uppercase tracking-wider text-orange-300 font-bold">
                        S. America · Antarctica · Asia · Europe &amp; N. Africa
                      </div>
                      <div className="flex flex-wrap items-center gap-1">
                        {UNIFIED_CRETACEOUS_SECTORS.filter(
                          (s) =>
                            s.continent === 'patagonia' ||
                            s.continent === 'antarctica' ||
                            s.continent === 'mongolia_gobi' ||
                            s.continent === 'east_asia_jehol' ||
                            s.continent === 'uk_chalk' ||
                            s.continent === 'north_africa_tethys'
                        ).map((sec) => (
                          <button
                            key={sec.id}
                            onClick={() => {
                              onClose();
                              onWarpToWorld('eromanga_winton', sec.anchorX, sec.anchorZ);
                            }}
                            className="px-2 py-0.5 rounded border bg-black/40 border-white/15 text-stone-200 hover:border-orange-400/65 cursor-pointer transition-colors"
                          >
                            {sec.shortName}
                          </button>
                        ))}
                      </div>
                      <div className="text-[9.5px] text-orange-300/85">
                        Brazil &amp; Patagonia · Polar Antarctica · Mongolia &amp; Uzbekistan · China · UK/Spain/Hațeg &amp; Bahariya Egypt
                      </div>
                    </div>

                    <div className="bg-[#111924] border border-emerald-400/25 rounded-lg p-2.5 flex flex-col gap-1.5">
                      <div className="text-[9.5px] uppercase tracking-wider text-emerald-300 font-bold">
                        North America · Laramidia, NWT &amp; Canadian Shield
                      </div>
                      <div className="flex flex-wrap items-center gap-1">
                        {UNIFIED_CRETACEOUS_SECTORS.filter(
                          (s) => s.continent === 'north_america_laramidia' || s.continent === 'canadian_shield_manitoba'
                        ).map((sec) => (
                          <button
                            key={sec.id}
                            onClick={() => {
                              onClose();
                              onWarpToWorld('eromanga_winton', sec.anchorX, sec.anchorZ);
                            }}
                            className="px-2 py-0.5 rounded border bg-black/40 border-white/15 text-stone-200 hover:border-emerald-400/65 cursor-pointer transition-colors"
                          >
                            {sec.shortName}
                          </button>
                        ))}
                      </div>
                      <div className="text-[9.5px] text-emerald-300/85">
                        Hell Creek · Two Medicine · Cedar Mtn &amp; Wahweap UT (Adelolophus) · Antlers OK · Coahuila MX
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* World Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {eraWorlds.map((spec) => {
                  const isCurrent = spec.id === activeRegion;
                  return (
                    <div
                      key={spec.id}
                      className={`p-4 rounded-xl border flex flex-col justify-between gap-3 ${
                        isCurrent
                          ? 'bg-[#1a222b] border-cyan-400/70'
                          : 'bg-[#141920] border-white/12'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
                          <span style={{ color: spec.accentHex }} className="font-bold uppercase">
                            {spec.paleoGeographyBadge ?? spec.ageMaLabel}
                          </span>
                          <span className="text-stone-400">
                            {spec.isModernSanctuary
                              ? 'Sanctuary Hub'
                              : `${spec.nativeSpeciesIds.length} Species`}
                          </span>
                        </div>
                        <h4 className="text-sm font-bold font-['Chakra_Petch'] text-white mt-1">
                          {spec.name}
                        </h4>
                        <p className="text-[11px] text-stone-400 mt-1 line-clamp-2 leading-relaxed">
                          {spec.summary}
                        </p>
                        {spec.id === 'eromanga_winton' && onChangeEromangaSlice && (
                          <div className="mt-2.5 flex flex-col gap-1 border-t border-white/10 pt-2">
                            <span className="text-[9.5px] font-mono uppercase tracking-wider text-cyan-300">
                              Sea-Level Time Slice (Mainland Inland Sea)
                            </span>
                            <div className="grid grid-cols-2 gap-1">
                              {(['albian_high_sea', 'winton_regression'] as EromangaSliceId[]).map((sid) => {
                                const sl = EROMANGA_TIME_SLICES[sid];
                                const active = eromangaSlice === sid;
                                return (
                                  <button
                                    key={sid}
                                    onClick={() => onChangeEromangaSlice(sid)}
                                    className={`px-2 py-1 rounded text-[9.5px] font-mono text-left border transition-colors cursor-pointer ${
                                      active
                                        ? 'bg-cyan-400/20 border-cyan-300 text-cyan-100 font-bold'
                                        : 'bg-black/35 border-white/10 text-stone-400 hover:text-white'
                                    }`}
                                  >
                                    {sl.shortLabel}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}
                        {spec.id === 'zealandia' && onChangeZealandiaSlice && (
                          <div className="mt-2.5 flex flex-col gap-1 border-t border-white/10 pt-2">
                            <span className="text-[9.5px] font-mono uppercase tracking-wider text-teal-300">
                              Zealandia & New Caledonia Tectonic Slice
                            </span>
                            <div className="flex flex-col gap-1">
                              {(['nz_late_cretaceous', 'nc_submerged_75ma', 'nc_reemergence_30ma'] as ZealandiaTimeSliceId[]).map((sid) => {
                                const sl = ZEALANDIA_TIME_SLICES[sid];
                                const active = zealandiaSlice === sid;
                                return (
                                  <button
                                    key={sid}
                                    onClick={() => onChangeZealandiaSlice(sid)}
                                    className={`px-2 py-1 rounded text-[9.5px] font-mono text-left border transition-colors cursor-pointer ${
                                      active
                                        ? 'bg-teal-400/20 border-teal-300 text-teal-100 font-bold'
                                        : 'bg-black/35 border-white/10 text-stone-400 hover:text-white'
                                    }`}
                                  >
                                    {sl.shortLabel}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                      <button
                        disabled={isCurrent}
                        onClick={() => {
                          onClose();
                          onWarpToWorld(spec.id);
                        }}
                        className={`w-full py-2 rounded-lg text-xs font-bold font-['Chakra_Petch'] uppercase tracking-wider transition-colors ${
                          isCurrent
                            ? 'bg-cyan-950/60 border border-cyan-500/40 text-cyan-300 cursor-default'
                            : 'bg-cyan-400 hover:bg-cyan-300 text-black cursor-pointer'
                        }`}
                      >
                        {isCurrent ? 'Current Expedition Site' : 'Step Through Gate'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
