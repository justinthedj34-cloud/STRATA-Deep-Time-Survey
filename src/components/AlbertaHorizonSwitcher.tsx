import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Flame, Layers, MapPin, Waves } from 'lucide-react';
import {
  ALBERTA_HORIZONS,
  ALBERTA_HORIZONS_BY_ID,
  AlbertaHorizonId,
} from '../engine/AlbertaCanyonBiome';

interface AlbertaHorizonSwitcherProps {
  activeHorizon: AlbertaHorizonId;
  kpgAshCoalEnabled: boolean;
  onSelectHorizon: (horizonId: AlbertaHorizonId) => void;
  onToggleKpgAshCoal: () => void;
  variant?: 'header' | 'compact';
}

export const AlbertaHorizonSwitcher: React.FC<AlbertaHorizonSwitcherProps> = ({
  activeHorizon,
  kpgAshCoalEnabled,
  onSelectHorizon,
  onToggleKpgAshCoal,
  variant = 'header',
}) => {
  const [isExpanded, setIsExpanded] = useState(variant === 'header');
  const current = ALBERTA_HORIZONS_BY_ID[activeHorizon] ?? ALBERTA_HORIZONS_BY_ID.horseshoe_canyon;

  if (variant === 'compact') {
    return (
      <div className="bg-[#0b0908]/94 backdrop-blur-md border border-white/15 rounded-lg px-2.5 py-2 shadow-lg pointer-events-auto max-w-[340px] w-full flex flex-col gap-1.5 font-['Inter']">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setIsExpanded((v) => !v)}
            aria-expanded={isExpanded}
            className="flex items-center gap-1.5 min-w-0 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-[#f4a261] rounded"
          >
            <Layers className="w-3.5 h-3.5 shrink-0" style={{ color: current.accentHex }} />
            <div className="min-w-0">
              <div className="text-[11px] font-mono font-bold text-white truncate">
                {current.order}/6 · {current.shortLabel}
              </div>
              <div className="text-[10px] font-mono truncate" style={{ color: current.accentHex }}>
                {current.ageRangeMa}
                {current.waterLevelOffset > 0 ? ` · +${current.waterLevelOffset}m Sea` : ''}
              </div>
            </div>
            {isExpanded ? (
              <ChevronUp className="w-3.5 h-3.5 text-stone-300 shrink-0 ml-1" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 text-stone-300 shrink-0 ml-1" />
            )}
          </button>

          {activeHorizon === 'scollard_kpg' && (
            <button
              type="button"
              onClick={onToggleKpgAshCoal}
              aria-pressed={kpgAshCoalEnabled}
              className={`px-2 py-1 rounded text-[10px] font-mono font-bold uppercase tracking-wider flex items-center gap-1 shrink-0 border cursor-pointer transition-colors ${
                kpgAshCoalEnabled
                  ? 'bg-orange-950/90 border-orange-400/60 text-orange-200'
                  : 'bg-[#171310] border-white/15 text-stone-300 hover:border-white/30'
              }`}
            >
              <Flame className="w-3 h-3 shrink-0" />
              <span>K–Pg Ash {kpgAshCoalEnabled ? 'ON' : 'OFF'}</span>
            </button>
          )}
        </div>

        {isExpanded && (
          <div className="pt-1.5 border-t border-white/10 flex flex-col gap-1.5">
            <div className="grid grid-cols-2 gap-1">
              {ALBERTA_HORIZONS.map((h) => {
                const selected = h.id === activeHorizon;
                return (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => onSelectHorizon(h.id)}
                    className={`px-2 py-1.5 rounded text-left border transition-colors cursor-pointer min-w-0 ${
                      selected
                        ? 'text-black font-bold'
                        : 'bg-[#16120f] border-white/12 text-stone-200 hover:border-white/30'
                    }`}
                    style={
                      selected
                        ? { backgroundColor: h.accentHex, borderColor: h.accentHex }
                        : undefined
                    }
                  >
                    <div className="text-[10px] font-mono truncate">
                      {h.order}. {h.shortLabel}
                    </div>
                    <div
                      className={`text-[9px] font-mono truncate ${
                        selected ? 'text-black/80' : 'text-stone-400'
                      }`}
                    >
                      {h.ageRangeMa}
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="text-[10px] font-mono text-stone-300 leading-snug">
              {current.localityLabel}
              {current.exclusionNote ? ` · ${current.exclusionNote}` : ''}
            </div>
          </div>
        )}
      </div>
    );
  }

  // Header variant for TitleScreen stratigraphic breadcrumb
  return (
    <nav
      aria-label="Alberta 6-horizon stratigraphic switcher"
      className="bg-[#0b0908]/94 backdrop-blur-md border border-white/15 rounded-xl px-3.5 py-2.5 shadow-xl min-w-0 flex flex-col gap-2"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-mono min-w-0">
          <span className="text-stone-300 uppercase tracking-wider font-semibold">
            Alberta Horizon:
          </span>
          <span className="font-bold text-white">{current.unitName}</span>
          <span className="text-stone-400" aria-hidden="true">/</span>
          <span className="font-bold" style={{ color: current.accentHex }}>
            {current.ageRangeMa}
          </span>
          {current.waterLevelOffset > 0 && (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-cyan-950/90 border border-cyan-400/50 text-cyan-200 text-[10px] font-bold">
              <Waves className="w-3 h-3 shrink-0" />
              <span>+{current.waterLevelOffset}m Transgression</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {activeHorizon === 'scollard_kpg' && (
            <button
              type="button"
              onClick={onToggleKpgAshCoal}
              aria-pressed={kpgAshCoalEnabled}
              className={`min-h-[30px] px-2.5 py-1 rounded-md text-[11px] font-mono font-bold uppercase tracking-wider flex items-center gap-1.5 border cursor-pointer transition-colors ${
                kpgAshCoalEnabled
                  ? 'bg-orange-950/95 border-orange-400/70 text-orange-200'
                  : 'bg-[#171310] border-white/18 text-stone-200 hover:border-white/35'
              }`}
            >
              <Flame className="w-3.5 h-3.5 shrink-0" />
              <span>K–Pg Ash / Coal: {kpgAshCoalEnabled ? 'ON' : 'OFF'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsExpanded((v) => !v)}
            aria-expanded={isExpanded}
            className="min-h-[30px] px-2 py-1 rounded-md bg-white/8 hover:bg-white/15 border border-white/15 text-[11px] font-mono text-stone-200 flex items-center gap-1 cursor-pointer"
          >
            <span>{isExpanded ? 'Hide' : '6 Horizons'}</span>
            {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </button>
        </div>
      </div>

      {isExpanded && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-1.5">
            {ALBERTA_HORIZONS.map((h) => {
              const selected = h.id === activeHorizon;
              return (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => onSelectHorizon(h.id)}
                  aria-current={selected ? 'step' : undefined}
                  className={`px-2 py-1.5 rounded-lg border text-left transition-colors cursor-pointer min-w-0 focus-visible:outline-2 focus-visible:outline-[#f4a261] ${
                    selected
                      ? 'text-black font-bold shadow'
                      : 'bg-[#16120f] border-white/12 text-stone-200 hover:border-white/35 hover:bg-[#1e1814]'
                  }`}
                  style={
                    selected
                      ? { backgroundColor: h.accentHex, borderColor: h.accentHex }
                      : undefined
                  }
                >
                  <div className="text-[10.5px] font-mono truncate leading-tight">
                    {h.order}. {h.shortLabel}
                  </div>
                  <div
                    className={`text-[9.5px] font-mono truncate leading-tight mt-0.5 ${
                      selected ? 'text-black/80' : 'text-stone-400'
                    }`}
                  >
                    {h.ageRangeMa}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] font-mono text-stone-300">
            <span className="inline-flex items-center gap-1 min-w-0">
              <MapPin className="w-3 h-3 shrink-0" style={{ color: current.accentHex }} />
              <span className="truncate">{current.localityLabel}</span>
            </span>
            <span className="text-stone-300">
              {current.speciesRoster.length} Curated Taxa
              {current.exclusionNote ? ` · ${current.exclusionNote}` : ''}
            </span>
          </div>
        </>
      )}
    </nav>
  );
};
