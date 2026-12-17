import React, { useEffect, useState } from 'react';
import { ExpeditionRegionId, QuestLineTabId } from '../types/paleo';
import { ERA_WORLD_ORDER, getEraWorldSpec } from '../engine/EraWorldRegistry';
import { QuestSystem } from '../engine/QuestSystem';
import {
  Award,
  Castle,
  CheckCircle2,
  Circle,
  Compass,
  Crosshair,
  Flame,
  Globe,
  Hammer,
  Sparkles,
  X,
} from 'lucide-react';

interface QuestLogModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeRegion: ExpeditionRegionId;
  onSelectRegionJump: (regionId: ExpeditionRegionId) => void;
}

type ModalTab = QuestLineTabId | 'world_active' | 'all_worlds' | 'badges';

const QUEST_LINE_META: Array<{
  id: QuestLineTabId;
  shortLabel: string;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
}> = [
  {
    id: 'homestead_fort',
    shortLabel: 'Homestead & Fort',
    title: 'HOMESTEAD & FORTIFICATION LINE',
    subtitle: 'First Camp -> Solar Base -> Outpost Fortress & Defense perimeter',
    icon: <Castle className="w-3.5 h-3.5" />,
  },
  {
    id: 'survival_chef',
    shortLabel: 'Survival & Chef',
    title: 'SURVIVAL & FIELD CHEF LINE',
    subtitle: 'Cretaceous Agriculture -> Gondwanan Hearth -> Polar Expedition survival',
    icon: <Flame className="w-3.5 h-3.5" />,
  },
  {
    id: 'cretaceous_survey',
    shortLabel: 'Cretaceous Survey',
    title: 'CRETACEOUS UNIVERSE SURVEY LINE',
    subtitle: 'Gondwanan Giants & Fossil Hunters across every continental sector',
    icon: <Compass className="w-3.5 h-3.5" />,
  },
];

export const QuestLogModal: React.FC<QuestLogModalProps> = ({
  isOpen,
  onClose,
  activeRegion,
  onSelectRegionJump,
}) => {
  const [selectedRegion, setSelectedRegion] = useState<ExpeditionRegionId>(activeRegion);
  const [tab, setTab] = useState<ModalTab>('homestead_fort');
  const [, setTick] = useState(0);

  useEffect(() => {
    setSelectedRegion(activeRegion);
  }, [activeRegion]);

  useEffect(() => {
    return QuestSystem.subscribe(() => setTick((t) => t + 1));
  }, []);

  if (!isOpen) return null;

  const spec = getEraWorldSpec(selectedRegion);
  const worldQuests = QuestSystem.getWorldQuests(selectedRegion);
  const worldSummary = QuestSystem.getWorldSummary(selectedRegion);
  const badges = QuestSystem.getUnlockedBadges();
  const state = QuestSystem.getProgressState();

  const isQuestLineTab =
    tab === 'homestead_fort' || tab === 'survival_chef' || tab === 'cretaceous_survey';

  const getObjectiveTag = (kind: string) => {
    switch (kind) {
      case 'scan_species':
        return {
          label: 'BIO-SCANNER',
          icon: <Compass className="w-3 h-3" />,
          cls: 'text-cyan-300 border-cyan-500/40 bg-cyan-950/60',
        };
      case 'sample_outcrop':
        return {
          label: 'ROCK HAMMER',
          icon: <Hammer className="w-3 h-3" />,
          cls: 'text-amber-300 border-amber-500/40 bg-amber-950/60',
        };
      case 'explore_landmark':
        return {
          label: 'SURVEY RECON',
          icon: <Globe className="w-3 h-3" />,
          cls: 'text-emerald-300 border-emerald-500/40 bg-emerald-950/60',
        };
      case 'tranq_capture':
        return {
          label: 'TRANQ & GATE',
          icon: <Crosshair className="w-3 h-3" />,
          cls: 'text-sky-300 border-sky-500/40 bg-sky-950/60',
        };
      case 'release_sanctuary':
        return {
          label: 'SANCTUARY',
          icon: <Sparkles className="w-3 h-3" />,
          cls: 'text-emerald-300 border-emerald-400/50 bg-emerald-950/70',
        };
      case 'milestone':
        return {
          label: 'EXPEDITION LINE',
          icon: <Castle className="w-3 h-3" />,
          cls: 'text-amber-200 border-amber-400/50 bg-amber-950/70',
        };
      default:
        return {
          label: 'BUILD PADDOCK',
          icon: <Hammer className="w-3 h-3" />,
          cls: 'text-orange-300 border-orange-500/40 bg-orange-950/60',
        };
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/85 backdrop-blur-sm font-['Inter']">
      <div className="relative w-full max-w-4xl h-[92vh] sm:h-[84vh] bg-[#0f1318] border border-amber-500/45 rounded-2xl flex flex-col overflow-hidden shadow-2xl shadow-black/95">
        {/* Header */}
        <div className="flex items-center justify-between gap-2.5 px-3 sm:px-6 py-3 sm:py-4 border-b border-slate-800 bg-[#141a22] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 bg-amber-500/15 border border-amber-500/45 rounded-xl text-amber-300 shrink-0">
              <Award className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-amber-400 truncate">
                STRATA Expedition Quest Lines &amp; Field Contracts
              </div>
              <h2 className="text-base sm:text-xl font-bold tracking-wide text-slate-100 font-['Chakra_Petch'] truncate">
                EXPEDITION QUEST LOG ({state.completedQuestIds.length} COMPLETED)
              </h2>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-white/10 transition-colors cursor-pointer shrink-0"
            aria-label="Close Quest Log"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sub-nav: 3 Core Expedition Quest Lines + Regional / Badges */}
        <div className="px-3 sm:px-6 py-2.5 bg-[#0c1015] border-b border-slate-800/90 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1.5 overflow-x-auto max-w-full pb-0.5">
            {QUEST_LINE_META.map((line) => {
              const sum = QuestSystem.getQuestLineSummary(line.id);
              const active = tab === line.id;
              return (
                <button
                  key={line.id}
                  onClick={() => setTab(line.id)}
                  className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-mono font-bold uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                    active
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-slate-800/70 text-slate-200 hover:bg-slate-700/80 border border-slate-700/60'
                  }`}
                >
                  {line.icon}
                  <span>{line.shortLabel}</span>
                  <span className={active ? 'text-slate-900/80' : 'text-amber-300'}>
                    ({sum.completed}/{sum.total})
                  </span>
                </button>
              );
            })}
            <button
              onClick={() => setTab('world_active')}
              className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-mono font-bold uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                tab === 'world_active'
                  ? 'bg-cyan-400 text-slate-950'
                  : 'bg-slate-800/70 text-slate-300 hover:bg-slate-700/80 border border-slate-700/60'
              }`}
            >
              {spec.shortName} ({worldSummary.completed}/{worldSummary.total})
            </button>
            <button
              onClick={() => setTab('all_worlds')}
              className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-mono font-bold uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                tab === 'all_worlds'
                  ? 'bg-cyan-400 text-slate-950'
                  : 'bg-slate-800/70 text-slate-300 hover:bg-slate-700/80 border border-slate-700/60'
              }`}
            >
              All 20 Zones
            </button>
            <button
              onClick={() => setTab('badges')}
              className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-mono font-bold uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                tab === 'badges'
                  ? 'bg-emerald-400 text-slate-950'
                  : 'bg-slate-800/70 text-slate-300 hover:bg-slate-700/80 border border-slate-700/60'
              }`}
            >
              Badges ({badges.length})
            </button>
          </div>
          <span className="text-[11px] font-mono text-slate-400 hidden lg:inline">[Q] Toggle</span>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain paleo-scrollbar p-3 sm:p-6 pb-10">
          {isQuestLineTab && (() => {
            const lineMeta = QUEST_LINE_META.find((l) => l.id === tab)!;
            const lineQuests = QuestSystem.getQuestLineQuests(tab);
            const lineSum = QuestSystem.getQuestLineSummary(tab);

            return (
              <div className="flex flex-col gap-4">
                <div className="flex flex-wrap items-center justify-between gap-2 bg-[#161d26] border border-amber-500/30 rounded-xl px-4 py-3">
                  <div className="min-w-0">
                    <div className="text-xs font-mono font-bold text-amber-300 tracking-wider">
                      {lineMeta.title}
                    </div>
                    <div className="text-[11px] text-slate-300 mt-0.5 leading-snug">
                      {lineMeta.subtitle}
                    </div>
                  </div>
                  <div className="text-xs font-mono font-bold text-emerald-300 bg-emerald-950/60 border border-emerald-500/40 px-2.5 py-1 rounded-lg shrink-0">
                    {lineSum.completed} / {lineSum.total} Completed
                  </div>
                </div>

                <div className="flex flex-col gap-3.5">
                  {lineQuests.map((q) => {
                    const prog = QuestSystem.getQuestProgress(q.id);
                    const pct = Math.min(100, Math.round((prog.current / Math.max(1, prog.target)) * 100));
                    const completedKeys = new Set(QuestSystem.getQuestCompletedSteps(q.id));
                    const stepEntries = q.stepLabels
                      ? Object.entries(q.stepLabels)
                      : null;

                    return (
                      <div
                        key={q.id}
                        className={`p-4 rounded-xl border flex flex-col gap-3 ${
                          prog.completed
                            ? 'bg-[#102019] border-emerald-500/50'
                            : 'bg-[#151b23] border-slate-700/70'
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            {prog.completed ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                            ) : (
                              <Circle className="w-4 h-4 text-amber-400/80 shrink-0" />
                            )}
                            <h3 className="font-bold text-slate-100 font-['Chakra_Petch'] text-base leading-snug">
                              {q.title}
                            </h3>
                          </div>
                          <span
                            className={`text-[10px] font-mono px-2 py-0.5 rounded border shrink-0 ${
                              prog.completed
                                ? 'text-emerald-200 border-emerald-400/50 bg-emerald-950/70'
                                : 'text-amber-200 border-amber-400/45 bg-amber-950/60'
                            }`}
                          >
                            {prog.completed ? 'COMPLETED' : `${prog.current} / ${prog.target} STEPS`}
                          </span>
                        </div>

                        <p className="text-xs text-slate-300 leading-relaxed">{q.description}</p>

                        {/* Step-by-step milestone checklist */}
                        {stepEntries && stepEntries.length > 0 && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                            {stepEntries.map(([stepKey, label]) => {
                              const done = prog.completed || completedKeys.has(stepKey);
                              return (
                                <div
                                  key={stepKey}
                                  className={`px-2.5 py-1.5 rounded-lg border text-[11px] flex items-center gap-2 ${
                                    done
                                      ? 'bg-emerald-950/45 border-emerald-500/35 text-emerald-200'
                                      : 'bg-slate-900/70 border-slate-700/60 text-slate-300'
                                  }`}
                                >
                                  {done ? (
                                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                  ) : (
                                    <Circle className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                                  )}
                                  <span className="leading-snug">{label}</span>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {/* Progress Bar */}
                        <div className="flex items-center gap-3">
                          <div className="flex-1 h-2 bg-slate-950 rounded-full overflow-hidden border border-slate-700/70">
                            <div
                              style={{ width: `${pct}%` }}
                              className={`h-full transition-all ${
                                prog.completed
                                  ? 'bg-emerald-400'
                                  : 'bg-gradient-to-r from-amber-500 to-amber-300'
                              }`}
                            />
                          </div>
                          <span className="text-xs font-mono font-bold text-amber-200 tabular-nums shrink-0">
                            {pct}%
                          </span>
                        </div>

                        {/* Rewards */}
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-mono text-slate-300 pt-0.5">
                          <span className="text-emerald-300 font-bold">+{q.rewardXP} XP</span>
                          {q.rewardTimber > 0 && (
                            <>
                              <span className="text-slate-600">·</span>
                              <span className="text-amber-300">+{q.rewardTimber} Timber</span>
                            </>
                          )}
                          {q.rewardStone > 0 && (
                            <>
                              <span className="text-slate-600">·</span>
                              <span className="text-slate-200">+{q.rewardStone} Stone</span>
                            </>
                          )}
                          {q.rewardDarts > 0 && (
                            <>
                              <span className="text-slate-600">·</span>
                              <span className="text-cyan-300">+{q.rewardDarts} Tranq Darts</span>
                            </>
                          )}
                          {q.badgeTitle && (
                            <>
                              <span className="text-slate-600">·</span>
                              <span className="text-yellow-300 font-bold">Badge: {q.badgeTitle}</span>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {tab === 'world_active' && (
            <div className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2 bg-[#161d26] border border-slate-700/70 rounded-xl px-4 py-3">
                <div>
                  <div className="text-xs font-mono font-bold" style={{ color: spec.accentHex }}>
                    {spec.name} ({spec.ageMaLabel})
                  </div>
                  <div className="text-[11px] text-slate-400">{spec.strataLabel}</div>
                </div>
                {selectedRegion !== activeRegion && (
                  <button
                    onClick={() => {
                      onClose();
                      onSelectRegionJump(selectedRegion);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-['Chakra_Petch'] font-bold text-xs uppercase tracking-wider cursor-pointer"
                  >
                    Charter Flight to {spec.shortName}
                  </button>
                )}
              </div>

              <div className="flex flex-col gap-3">
                {worldQuests.map((q) => {
                  const prog = QuestSystem.getQuestProgress(q.id);
                  const pct = Math.min(100, Math.round((prog.current / Math.max(1, prog.target)) * 100));
                  const tag = getObjectiveTag(q.objectiveKind);
                  return (
                    <div
                      key={q.id}
                      className={`p-4 rounded-xl border flex flex-col gap-2.5 ${
                        prog.completed
                          ? 'bg-[#102019] border-emerald-500/45'
                          : 'bg-[#151b23] border-slate-700/70'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          {prog.completed && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
                          <h3 className="font-bold text-white font-['Chakra_Petch'] text-base">
                            {q.title}
                          </h3>
                        </div>
                        <span className={`text-[10px] font-mono px-2 py-0.5 rounded border flex items-center gap-1 ${tag.cls}`}>
                          {tag.icon}
                          <span>{tag.label}</span>
                        </span>
                      </div>

                      <p className="text-xs text-slate-300 leading-relaxed">{q.description}</p>

                      <div className="flex items-center gap-3">
                        <div className="flex-1 h-2 bg-slate-950 rounded-full overflow-hidden border border-slate-700/70">
                          <div
                            style={{ width: `${pct}%` }}
                            className={`h-full transition-all ${
                              prog.completed ? 'bg-emerald-400' : 'bg-gradient-to-r from-amber-500 to-amber-300'
                            }`}
                          />
                        </div>
                        <span className="text-xs font-mono font-bold text-amber-200 tabular-nums shrink-0">
                          {prog.current}/{prog.target}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-[10.5px] font-mono text-slate-300 pt-1">
                        <span className="text-emerald-300 font-bold">+{q.rewardXP} XP</span>
                        <span>·</span>
                        <span className="text-cyan-300">+{q.rewardDarts} Tranq Darts</span>
                        <span>·</span>
                        <span className="text-amber-300">+{q.rewardTimber} Timber</span>
                        <span>·</span>
                        <span className="text-slate-300">+{q.rewardStone} Stone</span>
                        {q.badgeTitle && (
                          <>
                            <span>·</span>
                            <span className="text-yellow-300 font-bold">Badge: {q.badgeTitle}</span>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'all_worlds' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {ERA_WORLD_ORDER.map((rId) => {
                const w = getEraWorldSpec(rId);
                const sum = QuestSystem.getWorldSummary(rId);
                const isCur = rId === activeRegion;
                return (
                  <button
                    key={rId}
                    onClick={() => {
                      setSelectedRegion(rId);
                      setTab('world_active');
                    }}
                    className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer flex flex-col gap-1.5 ${
                      isCur
                        ? 'bg-[#1c232d] border-amber-500/70'
                        : 'bg-[#151b23] hover:bg-[#1c2430] border-slate-700/70'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[10px] font-mono">
                      <span style={{ color: w.accentHex }} className="font-bold">
                        {w.ageMaLabel}
                      </span>
                      <span className={sum.completed === sum.total ? 'text-emerald-300 font-bold' : 'text-slate-400'}>
                        {sum.completed}/{sum.total} Done
                      </span>
                    </div>
                    <div className="text-sm font-bold font-['Chakra_Petch'] text-white leading-snug">
                      {w.name}
                    </div>
                    {sum.badgeTitle && (
                      <div className={`text-[10px] font-mono ${sum.badgeUnlocked ? 'text-yellow-300' : 'text-slate-500'}`}>
                        {sum.badgeUnlocked ? `★ ${sum.badgeTitle}` : `Badge: ${sum.badgeTitle}`}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {tab === 'badges' && (
            <div className="space-y-4">
              {badges.length > 0 && (
                <div className="p-3.5 rounded-xl bg-[#112019] border border-emerald-500/40">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-emerald-300 mb-2">
                    Unlocked Expedition &amp; Sanctuary Badges ({badges.length})
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {badges.map((b) => (
                      <span
                        key={b.badgeId}
                        className="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-400/45 text-amber-200 text-xs font-mono font-bold"
                      >
                        ★ {b.badgeTitle}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {ERA_WORLD_ORDER.map((rId) => {
                  const w = getEraWorldSpec(rId);
                  const sum = QuestSystem.getWorldSummary(rId);
                  return (
                    <div
                      key={rId}
                      className={`p-4 rounded-xl border flex flex-col gap-1.5 ${
                        sum.badgeUnlocked
                          ? 'bg-[#122019] border-yellow-400/50'
                          : 'bg-[#151b23] border-slate-700/60 opacity-75'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[10px] font-mono">
                        <span style={{ color: w.accentHex }}>{w.shortName}</span>
                        <span className={sum.badgeUnlocked ? 'text-yellow-300 font-bold' : 'text-slate-500'}>
                          {sum.badgeUnlocked ? 'UNLOCKED' : 'LOCKED'}
                        </span>
                      </div>
                      <div className="text-sm font-bold font-['Chakra_Petch'] text-white">
                        {sum.badgeTitle ?? `${w.shortName} Badge`}
                      </div>
                      <div className="text-[11px] font-mono text-slate-400">
                        Complete Gate Capture / Sanctuary contract in {w.shortName}
                      </div>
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
