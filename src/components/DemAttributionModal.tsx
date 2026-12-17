import React, { useEffect, useState } from 'react';
import { Globe, Layers, ShieldCheck, X } from 'lucide-react';
import { DEMStatusInfo, RealTerrainDEM } from '../engine/RealTerrainDEM';

interface DemAttributionModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const DemAttributionModal: React.FC<DemAttributionModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [status, setStatus] = useState<DEMStatusInfo>(() => RealTerrainDEM.getDEMStatus());

  useEffect(() => {
    if (!isOpen) return;
    setStatus(RealTerrainDEM.getDEMStatus());
    const unsub = RealTerrainDEM.onTileLoaded(() => {
      setStatus(RealTerrainDEM.getDEMStatus());
    });
    return unsub;
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-sm font-['Inter']"
      role="dialog"
      aria-modal="true"
      aria-labelledby="dem-attribution-title"
    >
      <div className="relative w-full max-w-xl max-h-[90vh] bg-[#12100e] border border-amber-500/45 rounded-2xl flex flex-col overflow-hidden shadow-2xl shadow-black">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-stone-800 bg-[#181512]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-lg bg-amber-500/15 border border-amber-400/35 text-amber-300 shrink-0">
              <Globe className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2
                id="dem-attribution-title"
                className="text-sm sm:text-base font-bold tracking-wide text-amber-50 font-['Chakra_Petch'] truncate"
              >
                ELEVATION DATA &amp; DEM ATTRIBUTIONS
              </h2>
              <p className="text-[11px] text-stone-300 truncate">
                1:1 Metric Terrarium Pipeline · WebP z13 + Bicubic Oversampling
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Attribution Info"
            className="p-1.5 rounded-lg text-stone-300 hover:text-white hover:bg-stone-800/70 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-3.5 text-xs text-stone-200 leading-relaxed">
          {/* Live Stream Summary */}
          <div className="rounded-xl bg-[#191613] border border-stone-700/70 p-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-emerald-300 shrink-0" />
              <span className="font-mono text-[11px] text-stone-200">
                Active Source:{' '}
                <strong className="text-emerald-300">{status.provider}</strong>
              </span>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-mono text-stone-300">
              <span>Mapterhorn: {status.mapterhornTiles}</span>
              <span>AWS Fallback: {status.awsFallbackTiles}</span>
              <span>z13 Cache: {status.loadedTilesZ13}</span>
            </div>
          </div>

          {/* Mapterhorn */}
          <section className="rounded-xl bg-[#171411] border border-stone-800 p-3.5 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-['Chakra_Petch'] font-bold text-amber-200 text-xs uppercase tracking-wider">
                Mapterhorn Global Terrarium Tiles
              </h3>
              <span className="text-[10px] font-mono text-amber-300/90">Primary · z0–z13 WebP</span>
            </div>
            <p className="text-stone-300 text-[11px]">
              Global metric elevation streamed from{' '}
              <code className="text-amber-200 bg-black/40 px-1 py-0.5 rounded">
                tiles.mapterhorn.com/&#123;z&#125;/&#123;x&#125;/&#123;y&#125;.webp
              </code>{' '}
              and decoded via Terrarium RGB formula{' '}
              <code className="text-stone-100 bg-black/40 px-1 py-0.5 rounded">
                (R × 256 + G + B / 256) − 32768 m
              </code>
              . Zoom levels above z13 are bicubically oversampled from native z13 tiles.
            </p>
          </section>

          {/* Copernicus WorldDEM-30 */}
          <section className="rounded-xl bg-[#171411] border border-stone-800 p-3.5 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-['Chakra_Petch'] font-bold text-cyan-200 text-xs uppercase tracking-wider">
                Copernicus WorldDEM-30
              </h3>
              <span className="text-[10px] font-mono text-cyan-300/90">Global 30m DEM</span>
            </div>
            <p className="text-stone-300 text-[11px]">
              Incorporates Copernicus DEM GLO-30 global digital elevation data provided through the
              European Space Agency (ESA) Copernicus Programme — © DLR e.V. and Airbus Defence and Space.
            </p>
          </section>

          {/* NRCan */}
          <section className="rounded-xl bg-[#171411] border border-stone-800 p-3.5 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-['Chakra_Petch'] font-bold text-emerald-200 text-xs uppercase tracking-wider">
                Natural Resources Canada (NRCan)
              </h3>
              <span className="text-[10px] font-mono text-emerald-300/90">OGL – Canada</span>
            </div>
            <p className="text-stone-300 text-[11px]">
              Canadian Cordillera &amp; Alberta Badlands (Drumheller / Red Deer River / Wally&apos;s Beach)
              elevation derivatives include information licensed under the{' '}
              <strong className="text-stone-100">Open Government Licence – Canada</strong>{' '}
              (Canadian Digital Elevation Model / HRDEM, Natural Resources Canada).
            </p>
          </section>

          {/* AWS Open Data Terrain Tiles */}
          <section className="rounded-xl bg-[#171411] border border-stone-800 p-3.5 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-['Chakra_Petch'] font-bold text-stone-200 text-xs uppercase tracking-wider">
                Mapzen / AWS Open Data Terrain Tiles
              </h3>
              <span className="text-[10px] font-mono text-stone-300">Automatic Fallback</span>
            </div>
            <p className="text-stone-300 text-[11px]">
              Resilient Terrarium PNG fallback sourced from AWS Registry of Open Data (Mapzen Terrain
              Tiles, incorporating USGS 3DEP, SRTM, ETOPO1, and ArcticDEM datasets).
            </p>
          </section>

          {/* Paleobiology Database (PBDB) */}
          <section className="rounded-xl bg-[#171411] border border-stone-800 p-3.5 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-['Chakra_Petch'] font-bold text-amber-200 text-xs uppercase tracking-wider">
                The Paleobiology Database (PBDB)
              </h3>
              <span className="text-[10px] font-mono text-amber-300/90">CC-BY 4.0 · Static Roster</span>
            </div>
            <p className="text-stone-300 text-[11px]">
              Formation age ranges, taxonomic rosters, and stratigraphic exclusions across all 28
              expedition sites incorporate curated static fossil occurrence compilations attributed to{' '}
              <strong className="text-stone-100">The Paleobiology Database</strong> under{' '}
              <strong className="text-stone-100">CC-BY 4.0</strong> (bundled offline with zero
              runtime API requests).
            </p>
          </section>
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-5 py-3 border-t border-stone-800 bg-[#181512] flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[11px] text-stone-300">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
            <span>1:1 True-Scale WGS84 Mercator Projection</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[36px] px-4 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-black text-xs font-bold font-['Chakra_Petch'] uppercase tracking-wider cursor-pointer transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
