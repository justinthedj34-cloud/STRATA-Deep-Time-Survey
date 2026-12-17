import React, { useEffect, useState } from 'react';
import {
  Compass,
  FolderOpen,
  Globe,
  Play,
  Settings,
  Sparkles,
  Users,
  Wifi,
} from 'lucide-react';
import { ExpeditionRegionId } from '../types/paleo';
import { getEraWorldSpec, normalizeExpeditionRegionId } from '../engine/EraWorldRegistry';
import {
  type PuzzleZoneSpec,
  SITE_STRATA_HORIZON_META,
  type SiteStrataHorizonId,
  getActiveSiteStrataHorizon,
  subscribeSiteStrataHorizon,
} from '../engine/PrehistoricEarthAtlas';
import { PrehistoricEarthPuzzleMap } from './PrehistoricEarthPuzzleMap';

interface TitleScreenProps {
  activeRegion: ExpeditionRegionId;
  playerGps: { lat: number; lon: number };
  playerPos: { x: number; z: number };
  onStart: (region?: ExpeditionRegionId) => void;
  onDeployAtZone?: (zone: PuzzleZoneSpec, horizon: SiteStrataHorizonId) => void;
  onStartSplitScreen?: () => void;
  onOpenMultiplayer?: () => void;
  hasSavedGame?: boolean;
  savedSummaryLabel?: string | null;
  onContinue?: () => void;
  onOpenSaves?: () => void;
  onOpenSettings?: () => void;
  isModalOverlayOpen?: boolean;
  cloudUser?: {
    displayName: string | null;
    email: string | null;
  } | null;
  cloudSaveCount?: number;
}

const StrataGlobeMark: React.FC<{ accentHex: string }> = ({ accentHex }) => (
  <svg viewBox="0 0 40 40" className="w-8 h-8 shrink-0" fill="none" aria-hidden="true">
    <circle cx="20" cy="20" r="17.5" stroke={accentHex} strokeWidth="1.5" strokeOpacity="0.88" />
    <ellipse cx="20" cy="20" rx="8.5" ry="17.5" stroke={accentHex} strokeWidth="1.15" strokeOpacity="0.55" />
    <path d="M3.5 15.5H36.5" stroke={accentHex} strokeWidth="1.1" strokeOpacity="0.5" />
    <path d="M3.5 24.5H36.5" stroke={accentHex} strokeWidth="1.1" strokeOpacity="0.5" />
    <path
      d="M7 22.5L13.5 16L19.5 20.5L26 13.5L33 21.5"
      stroke="#fdf0d5"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const TitleScreen: React.FC<TitleScreenProps> = ({
  activeRegion,
  playerGps,
  playerPos,
  onStart,
  onDeployAtZone,
  onStartSplitScreen,
  onOpenMultiplayer,
  hasSavedGame = false,
  savedSummaryLabel = null,
  onContinue,
  onOpenSaves,
  onOpenSettings,
  isModalOverlayOpen = false,
  cloudUser = null,
  cloudSaveCount = 0,
}) => {
  const normalizedRegion = normalizeExpeditionRegionId(activeRegion);
  const regionSpec = getEraWorldSpec(normalizedRegion);
  const [showFullMapAtlas, setShowFullMapAtlas] = useState(false);
  const [activeHorizon, setActiveHorizon] = useState<SiteStrataHorizonId>(() =>
    getActiveSiteStrataHorizon()
  );

  useEffect(() => {
    return subscribeSiteStrataHorizon(setActiveHorizon);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isModalOverlayOpen) return;
      if (showFullMapAtlas) {
        if (e.code === 'Escape') {
          e.preventDefault();
          setShowFullMapAtlas(false);
        }
        return;
      }
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.tagName === 'BUTTON' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (hasSavedGame && onContinue) {
          onContinue();
        } else {
          onStart(normalizedRegion);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onStart, onContinue, hasSavedGame, normalizedRegion, showFullMapAtlas, isModalOverlayOpen]);

  const accent = regionSpec.accentHex;
  const horizonMeta = SITE_STRATA_HORIZON_META[activeHorizon];

  if (showFullMapAtlas) {
    return (
      <PrehistoricEarthPuzzleMap
        mode="start_menu"
        activeRegion={normalizedRegion}
        playerGps={playerGps}
        playerPos={playerPos}
        onFastTravelSameRegion={() => {}}
        onCharterOtherRegion={() => {}}
        onSwitchToLocalTopo={() => setShowFullMapAtlas(false)}
        onBackFromStartMenu={() => setShowFullMapAtlas(false)}
        onDeployFromStartMenu={(zone, horizon) => {
          setShowFullMapAtlas(false);
          if (onDeployAtZone) {
            onDeployAtZone(zone, horizon);
          } else {
            onStart(zone.regionId);
          }
        }}
      />
    );
  }

  let animIndex = 0;
  const nextStagger = () => {
    const idx = animIndex++;
    return { animationDelay: `${60 + idx * 55}ms` } as React.CSSProperties;
  };

  return (
    <div className="fixed inset-0 z-40 pointer-events-none text-white font-['Inter'] select-none overflow-hidden flex items-stretch">
      {/* Sleek Translucent Left Vertical Menu Rail — leaves >= 75% screen wide open */}
      <aside
        className="pointer-events-auto relative w-[min(320px,86vw)] sm:w-[340px] max-h-full flex flex-col justify-between px-5 sm:px-7 py-6 sm:py-8 overflow-y-auto paleo-scrollbar strata-safe-top strata-safe-bottom strata-safe-left border-r border-white/10 strata-fade-panel"
        style={{
          background:
            'linear-gradient(105deg, rgba(8,11,15,0.82) 0%, rgba(8,11,15,0.68) 76%, rgba(8,11,15,0.22) 100%)',
        }}
      >
        {/* Top Title Emblem */}
        <div className="strata-menu-stagger flex items-center gap-3 pt-1" style={nextStagger()}>
          <div className="p-2 rounded-xl bg-[#0c1218]/90 border border-white/14 shadow-lg">
            <StrataGlobeMark accentHex={accent} />
          </div>
          <div className="min-w-0">
            <h1
              className="font-['Cinzel'] font-black text-3xl sm:text-[34px] tracking-[0.22em] text-[#fdf0d5] leading-none"
              style={{ textShadow: '0 2px 14px rgba(0,0,0,0.85)' }}
            >
              STRATA
            </h1>
            <div
              className="font-['Chakra_Petch'] font-bold text-[10.5px] uppercase tracking-[0.28em] mt-1"
              style={{ color: accent }}
            >
              PREHISTORIC EARTH
            </div>
          </div>
        </div>

        {/* Clean Vertical Menu Actions */}
        <nav className="my-auto py-6 flex flex-col gap-1.5" aria-label="Start Menu">
          {hasSavedGame && onContinue && (
            <button
              type="button"
              onClick={onContinue}
              style={nextStagger()}
              className="strata-menu-stagger group relative w-full text-left px-3.5 py-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/12 hover:border-[#f4a261]/60 transition-all cursor-pointer flex items-center gap-3"
            >
              <span
                className="absolute left-0 top-2 bottom-2 w-[3px] rounded-full transition-all group-hover:top-1 group-hover:bottom-1"
                style={{ backgroundColor: accent }}
              />
              <Play className="w-4 h-4 text-[#f4a261] fill-current shrink-0 transition-transform group-hover:translate-x-0.5" />
              <div className="min-w-0 flex-1">
                <div className="font-['Chakra_Petch'] font-bold text-sm uppercase tracking-[0.12em] text-[#fdf0d5] group-hover:text-white leading-tight">
                  Continue Expedition
                </div>
                {savedSummaryLabel && (
                  <div className="text-[10.5px] font-mono text-stone-400 truncate mt-0.5">
                    {savedSummaryLabel}
                  </div>
                )}
              </div>
            </button>
          )}

          <button
            type="button"
            onClick={() => onStart(normalizedRegion)}
            style={nextStagger()}
            className="strata-menu-stagger group relative w-full text-left px-3.5 py-2.5 rounded-lg hover:bg-white/[0.08] border border-transparent hover:border-white/14 transition-all cursor-pointer flex items-center gap-3"
          >
            <span className="absolute left-0 top-1/2 -translate-y-1/2 h-0 group-hover:h-6 w-[3px] rounded-full bg-[#2dd4bf] transition-all" />
            <Sparkles className="w-4 h-4 text-[#2dd4bf] shrink-0 transition-transform group-hover:translate-x-0.5" />
            <span className="font-['Chakra_Petch'] font-bold text-sm uppercase tracking-[0.12em] text-stone-100 group-hover:text-white">
              New Expedition
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShowFullMapAtlas(true)}
            style={nextStagger()}
            className="strata-menu-stagger group relative w-full text-left px-3.5 py-2.5 rounded-lg hover:bg-white/[0.08] border border-transparent hover:border-white/14 transition-all cursor-pointer flex items-center gap-3"
          >
            <span className="absolute left-0 top-1/2 -translate-y-1/2 h-0 group-hover:h-6 w-[3px] rounded-full bg-cyan-400 transition-all" />
            <Globe className="w-4 h-4 text-cyan-300 shrink-0 transition-transform group-hover:translate-x-0.5" />
            <div className="min-w-0 flex-1 flex items-center justify-between gap-2">
              <span className="font-['Chakra_Petch'] font-bold text-sm uppercase tracking-[0.12em] text-stone-100 group-hover:text-white">
                Full Map Atlas
              </span>
              <span className="text-[10px] font-mono text-cyan-300/90">1:1 GPS</span>
            </div>
          </button>

          {onStartSplitScreen && (
            <button
              type="button"
              onClick={onStartSplitScreen}
              style={nextStagger()}
              className="strata-menu-stagger group relative w-full text-left px-3.5 py-2.5 rounded-lg hover:bg-white/[0.08] border border-transparent hover:border-white/14 transition-all cursor-pointer flex items-center gap-3"
            >
              <span className="absolute left-0 top-1/2 -translate-y-1/2 h-0 group-hover:h-6 w-[3px] rounded-full bg-amber-400 transition-all" />
              <Users className="w-4 h-4 text-amber-300 shrink-0 transition-transform group-hover:translate-x-0.5" />
              <span className="font-['Chakra_Petch'] font-bold text-sm uppercase tracking-[0.12em] text-stone-100 group-hover:text-white">
                2-Player Split Screen
              </span>
            </button>
          )}

          {onOpenMultiplayer && (
            <button
              type="button"
              onClick={onOpenMultiplayer}
              style={nextStagger()}
              className="strata-menu-stagger group relative w-full text-left px-3.5 py-2.5 rounded-lg hover:bg-white/[0.08] border border-transparent hover:border-white/14 transition-all cursor-pointer flex items-center gap-3"
            >
              <span className="absolute left-0 top-1/2 -translate-y-1/2 h-0 group-hover:h-6 w-[3px] rounded-full bg-emerald-400 transition-all" />
              <Wifi className="w-4 h-4 text-emerald-300 shrink-0 transition-transform group-hover:translate-x-0.5" />
              <div className="min-w-0 flex-1 flex items-center justify-between gap-2">
                <span className="font-['Chakra_Petch'] font-bold text-sm uppercase tracking-[0.12em] text-stone-100 group-hover:text-white">
                  Multiplayer
                </span>
                <span className="text-[10px] font-mono text-emerald-300/90">Up to 10</span>
              </div>
            </button>
          )}

          {onOpenSaves && (
            <button
              type="button"
              onClick={onOpenSaves}
              style={nextStagger()}
              className="strata-menu-stagger group relative w-full text-left px-3.5 py-2.5 rounded-lg hover:bg-white/[0.08] border border-transparent hover:border-white/14 transition-all cursor-pointer flex items-center gap-3"
            >
              <span className="absolute left-0 top-1/2 -translate-y-1/2 h-0 group-hover:h-6 w-[3px] rounded-full bg-[#84a98c] transition-all" />
              <FolderOpen className="w-4 h-4 text-[#84a98c] shrink-0 transition-transform group-hover:translate-x-0.5" />
              <span className="font-['Chakra_Petch'] font-bold text-sm uppercase tracking-[0.12em] text-stone-100 group-hover:text-white">
                {cloudUser && cloudSaveCount > 0 ? `Game Saves (${cloudSaveCount})` : 'Game Saves'}
              </span>
            </button>
          )}

          {onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              style={nextStagger()}
              className="strata-menu-stagger group relative w-full text-left px-3.5 py-2.5 rounded-lg hover:bg-white/[0.08] border border-transparent hover:border-white/14 transition-all cursor-pointer flex items-center gap-3"
            >
              <span className="absolute left-0 top-1/2 -translate-y-1/2 h-0 group-hover:h-6 w-[3px] rounded-full bg-[#f4a261] transition-all" />
              <Settings className="w-4 h-4 text-[#f4a261] shrink-0 transition-transform group-hover:translate-x-0.5" />
              <span className="font-['Chakra_Petch'] font-bold text-sm uppercase tracking-[0.12em] text-stone-100 group-hover:text-white">
                Options
              </span>
            </button>
          )}
        </nav>

        {/* Minimal Single-Line Active World Footnote */}
        <button
          type="button"
          onClick={() => setShowFullMapAtlas(true)}
          className="text-left group cursor-pointer pt-2 border-t border-white/10"
        >
          <div className="flex items-center gap-1.5 text-[10.5px] font-mono text-stone-300 group-hover:text-white transition-colors truncate">
            <Compass className="w-3.5 h-3.5 shrink-0" style={{ color: accent }} />
            <span className="truncate">{regionSpec.shortName}</span>
            <span className="text-stone-500">·</span>
            <span style={{ color: horizonMeta.accentHex }}>{horizonMeta.shortLabel}</span>
          </div>
        </button>
      </aside>
    </div>
  );
};

