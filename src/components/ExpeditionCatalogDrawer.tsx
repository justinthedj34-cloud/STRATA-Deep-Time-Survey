import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Compass,
  Layers,
  RefreshCw,
  Search,
  SearchX,
  X,
} from 'lucide-react';
import { EraCategoryId, ExpeditionRegionId } from '../types/paleo';
import {
  ERA_CATEGORY_META,
  ERA_WORLD_ORDER,
  EraWorldSpec,
  getEraWorldSpec,
  normalizeExpeditionRegionId,
} from '../engine/EraWorldRegistry';
import { isRealDemRegion } from '../engine/PermianCutlerBiome';
import { getSiteRecord, getUniqueSiteTaxa } from '../data/siteSchema';

interface ExpeditionCatalogDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  activeRegion: ExpeditionRegionId;
  onSelectRegion: (region: ExpeditionRegionId) => void;
  onGenerateNewSector?: () => void;
  activeSectorCode?: string | null;
  actionLabel?: string;
}

export const ExpeditionCatalogDrawer: React.FC<ExpeditionCatalogDrawerProps> = ({
  isOpen,
  onClose,
  activeRegion,
  onSelectRegion,
  onGenerateNewSector,
  activeSectorCode = null,
  actionLabel = 'Load Site',
}) => {
  const normalizedRegion = normalizeExpeditionRegionId(activeRegion);
  const [selectedEra, setSelectedEra] = useState<'ALL' | EraCategoryId>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [isOpen, onClose]);

  const allWorlds = useMemo<EraWorldSpec[]>(
    () => ERA_WORLD_ORDER.map((id) => getEraWorldSpec(id)),
    []
  );

  const eraCounts = useMemo(() => {
    const counts: Record<EraCategoryId, number> = {
      CENOZOIC: 0,
      CRETACEOUS: 0,
      JURASSIC: 0,
      TRIASSIC: 0,
      PERMIAN: 0,
      EDIACARAN: 0,
    };
    for (const w of allWorlds) {
      counts[w.eraCategory] = (counts[w.eraCategory] ?? 0) + 1;
    }
    return counts;
  }, [allWorlds]);

  const filteredWorlds = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allWorlds.filter((spec) => {
      if (selectedEra !== 'ALL' && spec.eraCategory !== selectedEra) return false;
      if (!q) return true;
      return (
        spec.name.toLowerCase().includes(q) ||
        spec.shortName.toLowerCase().includes(q) ||
        spec.eraLabel.toLowerCase().includes(q) ||
        spec.ageMaLabel.toLowerCase().includes(q) ||
        spec.strataLabel.toLowerCase().includes(q) ||
        spec.locationLabel.toLowerCase().includes(q) ||
        spec.summary.toLowerCase().includes(q)
      );
    });
  }, [allWorlds, selectedEra, searchQuery]);

  if (!isOpen) return null;

  const isCurrentRealDem = isRealDemRegion(normalizedRegion);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-start pointer-events-auto font-['Inter']"
      role="dialog"
      aria-modal="true"
      aria-label="Expedition Site Catalog"
    >
      {/* Subtle scrim on the right so 3D terrain remains visible yet dismisses cleanly on click */}
      <button
        type="button"
        onClick={onClose}
        aria-label="Close site catalog backdrop"
        className="fixed inset-0 bg-black/45 cursor-pointer"
      />

      {/* Collapsible Left Drawer (375px mobile full-width -> 460px desktop) */}
      <aside className="relative z-10 w-full sm:w-[440px] md:w-[468px] max-w-full h-full max-h-[100dvh] bg-[#0c0a09]/96 backdrop-blur-lg border-r border-white/15 shadow-2xl flex flex-col overflow-hidden">
        {/* Drawer Header */}
        <div className="shrink-0 px-4 sm:px-5 pt-4 pb-3 border-b border-white/12 bg-[#120f0d] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-lg bg-[#1d1712] border border-[#f4a261]/40 text-[#f4a261] shrink-0">
              <Compass className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold font-['Chakra_Petch'] tracking-wide text-white truncate">
                Expedition Site Catalog
              </h2>
              <p className="text-xs font-mono text-stone-300 tabular-nums truncate">
                {allWorlds.length} Unified Cretaceous & Deep-Time Sites
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close site catalog"
            className="min-h-[40px] min-w-[40px] px-3 py-2 rounded-lg bg-white/8 hover:bg-white/15 border border-white/15 text-stone-100 text-xs font-mono font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-[#f4a261]"
          >
            <X className="w-4 h-4" />
            <span>Close</span>
          </button>
        </div>

        {/* Search & Era Filter Controls */}
        <div className="shrink-0 px-4 sm:px-5 py-3 border-b border-white/10 bg-[#100d0b] flex flex-col gap-2.5">
          <div className="relative w-full">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search site, formation, or era (e.g. Winton, Nilpena)..."
              aria-label="Search expedition sites"
              className="w-full min-h-[42px] bg-[#080706] border border-white/20 focus:border-[#f4a261] rounded-lg pl-9 pr-9 py-2 text-xs sm:text-sm text-white placeholder:text-stone-400 outline-none transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  searchInputRef.current?.focus();
                }}
                aria-label="Clear site search"
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded text-stone-300 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Era Category Filter Tabs */}
          <div
            className="flex items-center gap-1.5 overflow-x-auto pb-1 paleo-scrollbar"
            role="tablist"
            aria-label="Filter sites by geological era"
          >
            <button
              type="button"
              role="tab"
              aria-selected={selectedEra === 'ALL'}
              onClick={() => setSelectedEra('ALL')}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-mono whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                selectedEra === 'ALL'
                  ? 'bg-[#f4a261] border-[#f4a261] text-black font-bold'
                  : 'bg-[#171310] border-white/12 text-stone-200 hover:border-white/30'
              }`}
            >
              All ({allWorlds.length})
            </button>
            {ERA_CATEGORY_META.map((cat) => {
              const active = selectedEra === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedEra(cat.id)}
                  className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-mono whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                    active
                      ? 'font-bold text-black'
                      : 'bg-[#171310] border-white/12 text-stone-200 hover:border-white/30'
                  }`}
                  style={
                    active
                      ? { backgroundColor: cat.accentHex, borderColor: cat.accentHex }
                      : undefined
                  }
                >
                  {cat.label} ({eraCounts[cat.id]})
                </button>
              );
            })}
          </div>

          {/* Active Real-DEM Sector Shifter */}
          {isCurrentRealDem && onGenerateNewSector && (
            <button
              type="button"
              onClick={() => {
                onGenerateNewSector();
                onClose();
              }}
              className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-emerald-950/85 hover:bg-emerald-900 border border-emerald-400/55 text-emerald-200 text-xs font-mono font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
              <span className="truncate">
                Shift Real-DEM Window ±2 km{activeSectorCode ? ` (${activeSectorCode})` : ''}
              </span>
            </button>
          )}
        </div>

        {/* Scrollable Site Cards List — generous bottom padding prevents bottom-row card clipping */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain paleo-scrollbar px-4 sm:px-5 pt-3.5 pb-12 flex flex-col gap-3">
          {filteredWorlds.length === 0 ? (
            <div className="my-auto py-10 px-5 rounded-xl bg-[#14110f] border border-white/12 text-center flex flex-col items-center gap-3">
              <div className="p-3 rounded-xl bg-white/5 border border-white/10 text-[#f4a261]">
                <SearchX className="w-6 h-6" />
              </div>
              <div className="flex flex-col gap-1">
                <h3 className="text-sm font-bold text-white font-['Chakra_Petch']">
                  No matching expedition sites
                </h3>
                <p className="text-xs text-stone-300 leading-relaxed max-w-xs mx-auto">
                  {searchQuery.trim()
                    ? `No sites matched "${searchQuery.trim()}"${selectedEra !== 'ALL' ? ` in ${selectedEra}` : ''}.`
                    : 'No sites available for the selected era filter.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedEra('ALL');
                }}
                className="min-h-[40px] px-4 py-2 rounded-lg bg-[#f4a261] hover:bg-[#f6b47e] text-black text-xs font-bold font-['Chakra_Petch'] uppercase tracking-wider cursor-pointer transition-colors"
              >
                Reset Search &amp; Filters
              </button>
            </div>
          ) : (
            filteredWorlds.map((spec) => {
              const selected = normalizedRegion === spec.id;
              const siteRecord = getSiteRecord(spec.id);
              const tier = siteRecord?.completenessTier ?? 'bronze';
              const curatedCount = siteRecord ? getUniqueSiteTaxa(siteRecord).length : spec.nativeSpeciesIds.length;
              const horizonCount = siteRecord?.stratigraphicHorizons.length ?? 1;
              const tierLabel = spec.isModernSanctuary
                ? 'SANCTUARY · 0 WILD'
                : tier === 'gold'
                  ? 'GOLD · 20+'
                  : tier === 'silver'
                    ? 'SILVER · 12+'
                    : 'BRONZE · 5+';
              const tierClass = spec.isModernSanctuary
                ? 'bg-emerald-950/80 border-emerald-400/50 text-emerald-200'
                : tier === 'gold'
                  ? 'bg-amber-950/85 border-amber-400/55 text-amber-200'
                  : tier === 'silver'
                    ? 'bg-slate-800/85 border-slate-300/45 text-slate-100'
                    : 'bg-orange-950/75 border-orange-400/45 text-orange-200';
              return (
                <button
                  key={spec.id}
                  type="button"
                  onClick={() => {
                    onSelectRegion(spec.id);
                    onClose();
                  }}
                  className={`w-full shrink-0 p-3.5 rounded-xl border text-left transition-colors cursor-pointer flex flex-col gap-2 focus-visible:outline-2 focus-visible:outline-[#f4a261] ${
                    selected
                      ? 'bg-[#1c1611] border-[#f4a261] shadow-lg'
                      : 'bg-[#14110e] border-white/14 hover:border-white/35 hover:bg-[#1a1612]'
                  }`}
                  style={
                    selected
                      ? {
                          borderColor: spec.accentHex,
                          boxShadow: `0 0 0 1px ${spec.accentHex}55`,
                        }
                      : undefined
                  }
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-mono font-semibold tracking-wide flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                        <span style={{ color: spec.accentHex }}>
                          {spec.paleoGeographyBadge ?? spec.ageMaLabel}
                        </span>
                        <span className="text-stone-400" aria-hidden="true">·</span>
                        <span className="text-emerald-300">
                          {spec.id === 'eromanga_winton' ? 'Expandable Continental Atlas' : 'DEM Relief'}
                        </span>
                      </div>
                      <h3 className="text-sm font-bold font-['Chakra_Petch'] text-white leading-snug mt-0.5 break-words">
                        {spec.name}
                      </h3>
                    </div>

                    <span
                      className={`text-[11px] font-mono font-bold px-2.5 py-1 rounded-md shrink-0 ${
                        selected
                          ? 'text-black'
                          : 'bg-white/8 text-stone-200'
                      }`}
                      style={selected ? { backgroundColor: spec.accentHex } : undefined}
                    >
                      {selected ? 'Active' : actionLabel}
                    </span>
                  </div>

                  <p className="text-xs text-stone-300 leading-relaxed line-clamp-2">
                    {spec.summary}
                  </p>

                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-mono text-stone-300 pt-1 border-t border-white/8 tabular-nums">
                    <span className={`px-1.5 py-0.5 rounded border text-[9.5px] font-bold tracking-wider ${tierClass}`}>
                      {tierLabel}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Layers className="w-3 h-3 shrink-0" style={{ color: spec.accentHex }} />
                      {spec.isModernSanctuary
                        ? '0 Wild Spawns'
                        : `${curatedCount} Taxa · ${horizonCount} ${horizonCount === 1 ? 'Unit' : 'Horizons'}`}
                    </span>
                    <span className="text-stone-500" aria-hidden="true">·</span>
                    <span className="truncate">{spec.eraLabel}</span>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>
    </div>
  );
};
