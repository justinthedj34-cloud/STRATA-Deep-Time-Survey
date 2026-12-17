import React, { useMemo, useState } from 'react';
import { StrataEraSpec } from '../types/paleo';
import { Check, ChevronDown, ChevronUp, Compass, Hammer, Layers } from 'lucide-react';

interface EraDiscoveryHUDProps {
  eras: StrataEraSpec[];
  title: string;
  allFoundMessage: string;
  currentEraId: string;
  discoveredEraIds: Set<string>;
  collectedSpecimenIds: Set<string>;
  bearingHint: string | null;
  bannerEra: StrataEraSpec | null;
  hammerToast: {
    specimenName: string;
    eraName: string;
    xp: number;
    alreadyCollected: boolean;
  } | null;
  isZenMode: boolean;
}

export const EraDiscoveryHUD: React.FC<EraDiscoveryHUDProps> = ({
  eras,
  title,
  allFoundMessage,
  currentEraId,
  discoveredEraIds,
  collectedSpecimenIds,
  bearingHint,
  bannerEra,
  hammerToast,
  isZenMode,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const orderedTopDown = useMemo(
    () => [...eras].sort((a, b) => b.order - a.order),
    [eras]
  );
  const activeSpec = eras.find((e) => e.id === currentEraId) ?? eras[0];

  return (
    <>
      {/* ==========================================
          LIVE ERA DISCOVERY BANNER (TOP-CENTER)
      ========================================== */}
      {bannerEra && (
        <div className="fixed top-6 left-1/2 -translate-x-1/2 z-40 pointer-events-none max-w-md w-[90vw]">
          <div className="bg-[#120f0d]/95 border border-[#d48b28]/60 rounded-xl px-5 py-3.5 shadow-2xl text-center">
            <div className="flex items-center justify-center gap-2 text-[10px] font-mono uppercase tracking-[0.2em] text-[#f4a261]">
              <span
                className="inline-block w-2.5 h-2.5 rounded-xs border border-white/25"
                style={{ backgroundColor: bannerEra.hexColor }}
              />
              <span>Era Discovered · {bannerEra.stageLabel}</span>
            </div>
            <div className="font-['Cinzel'] font-bold text-base text-[#fdf0d5] mt-1">
              {bannerEra.discoveryBannerLabel ? (
                <span>{bannerEra.discoveryBannerLabel}</span>
              ) : (
                <>
                  {bannerEra.name} · <span className="tabular-nums text-[#f4a261]">{bannerEra.ageLabel}</span>
                </>
              )}
            </div>
            <div className="text-xs text-stone-300 mt-0.5">
              {bannerEra.tagline}
            </div>
            <div className="text-[11px] font-mono text-stone-400 mt-1.5">
              Strike outcrops <span className="text-amber-300">[LMB / F]</span> for {bannerEra.specimenName}
            </div>
          </div>
        </div>
      )}

      {/* ==========================================
          ROCK HAMMER ERA SPECIMEN TOAST
      ========================================== */}
      {hammerToast && (
        <div className="fixed top-28 left-1/2 -translate-x-1/2 z-40 pointer-events-none max-w-sm w-[88vw]">
          <div className="bg-[#12100e]/95 border border-[#d48b28] rounded-xl px-4 py-2.5 shadow-2xl flex items-center gap-3">
            <Hammer className="w-4 h-4 text-[#f4a261] shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-white font-['Chakra_Petch'] truncate">
                {hammerToast.specimenName}
              </div>
              <div className="text-[11px] font-mono text-emerald-400 tabular-nums">
                {hammerToast.eraName} · +{hammerToast.xp} Research XP
                {hammerToast.alreadyCollected ? ' (Duplicate Sample)' : ' (Logged)'}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==========================================
          5-LAYER STRATIGRAPHY TRACKER
      ========================================== */}
      {!isZenMode && (
        <div className="w-full max-w-[260px] sm:w-[228px] bg-[#0b0908]/94 backdrop-blur-md border border-[#d48b28]/40 rounded-lg shadow-lg shadow-black/70 pointer-events-auto overflow-hidden">
          <button
            onClick={() => setIsExpanded((v) => !v)}
            className="w-full px-3 py-2 flex items-center justify-between gap-2 hover:bg-white/5 transition-colors cursor-pointer text-left"
          >
            <div className="flex items-center gap-2 min-w-0">
              <Layers className="w-3.5 h-3.5 text-[#f4a261] shrink-0" />
              <div className="min-w-0">
                <div className="text-[11px] font-mono font-bold text-[#fdf0d5] tabular-nums">
                  {title}
                </div>
                {!isExpanded && activeSpec && (
                  <div className="text-[10px] font-mono text-stone-300 truncate tabular-nums">
                    {activeSpec.shortName} · {activeSpec.ageLabel}
                  </div>
                )}
              </div>
            </div>
            {isExpanded ? (
              <ChevronUp className="w-3.5 h-3.5 text-stone-400 shrink-0" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 text-stone-400 shrink-0" />
            )}
          </button>

          {isExpanded && (
            <div className="px-2.5 pb-2 pt-1 border-t border-white/10 flex flex-col gap-0.5">
              {orderedTopDown.map((era) => {
                const isReached = discoveredEraIds.has(era.id);
                const isCurrent = currentEraId === era.id;
                const hasSample = collectedSpecimenIds.has(era.id);

                return (
                  <div
                    key={era.id}
                    className={`flex items-center justify-between gap-2 px-2 py-0.5 rounded-md border text-[10.5px] font-mono transition-colors ${
                      isCurrent
                        ? 'bg-[#2a1f18] border-[#f4a261]/70 text-white'
                        : isReached
                        ? 'bg-[#171310] border-white/10 text-stone-200'
                        : 'bg-black/35 border-white/5 text-stone-500'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-3.5 rounded-xs shrink-0 border border-white/20"
                        style={{
                          backgroundColor: era.hexColor,
                          opacity: isReached || isCurrent ? 1 : 0.4,
                        }}
                      />
                      <div className="min-w-0">
                        <div className="truncate font-semibold leading-tight">
                          {era.shortName}
                        </div>
                        <div className="text-[8.5px] text-stone-400 tabular-nums leading-tight">
                          {era.ageLabel} · {era.elevationRangeLabel}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {hasSample && (
                        <span title={`Sampled: ${era.specimenName}`} className="inline-flex">
                          <Hammer className="w-3 h-3 text-amber-300" />
                        </span>
                      )}
                      {isReached ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <span className="text-[9px] text-stone-500">?</span>
                      )}
                    </div>
                  </div>
                );
              })}

              {/* Directional Bearing Hint to Nearest Undiscovered Era */}
              <div className="mt-1 pt-1.5 border-t border-white/10 flex items-start gap-1.5 text-[10px] font-mono text-amber-200/90 leading-snug">
                <Compass className="w-3 h-3 text-[#f4a261] shrink-0 mt-0.5" />
                <span>{bearingHint ?? allFoundMessage}</span>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
};

