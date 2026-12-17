import React, { useEffect, useState } from 'react';
import { AlertTriangle, Info, RefreshCw, WifiOff, X } from 'lucide-react';
import { ExpeditionRegionId } from '../types/paleo';
import { DEMStatusInfo, RealTerrainDEM } from '../engine/RealTerrainDEM';
import { isRealDemRegion } from '../engine/PermianCutlerBiome';
import { getEraWorldSpec } from '../engine/EraWorldRegistry';
import { DemAttributionModal } from './DemAttributionModal';

interface DemStatusNoticeProps {
  activeRegion: ExpeditionRegionId;
  /** Positioned cleanly so it never overlaps top scrim header or center reticle */
  className?: string;
}

export const DemStatusNotice: React.FC<DemStatusNoticeProps> = ({
  activeRegion,
  className = '',
}) => {
  const [status, setStatus] = useState<DEMStatusInfo>(() => RealTerrainDEM.getDEMStatus());
  const [isSlowLoading, setIsSlowLoading] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);
  const [isAttributionOpen, setIsAttributionOpen] = useState(false);
  const pendingSinceRef = React.useRef<number | null>(null);

  const isRealDem = isRealDemRegion(activeRegion) && activeRegion !== 'eromanga_winton';

  useEffect(() => {
    setIsDismissed(false);
    setIsSlowLoading(false);
    pendingSinceRef.current = null;
    setStatus(RealTerrainDEM.getDEMStatus());
  }, [activeRegion]);

  useEffect(() => {
    if (!isRealDem) return;

    const evaluate = () => {
      const next = RealTerrainDEM.getDEMStatus();
      setStatus(next);

      if (next.pendingCount > 0) {
        if (pendingSinceRef.current === null) {
          pendingSinceRef.current = Date.now();
        } else if (Date.now() - pendingSinceRef.current >= 3200) {
          setIsSlowLoading(true);
        }
      } else {
        pendingSinceRef.current = null;
        setIsSlowLoading(false);
      }
    };

    evaluate();
    const unsub = RealTerrainDEM.onTileLoaded(evaluate);
    const intervalId = window.setInterval(evaluate, 1000);
    return () => {
      unsub();
      window.clearInterval(intervalId);
    };
  }, [isRealDem, activeRegion]);

  if (!isRealDem || isDismissed) return null;

  const isFallback = status.mode === 'FALLBACK' && status.loadedTilesZ13 === 0 && status.loadedTilesZ14 === 0;
  const shouldShowSlow = isSlowLoading && status.pendingCount > 0;

  if (!shouldShowSlow && !isFallback) return null;

  const handleRetrySync = () => {
    setIsDismissed(false);
    pendingSinceRef.current = Date.now();
    RealTerrainDEM.prefetchAroundWorld(0, 0, 600);
    setStatus(RealTerrainDEM.getDEMStatus());
  };

  const regionName = getEraWorldSpec(activeRegion).shortName;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`pointer-events-auto bg-[#0b0908]/95 backdrop-blur-md border border-amber-400/55 rounded-xl px-3.5 py-2.5 shadow-2xl text-xs font-['Inter'] text-stone-100 max-w-md w-[calc(100vw-1.5rem)] sm:w-auto ${className}`}
    >
      <div className="flex items-start gap-2.5">
        <div className="p-1.5 rounded-lg bg-amber-950/90 border border-amber-400/40 text-amber-300 shrink-0 mt-0.5">
          {isFallback ? <WifiOff className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
        </div>

        <div className="min-w-0 flex-1">
          <div className="font-bold font-['Chakra_Petch'] text-amber-200 leading-snug">
            {isFallback
              ? `${regionName}: Local Relief Fallback Active`
              : `${regionName}: Slow DEM Tile Streaming`}
          </div>
          <p className="text-[11px] text-stone-300 leading-relaxed mt-0.5">
            {isFallback
              ? 'Real-world Terrarium elevation tiles could not be reached. Using local geological relief until connection recovers.'
              : `${status.pendingCount} elevation tiles are taking longer than usual to stream. Local relief remains playable while tiles finish loading.`}
          </p>

          <div className="flex flex-wrap items-center gap-2 mt-2">
            <button
              type="button"
              onClick={handleRetrySync}
              className="min-h-[34px] px-2.5 py-1 rounded-md bg-amber-400 hover:bg-amber-300 text-black text-[11px] font-mono font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <RefreshCw className="w-3 h-3 shrink-0" />
              <span>Retry DEM Sync</span>
            </button>
            <button
              type="button"
              onClick={() => setIsAttributionOpen(true)}
              className="min-h-[34px] px-2.5 py-1 rounded-md bg-white/8 hover:bg-white/15 border border-white/15 text-amber-200 text-[11px] font-mono inline-flex items-center gap-1 cursor-pointer transition-colors"
            >
              <Info className="w-3 h-3 shrink-0" />
              <span>DEM Sources</span>
            </button>
            <button
              type="button"
              onClick={() => setIsDismissed(true)}
              className="min-h-[34px] px-2.5 py-1 rounded-md bg-white/8 hover:bg-white/15 border border-white/15 text-stone-200 text-[11px] font-mono cursor-pointer transition-colors"
            >
              Dismiss
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsDismissed(true)}
          aria-label="Dismiss DEM notice"
          className="p-1 rounded text-stone-400 hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <DemAttributionModal
        isOpen={isAttributionOpen}
        onClose={() => setIsAttributionOpen(false)}
      />
    </div>
  );
};
