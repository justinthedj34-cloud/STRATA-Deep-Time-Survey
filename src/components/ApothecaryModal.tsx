import React from 'react';
import {
  X,
  FlaskConical,
  Sparkles,
  Package,
  HeartPulse,
  Shield,
  Flame,
  Zap,
  Sprout,
} from 'lucide-react';
import type { RemedyId } from '../engine/SurvivalSystem';
import { APOTHECARY_RECIPES, type ApothecaryRecipeDef } from '../engine/SurvivalSystem';

interface ApothecaryModalProps {
  isOpen: boolean;
  insideBioDome: boolean;
  nearbyChestCount: number;
  combinedCounts: Record<string, number>;
  inventoryCounts: Record<string, number>;
  ownedRemedies: Record<RemedyId, number>;
  onBrew: (remedyId: RemedyId) => void;
  onUseRemedy: (remedyId: RemedyId) => void;
  onClose: () => void;
}

const REMEDY_ICONS: Record<RemedyId, React.ComponentType<{ className?: string }>> = {
  amber_herb_poultice: HeartPulse,
  scorpion_antivenom: Shield,
  spiced_hearth_broth: Flame,
  ginkgo_focus_tonic: Zap,
};

const REMEDY_ACCENTS: Record<RemedyId, string> = {
  amber_herb_poultice: 'border-rose-400/35 bg-rose-500/10 text-rose-200',
  scorpion_antivenom: 'border-emerald-400/35 bg-emerald-500/10 text-emerald-200',
  spiced_hearth_broth: 'border-amber-400/35 bg-amber-500/10 text-amber-200',
  ginkgo_focus_tonic: 'border-cyan-400/35 bg-cyan-500/10 text-cyan-200',
};

const INGREDIENT_LABELS: Record<string, string> = {
  herbs_or_flora: 'Herbs / Prehistoric Flowers',
  amber_resin: 'Amber Resin / Quartz',
  venom_gland: 'Venom Gland / Chitin',
  water: 'Clean Water',
  cooked_meat: 'Cooked Meat / Pemmican',
  ginkgo_seeds: 'Ginkgo Nuts / Seeds',
};

export const ApothecaryModal: React.FC<ApothecaryModalProps> = ({
  isOpen,
  insideBioDome,
  nearbyChestCount,
  combinedCounts,
  inventoryCounts,
  ownedRemedies,
  onBrew,
  onUseRemedy,
  onClose,
}) => {
  if (!isOpen) return null;

  const canAfford = (recipe: ApothecaryRecipeDef): boolean =>
    recipe.ingredients.every((ing) => (combinedCounts[ing.poolKey] || 0) >= ing.amount);

  return (
    <div
      className="fixed inset-0 z-[115] flex items-center justify-center bg-black/75 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden rounded-2xl border border-emerald-500/30 bg-[#0c1216] text-stone-100 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-400/35 bg-emerald-500/15 text-emerald-300">
              <FlaskConical className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold tracking-wide text-emerald-100">
                Bio-Dome Apothecary Mortar
              </h2>
              <p className="text-xs text-stone-400">
                Brew prehistoric field remedies & tactical tonics · Press{' '}
                <span className="font-mono text-amber-300">[Q]</span> in the field for Smart Quick-Med
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-stone-400 transition hover:bg-white/15 hover:text-white"
            aria-label="Close apothecary"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Synergy & Smart Storage Banner */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#080d10] px-6 py-2.5 text-xs">
          <div className="flex items-center gap-2">
            {insideBioDome ? (
              <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-1 font-semibold text-emerald-200">
                <Sprout className="h-3.5 w-3.5 text-emerald-300" />
                Bio-Dome Greenhouse Synergy Active: 35% Chance for +1 Bonus Remedy
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-white/5 px-2.5 py-1 text-stone-400">
                <Sparkles className="h-3.5 w-3.5 text-stone-500" />
                Place inside a Bio-Dome Greenhouse for +35% bonus brew yield & 2x farm growth
              </span>
            )}
          </div>
          <div className="inline-flex items-center gap-1.5 rounded-md border border-amber-400/30 bg-amber-500/10 px-2.5 py-1 text-amber-200">
            <Package className="h-3.5 w-3.5 text-amber-300" />
            {nearbyChestCount > 0
              ? `Inventory + ${nearbyChestCount} Nearby Base Chest${nearbyChestCount > 1 ? 's' : ''}`
              : 'Using Backpack Inventory'}
          </div>
        </div>

        {/* Recipe Grid */}
        <div className="grid grid-cols-1 gap-3.5 overflow-y-auto p-6 md:grid-cols-2">
          {APOTHECARY_RECIPES.map((recipe) => {
            const Icon = REMEDY_ICONS[recipe.id];
            const owned = ownedRemedies[recipe.id] || 0;
            const affordable = canAfford(recipe);

            return (
              <div
                key={recipe.id}
                className="flex flex-col justify-between rounded-xl border border-white/10 bg-[#11181f] p-4"
              >
                <div>
                  <div className="mb-2 flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${REMEDY_ACCENTS[recipe.id]}`}
                      >
                        <Icon className="h-4.5 w-4.5" />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-stone-100">{recipe.name}</h3>
                        <span className="text-[11px] font-medium text-emerald-300/90">
                          {recipe.effectSummary}
                        </span>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-md border border-white/10 bg-black/40 px-2 py-0.5 font-mono text-xs text-stone-200">
                      x{owned}
                    </span>
                  </div>

                  <p className="mb-3 text-xs leading-relaxed text-stone-400">
                    {recipe.description}
                  </p>

                  {/* Ingredients */}
                  <div className="mb-4 space-y-1.5 rounded-lg border border-white/5 bg-black/30 p-2.5">
                    {recipe.ingredients.map((ing) => {
                      const totalAvail = combinedCounts[ing.poolKey] || 0;
                      const invAvail = inventoryCounts[ing.poolKey] || 0;
                      const chestAvail = Math.max(0, totalAvail - invAvail);
                      const ok = totalAvail >= ing.amount;
                      return (
                        <div
                          key={ing.poolKey}
                          className="flex items-center justify-between text-[11px]"
                        >
                          <span className="text-stone-300">
                            {INGREDIENT_LABELS[ing.poolKey] || ing.label}
                          </span>
                          <span
                            className={`font-mono font-semibold ${
                              ok ? 'text-emerald-300' : 'text-rose-400'
                            }`}
                          >
                            {totalAvail}/{ing.amount}
                            {chestAvail > 0 && (
                              <span className="ml-1 text-[10px] text-amber-300/85">
                                ({chestAvail} chest)
                              </span>
                            )}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={!affordable}
                    onClick={() => onBrew(recipe.id)}
                    className="flex-1 rounded-lg border border-emerald-400/40 bg-emerald-500/20 px-3 py-2 text-xs font-bold tracking-wider text-emerald-100 uppercase transition hover:bg-emerald-500/30 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Brew Remedy
                  </button>
                  <button
                    type="button"
                    disabled={owned <= 0}
                    onClick={() => onUseRemedy(recipe.id)}
                    className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-stone-200 transition hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-35"
                  >
                    Use Now
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
