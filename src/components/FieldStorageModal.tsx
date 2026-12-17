import React, { useEffect, useMemo, useState } from 'react';
import { Archive, ArrowLeft, ArrowRight, Check, Package, Pencil, Sparkles, X } from 'lucide-react';
import { FIELD_STORAGE_ITEM_CATALOG, FieldStorageItemCategory } from '../engine/SurvivalSystem';

interface FieldStorageModalProps {
  isOpen: boolean;
  onClose: () => void;
  containerId: string;
  containerName: string;
  containerLabel: string;
  capacity: number;
  storageItems: Record<string, number>;
  backpackCounts: Record<string, number>;
  onStoreItem: (itemId: string, amount: number) => void;
  onTakeItem: (itemId: string, amount: number) => void;
  onQuickStack: () => void;
  onTakeAll: () => void;
  onChangeLabel: (label: string) => void;
}

const CATALOG_BY_ID = FIELD_STORAGE_ITEM_CATALOG.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<string, { id: string; label: string; category: FieldStorageItemCategory }>
);

const CATEGORY_BADGE: Record<FieldStorageItemCategory, string> = {
  resource: 'bg-amber-950/60 text-amber-300 border-amber-500/35',
  ammo: 'bg-sky-950/60 text-sky-300 border-sky-500/35',
  food: 'bg-emerald-950/60 text-emerald-300 border-emerald-500/35',
  trophy: 'bg-cyan-950/60 text-cyan-200 border-cyan-400/40',
};

export const FieldStorageModal: React.FC<FieldStorageModalProps> = ({
  isOpen,
  onClose,
  containerId,
  containerName,
  containerLabel,
  capacity,
  storageItems,
  backpackCounts,
  onStoreItem,
  onTakeItem,
  onQuickStack,
  onTakeAll,
  onChangeLabel,
}) => {
  const [catFilter, setCatFilter] = useState<'all' | FieldStorageItemCategory>('all');
  const [draftLabel, setDraftLabel] = useState(containerLabel);
  const [labelSavedTick, setLabelSavedTick] = useState(false);

  useEffect(() => {
    setDraftLabel(containerLabel);
    setLabelSavedTick(false);
  }, [containerId, containerLabel, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const occupiedEntries = useMemo(() => {
    return Object.entries(storageItems)
      .filter(([, qty]) => typeof qty === 'number' && qty > 0)
      .map(([id, qty]) => ({
        id,
        qty: Math.floor(qty),
        meta: CATALOG_BY_ID[id] ?? {
          id,
          label: id.replace(/_/g, ' '),
          category: 'resource' as FieldStorageItemCategory,
        },
      }));
  }, [storageItems]);

  const backpackEntries = useMemo(() => {
    return FIELD_STORAGE_ITEM_CATALOG.filter((item) => {
      if ((backpackCounts[item.id] ?? 0) <= 0) return false;
      return catFilter === 'all' || item.category === catFilter;
    });
  }, [backpackCounts, catFilter]);

  if (!isOpen) return null;

  const usedSlots = occupiedEntries.length;
  const emptySlotsCount = Math.max(0, capacity - usedSlots);
  const displayTitle = (containerLabel || containerName).trim() || containerName;

  const commitLabel = () => {
    const cleaned = draftLabel.trim().slice(0, 32);
    onChangeLabel(cleaned);
    setLabelSavedTick(true);
    window.setTimeout(() => setLabelSavedTick(false), 1600);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/80 backdrop-blur-md">
      <div className="relative w-full max-w-5xl h-[90vh] sm:h-[82vh] bg-[#0f1318] border border-amber-500/40 rounded-2xl flex flex-col overflow-hidden shadow-2xl shadow-black/90 font-['Inter'] text-stone-100">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-slate-700/80 bg-[#151b22]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 rounded-lg bg-amber-500/15 border border-amber-500/40 text-amber-300 shrink-0">
              <Archive className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-mono uppercase tracking-widest px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/35">
                  FIELD STORAGE
                </span>
                <span className="text-xs font-mono text-slate-300 tabular-nums">
                  {usedSlots}/{capacity} Slots
                </span>
              </div>
              <h2 className="text-base sm:text-lg font-bold tracking-wide text-[#fdf0d5] font-['Chakra_Petch'] truncate mt-0.5">
                {displayTitle}
                {containerLabel && containerLabel !== containerName && (
                  <span className="ml-2 text-xs font-normal text-slate-400">({containerName})</span>
                )}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 bg-[#0b0e12] border border-slate-700 rounded-lg px-2 py-1">
              <Pencil className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <input
                type="text"
                value={draftLabel}
                maxLength={32}
                placeholder="Label (e.g. Opal Vault)"
                onChange={(e) => setDraftLabel(e.target.value)}
                onKeyDown={(e) => {
                  e.stopPropagation();
                  if (e.key === 'Enter') commitLabel();
                }}
                className="w-36 sm:w-44 bg-transparent text-xs text-stone-100 placeholder-slate-500 focus:outline-none"
              />
              <button
                onClick={commitLabel}
                className="px-2 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/35 text-amber-300 text-[10px] font-mono font-bold cursor-pointer transition-colors"
              >
                {labelSavedTick ? <Check className="w-3 h-3 inline" /> : 'Save'}
              </button>
            </div>

            <button
              onClick={onClose}
              aria-label="Close Field Storage"
              className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800/80 transition-colors cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Two-Column Body */}
        <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-800">
          {/* LEFT: Player Backpack Inventory */}
          <div className="flex flex-col min-h-0 bg-[#0d1116]">
            <div className="px-4 py-2.5 border-b border-slate-800/90 flex flex-wrap items-center justify-between gap-2 bg-[#12171e]">
              <div className="flex items-center gap-2">
                <Package className="w-4 h-4 text-amber-400" />
                <span className="text-xs font-bold font-['Chakra_Petch'] uppercase tracking-wider text-amber-200">
                  Explorer Backpack
                </span>
              </div>
              <div className="flex items-center gap-1">
                {(['all', 'resource', 'food', 'ammo', 'trophy'] as const).map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setCatFilter(cat)}
                    className={`px-2 py-0.5 rounded text-[10px] font-mono uppercase cursor-pointer transition-colors ${
                      catFilter === cat
                        ? 'bg-amber-500 text-black font-bold'
                        : 'bg-slate-800/70 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {cat === 'resource' ? 'Mats' : cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3 space-y-1.5 paleo-scrollbar">
              {backpackEntries.length === 0 ? (
                <div className="h-full min-h-[180px] flex flex-col items-center justify-center text-center text-xs text-slate-400 px-4">
                  <p>No matching storable items in backpack.</p>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Chop timber, gather ore/berries, or cook camp rations to store here.
                  </p>
                </div>
              ) : (
                backpackEntries.map((item) => {
                  const qty = backpackCounts[item.id] ?? 0;
                  const alreadyInBox = (storageItems[item.id] ?? 0) > 0;
                  const boxFull = usedSlots >= capacity && !alreadyInBox;
                  return (
                    <div
                      key={item.id}
                      onClick={() => !boxFull && onStoreItem(item.id, 1)}
                      className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg border transition-colors ${
                        boxFull
                          ? 'bg-[#14181f] border-slate-800 opacity-60 cursor-not-allowed'
                          : 'bg-[#141a22] hover:bg-[#1a222d] border-slate-800 hover:border-amber-500/45 cursor-pointer'
                      }`}
                    >
                      <div className="min-w-0 flex items-center gap-2">
                        <span
                          className={`text-[9px] font-mono uppercase px-1.5 py-0.5 rounded border shrink-0 ${
                            CATEGORY_BADGE[item.category]
                          }`}
                        >
                          {item.category}
                        </span>
                        <span className="text-xs font-medium text-stone-100 truncate">
                          {item.label}
                        </span>
                      </div>

                      <div
                        className="flex items-center gap-1.5 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <span className="font-mono text-xs font-bold text-amber-300 tabular-nums mr-1">
                          ×{qty}
                        </span>
                        <button
                          disabled={boxFull}
                          onClick={() => onStoreItem(item.id, 1)}
                          className="px-2 py-1 rounded bg-amber-500/20 hover:bg-amber-500/35 disabled:opacity-40 text-amber-200 border border-amber-500/35 text-[10px] font-mono font-bold cursor-pointer"
                        >
                          +1 <ArrowRight className="w-2.5 h-2.5 inline" />
                        </button>
                        <button
                          disabled={boxFull}
                          onClick={() => onStoreItem(item.id, qty)}
                          className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 border border-slate-600/60 text-[10px] font-mono font-bold cursor-pointer"
                        >
                          All
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* RIGHT: Storage Container Slots */}
          <div className="flex flex-col min-h-0 bg-[#0b0f14]">
            <div className="px-4 py-2.5 border-b border-slate-800/90 flex flex-wrap items-center justify-between gap-2 bg-[#12171e]">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-400" />
                <span className="text-xs font-bold font-['Chakra_Petch'] uppercase tracking-wider text-[#fdf0d5]">
                  Container Slots ({usedSlots} / {capacity})
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={onQuickStack}
                  title="Move matching backpack stacks into this container"
                  className="px-2.5 py-1 rounded-md bg-amber-500 hover:bg-amber-400 text-black text-[11px] font-bold font-['Chakra_Petch'] uppercase tracking-wide cursor-pointer transition-colors"
                >
                  Quick Stack
                </button>
                <button
                  disabled={usedSlots === 0}
                  onClick={onTakeAll}
                  className="px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-stone-100 border border-slate-600/70 text-[11px] font-bold font-['Chakra_Petch'] uppercase tracking-wide cursor-pointer transition-colors"
                >
                  Take All
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3 grid grid-cols-1 sm:grid-cols-2 gap-2 auto-rows-max paleo-scrollbar">
              {occupiedEntries.map(({ id, qty, meta }) => (
                <div
                  key={id}
                  onClick={() => onTakeItem(id, 1)}
                  className="flex flex-col justify-between gap-1.5 px-3 py-2.5 rounded-lg bg-[#161e27] hover:bg-[#1c2632] border border-amber-500/35 cursor-pointer transition-colors"
                >
                  <div className="flex items-center justify-between gap-2 min-w-0">
                    <span className="text-xs font-semibold text-stone-100 truncate">
                      {meta.label}
                    </span>
                    <span className="font-mono text-xs font-bold text-amber-300 tabular-nums shrink-0">
                      ×{qty}
                    </span>
                  </div>
                  <div
                    className="flex items-center justify-between gap-1.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <span
                      className={`text-[9px] font-mono uppercase px-1.5 py-0.5 rounded border ${
                        CATEGORY_BADGE[meta.category]
                      }`}
                    >
                      {meta.category}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => onTakeItem(id, 1)}
                        className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-stone-200 border border-slate-600/60 text-[10px] font-mono cursor-pointer"
                      >
                        <ArrowLeft className="w-2.5 h-2.5 inline" /> 1
                      </button>
                      <button
                        onClick={() => onTakeItem(id, qty)}
                        className="px-2 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/35 text-amber-200 border border-amber-500/35 text-[10px] font-mono font-bold cursor-pointer"
                      >
                        All
                      </button>
                    </div>
                  </div>
                </div>
              ))}

              {Array.from({ length: emptySlotsCount }).map((_, idx) => (
                <div
                  key={`empty_${idx}`}
                  className="h-[58px] rounded-lg border border-dashed border-slate-800 bg-[#0e1319]/60 flex items-center justify-center text-[10px] font-mono text-slate-600"
                >
                  Empty Slot {usedSlots + idx + 1}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-6 py-2.5 border-t border-slate-800 bg-[#12171e] flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
          <span>
            Click any item to transfer 1, or use <span className="text-amber-300 font-mono">Quick Stack</span> /{' '}
            <span className="text-amber-300 font-mono">Take All</span>. Synced with CloudSave.
          </span>
          <span className="font-mono text-amber-300">[Esc] Close Storage</span>
        </div>
      </div>
    </div>
  );
};
