import React, { useState } from 'react';
import {
  BookOpen,
  Check,
  Compass,
  FolderOpen,
  Home,
  Keyboard,
  Play,
  Save,
  Settings,
  SplitSquareHorizontal,
  Users,
} from 'lucide-react';
import { ExpeditionRegionId } from '../types/paleo';
import { getEraWorldSpec, normalizeExpeditionRegionId } from '../engine/EraWorldRegistry';

interface PauseMenuModalProps {
  isOpen: boolean;
  activeRegion: ExpeditionRegionId;
  calendarClockLabel: string;
  lastSavedAtMs: number;
  onResume: () => void;
  onQuickSaveNow: () => void;
  onOpenSaves: () => void;
  onOpenOptions: () => void;
  onOpenControls: () => void;
  onOpenMap: () => void;
  onOpenCompendium: () => void;
  splitScreenEnabled?: boolean;
  onToggleSplitScreen?: () => void;
  onOpenMultiplayer?: () => void;
  onReturnToTitle: () => void;
}

function formatSavedTime(ms: number): string {
  if (!ms) return 'Not saved this session';
  try {
    return new Date(ms).toLocaleString([], {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'Saved';
  }
}

export const PauseMenuModal: React.FC<PauseMenuModalProps> = ({
  isOpen,
  activeRegion,
  calendarClockLabel,
  lastSavedAtMs,
  onResume,
  onQuickSaveNow,
  onOpenSaves,
  onOpenOptions,
  onOpenControls,
  onOpenMap,
  onOpenCompendium,
  splitScreenEnabled = false,
  onToggleSplitScreen,
  onOpenMultiplayer,
  onReturnToTitle,
}) => {
  const [justSaved, setJustSaved] = useState(false);

  if (!isOpen) return null;

  const regionSpec = getEraWorldSpec(normalizeExpeditionRegionId(activeRegion));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#06080b]/82 font-['Inter'] select-none overflow-y-auto">
      <div className="w-full max-w-md max-h-[92vh] overflow-y-auto bg-[#0c1014]/96 border border-white/15 rounded-2xl shadow-2xl shadow-black/95">
        {/* Header */}
        <div className="px-6 pt-6 pb-4 border-b border-white/10 bg-gradient-to-b from-[#131a22] to-[#0c1014]">
          <div
            className="text-[11px] font-mono uppercase tracking-[0.2em] font-semibold"
            style={{ color: regionSpec.accentHex }}
          >
            {regionSpec.eraLabel} · {regionSpec.ageMaLabel}
          </div>
          <h2 className="font-['Cinzel'] font-black text-2xl tracking-[0.14em] text-[#fdf0d5] mt-1">
            EXPEDITION PAUSED
          </h2>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-mono text-stone-300 mt-1.5">
            <span>{regionSpec.name}</span>
            <span className="text-stone-500" aria-hidden="true">·</span>
            <span className="text-[#f4a261]">{calendarClockLabel}</span>
          </div>
          <div className="text-[11px] font-mono text-[#84a98c] mt-1">
            Last Saved: {formatSavedTime(lastSavedAtMs)}
          </div>
        </div>

        {/* Actions */}
        <div className="p-5 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full min-h-[46px] px-5 py-3 rounded-xl bg-gradient-to-r from-[#d48b28] to-[#f4a261] hover:brightness-105 text-black font-['Chakra_Petch'] font-extrabold text-sm uppercase tracking-wider flex items-center justify-center gap-2.5 shadow-lg shadow-[#d48b28]/25 cursor-pointer transition-all"
          >
            <Play className="w-4 h-4 fill-current shrink-0" />
            <span>Resume Expedition</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onQuickSaveNow();
              setJustSaved(true);
              window.setTimeout(() => setJustSaved(false), 2400);
            }}
            className="w-full min-h-[42px] px-4 py-2.5 rounded-xl bg-[#141b22] hover:bg-[#1a242d] border border-[#84a98c]/45 text-[#d8e8dc] font-['Chakra_Petch'] font-bold text-xs uppercase tracking-wider flex items-center justify-between cursor-pointer transition-colors"
          >
            <span className="flex items-center gap-2">
              {justSaved ? (
                <Check className="w-4 h-4 text-[#84a98c]" />
              ) : (
                <Save className="w-4 h-4 text-[#84a98c]" />
              )}
              <span>{justSaved ? 'Expedition Saved!' : 'Save Progress Now'}</span>
            </span>
            <span className="font-mono text-[11px] text-[#84a98c]">[F5]</span>
          </button>

          <div className="grid grid-cols-2 gap-2.5 pt-0.5">
            <button
              type="button"
              onClick={onOpenSaves}
              className="min-h-[42px] px-3.5 py-2.5 rounded-xl bg-[#12181f] hover:bg-[#1a222c] border border-white/12 hover:border-[#f4a261]/50 text-stone-100 text-xs font-['Chakra_Petch'] font-bold uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <FolderOpen className="w-4 h-4 text-[#f4a261] shrink-0" />
              <span>Game Saves</span>
            </button>

            <button
              type="button"
              onClick={onOpenOptions}
              className="min-h-[42px] px-3.5 py-2.5 rounded-xl bg-[#12181f] hover:bg-[#1a222c] border border-white/12 hover:border-[#f4a261]/50 text-stone-100 text-xs font-['Chakra_Petch'] font-bold uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <Settings className="w-4 h-4 text-[#f4a261] shrink-0" />
              <span>Options</span>
            </button>

            <button
              type="button"
              onClick={onOpenMap}
              className="min-h-[42px] px-3.5 py-2.5 rounded-xl bg-[#12181f] hover:bg-[#1a222c] border border-white/12 hover:border-[#84a98c]/50 text-stone-100 text-xs font-['Chakra_Petch'] font-bold uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <Compass className="w-4 h-4 text-[#84a98c] shrink-0" />
              <span>Survey Map [M]</span>
            </button>

            <button
              type="button"
              onClick={onOpenCompendium}
              className="min-h-[42px] px-3.5 py-2.5 rounded-xl bg-[#12181f] hover:bg-[#1a222c] border border-white/12 hover:border-[#84a98c]/50 text-stone-100 text-xs font-['Chakra_Petch'] font-bold uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <BookOpen className="w-4 h-4 text-[#84a98c] shrink-0" />
              <span>Compendium [G]</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {onToggleSplitScreen && (
              <button
                type="button"
                onClick={onToggleSplitScreen}
                className={`min-h-[40px] px-3 py-2 rounded-xl border text-xs font-['Chakra_Petch'] font-bold uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                  splitScreenEnabled
                    ? 'bg-sky-950/85 border-sky-400 text-sky-100'
                    : 'bg-[#12181f] hover:bg-[#1a222c] border-white/12 hover:border-sky-400/50 text-stone-100'
                }`}
              >
                <SplitSquareHorizontal className="w-4 h-4 text-sky-400 shrink-0" />
                <span>{splitScreenEnabled ? 'Split-Screen: ON' : '2P Split-Screen'}</span>
              </button>
            )}
            {onOpenMultiplayer && (
              <button
                type="button"
                onClick={onOpenMultiplayer}
                className="min-h-[40px] px-3 py-2 rounded-xl bg-[#12181f] hover:bg-[#1a222c] border border-white/12 hover:border-emerald-400/55 text-stone-100 text-xs font-['Chakra_Petch'] font-bold uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Users className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Multiplayer (10P)</span>
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onOpenControls}
            className="w-full min-h-[38px] px-4 py-2 rounded-xl bg-[#10151b] hover:bg-[#171f27] border border-white/10 text-stone-300 hover:text-white text-xs font-mono flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <Keyboard className="w-3.5 h-3.5 text-[#f4a261]" />
            <span>Controls &amp; Field Shortcuts</span>
          </button>

          <div className="pt-2 border-t border-white/10 mt-1">
            <button
              type="button"
              onClick={onReturnToTitle}
              className="w-full min-h-[40px] px-4 py-2 rounded-xl bg-[#161113] hover:bg-rose-950/60 border border-white/10 hover:border-rose-400/45 text-stone-300 hover:text-rose-200 text-xs font-['Chakra_Petch'] font-bold uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <Home className="w-3.5 h-3.5 shrink-0" />
              <span>Save &amp; Return to Start Menu</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
