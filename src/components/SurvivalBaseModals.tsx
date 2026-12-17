import React from 'react';
import {
  X,
  Flame,
  Droplets,
  Moon,
  Package,
  Truck,
  Sparkles,
  Keyboard,
  ArrowRight,
  ArrowLeft,
  Wrench,
  Utensils,
} from 'lucide-react';
import {
  CampfireRecipeId,
  STORAGE_ITEM_CATALOG,
  StorageItemId,
  SurvivalFoodId,
  SurvivalSnapshot,
  TrophySpecimenId,
} from '../engine/SurvivalSystem';

// =========================================================================
// 1. PERSISTENT STORAGE CHEST & VEHICLE CARGO TRUNK MODAL
// =========================================================================
export interface ContainerModalProps {
  isOpen: boolean;
  mode: 'chest' | 'trunk';
  onClose: () => void;
  vehicleName?: string;
  vehicleDurability?: number;
  onRepairVehicle?: () => void;
  playerQtys: Record<StorageItemId, number>;
  containerQtys: Record<StorageItemId, number>;
  onTransfer: (item: StorageItemId, direction: 'store' | 'take', amount: number) => void;
}

export const ContainerTransferModal: React.FC<ContainerModalProps> = ({
  isOpen,
  mode,
  onClose,
  vehicleName,
  vehicleDurability,
  onRepairVehicle,
  playerQtys,
  containerQtys,
  onTransfer,
}) => {
  if (!isOpen) return null;
  const isTrunk = mode === 'trunk';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/75">
      <div className="w-full max-w-3xl max-h-[90vh] sm:max-h-[82vh] bg-[#131518] border border-amber-500/35 rounded-xl flex flex-col overflow-hidden shadow-2xl font-['Inter']">
        <div className="flex items-center justify-between gap-2 px-3 sm:px-5 py-3.5 border-b border-stone-800 bg-[#181b1f]">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-amber-500/15 text-amber-300 border border-amber-500/30">
              {isTrunk ? <Truck className="w-4 h-4" /> : <Package className="w-4 h-4" />}
            </div>
            <div>
              <h2 className="text-sm font-bold tracking-wider uppercase text-amber-100 font-['Chakra_Petch']">
                {isTrunk ? `${vehicleName ?? 'Expedition Vehicle'} · Cargo Trunk` : 'Research Storage Chest (Persistent)'}
              </h2>
              <p className="text-[11px] text-stone-400">
                {isTrunk
                  ? 'Stow field timber, stone, darts & rations for long continental crossings'
                  : 'Items persist automatically across sessions & region expeditions'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-stone-400 hover:text-white rounded-lg hover:bg-stone-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {isTrunk && typeof vehicleDurability === 'number' && (
          <div className="px-5 py-2.5 bg-[#0f1215] border-b border-stone-800 flex items-center justify-between gap-4 text-xs">
            <div className="flex items-center gap-3 flex-1">
              <span className="font-mono text-stone-400 uppercase text-[10px]">Hull / Chassis</span>
              <div className="flex-1 max-w-xs h-2 bg-stone-800 rounded overflow-hidden">
                <div
                  className="h-full bg-emerald-400 transition-all"
                  style={{ width: `${Math.max(0, Math.min(100, vehicleDurability))}%` }}
                />
              </div>
              <span className="font-mono font-bold text-emerald-300">{Math.round(vehicleDurability)}%</span>
            </div>
            {onRepairVehicle && vehicleDurability < 100 && (
              <button
                onClick={onRepairVehicle}
                className="px-3 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-black font-bold text-[11px] flex items-center gap-1.5 cursor-pointer"
              >
                <Wrench className="w-3.5 h-3.5" /> Repair on Pad
              </button>
            )}
          </div>
        )}

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3 sm:p-4 pb-10 grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {STORAGE_ITEM_CATALOG.map((item) => {
            const pQty = playerQtys[item.id] ?? 0;
            const cQty = containerQtys[item.id] ?? 0;
            return (
              <div
                key={item.id}
                className="px-3 py-2 rounded-lg bg-[#191d22] border border-stone-800/90 flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-stone-100 truncate">{item.label}</div>
                  <div className="text-[10px] font-mono text-stone-400">
                    Pack: <span className="text-amber-300 font-bold">{pQty}</span> ·{' '}
                    {isTrunk ? 'Trunk' : 'Chest'}: <span className="text-cyan-300 font-bold">{cQty}</span>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    disabled={pQty <= 0}
                    onClick={() => onTransfer(item.id, 'store', 1)}
                    className={`px-2 py-1 rounded text-[10px] font-mono font-bold flex items-center gap-0.5 ${
                      pQty > 0
                        ? 'bg-amber-500/20 hover:bg-amber-500/35 text-amber-200 border border-amber-500/40 cursor-pointer'
                        : 'bg-stone-800/40 text-stone-600 cursor-not-allowed'
                    }`}
                    title="Store 1"
                  >
                    +1 <ArrowRight className="w-3 h-3" />
                  </button>
                  <button
                    disabled={cQty <= 0}
                    onClick={() => onTransfer(item.id, 'take', 1)}
                    className={`px-2 py-1 rounded text-[10px] font-mono font-bold flex items-center gap-0.5 ${
                      cQty > 0
                        ? 'bg-cyan-500/20 hover:bg-cyan-500/35 text-cyan-200 border border-cyan-500/40 cursor-pointer'
                        : 'bg-stone-800/40 text-stone-600 cursor-not-allowed'
                    }`}
                    title="Take 1"
                  >
                    <ArrowLeft className="w-3 h-3" /> 1
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="px-3 sm:px-5 py-2.5 border-t border-stone-800 bg-[#15181c] flex flex-wrap items-center justify-between gap-2 text-[11px] text-stone-400">
          <span>Click +1 / 1 to move gear between your field pack and {isTrunk ? 'vehicle trunk' : 'storage chest'}.</span>
          <span className="font-mono text-amber-300">[ESC] Close</span>
        </div>
      </div>
    </div>
  );
};

// =========================================================================
// 2. CAMPFIRE COOKING, DESALINATION & STORM-SKIP MODAL
// =========================================================================
export interface CampfireModalProps {
  isOpen: boolean;
  onClose: () => void;
  survival: SurvivalSnapshot;
  onCook: (kind: CampfireRecipeId) => void;
  onEat: (kind: SurvivalFoodId) => void;
  onDesalinate: () => void;
  onRestSkipStorm: () => void;
}

export const CampfireSurvivalModal: React.FC<CampfireModalProps> = ({
  isOpen,
  onClose,
  survival,
  onCook,
  onEat,
  onDesalinate,
  onRestSkipStorm,
}) => {
  if (!isOpen) return null;

  const f = survival.foods;
  const rawKernelSum = (f.bunyaNuts ?? 0) + (f.ginkgoSeeds ?? 0) + (f.cycadSeeds ?? 0) + (f.waterLilyTubers ?? 0);
  const fruitSum = (f.lovelleaBerries ?? 0) + (f.podocarpArils ?? 0) + (f.wildFigsDates ?? 0) + (f.tropicalFruits ?? 0);
  const teaFruitSum = (f.polarBerries ?? 0) + (f.lovelleaBerries ?? 0) + (f.podocarpArils ?? 0);
  const tropicalSum = (f.coconuts ?? 0) + (f.tropicalFruits ?? 0) + (f.wildFigsDates ?? 0);
  const ginkgoNutSum = (f.ginkgoNuts ?? 0) + (f.ginkgoSeeds ?? 0);
  const stewHeartSum = (f.cycadHeart ?? 0) + (f.lotusRoot ?? 0);
  const herbsSum = f.fernShoots ?? 0;
  const preFishSpecSum =
    (f.fishMetaceratodus ?? 0) +
    (f.fishBelonostomus ?? 0) +
    (f.fishFlindersichthys ?? 0) +
    (f.fishKoonwarria ?? 0);
  const preFishRawSum = preFishSpecSum + (f.rawFish ?? 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/75">
      <div className="w-full max-w-2xl max-h-[92vh] sm:max-h-[86vh] bg-[#151210] border border-orange-500/40 rounded-xl flex flex-col overflow-hidden shadow-2xl font-['Inter']">
        <div className="flex items-center justify-between gap-2 px-3 sm:px-5 py-3.5 border-b border-stone-800 bg-[#1c1612]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-lg bg-orange-500/20 text-orange-300 border border-orange-500/35 shrink-0">
              <Flame className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold uppercase tracking-wider text-orange-100 font-['Chakra_Petch'] truncate">
                Hearth Campfire · Field Kitchen &amp; Tea Kettle
              </h2>
              <p className="text-[11px] text-stone-400 truncate">
                Cook Farm-to-Pot Cretaceous stews, roast Ginkgo nuts, brew tonics &amp; desalinate water
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-stone-400 hover:text-white rounded-lg hover:bg-stone-800 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3 sm:p-4 pb-10 space-y-4 flex-1 min-h-0 overflow-y-auto overscroll-contain paleo-scrollbar">
          {(survival.warmthTeaBuffSec > 0 || survival.coolRefresherBuffSec > 0 || (survival.staminaStewBuffSec ?? 0) > 0) && (
            <div className="flex flex-wrap gap-2 text-[11px] font-mono">
              {survival.warmthTeaBuffSec > 0 && (
                <span className="px-2.5 py-1 rounded bg-orange-500/20 border border-orange-400/45 text-orange-200">
                  Warmth Tonic Active · Cold Resist ({Math.ceil(survival.warmthTeaBuffSec)}s)
                </span>
              )}
              {(survival.staminaStewBuffSec ?? 0) > 0 && (
                <span className="px-2.5 py-1 rounded bg-emerald-500/20 border border-emerald-400/45 text-emerald-200">
                  Gondwana Stew Active · +45% Stamina Regen ({Math.ceil(survival.staminaStewBuffSec ?? 0)}s)
                </span>
              )}
              {survival.coolRefresherBuffSec > 0 && (
                <span className="px-2.5 py-1 rounded bg-cyan-500/20 border border-cyan-400/45 text-cyan-200">
                  Tropical Refresher Active · Cooling Boost ({Math.ceil(survival.coolRefresherBuffSec)}s)
                </span>
              )}
            </div>
          )}

          {/* Specialty Paleo Recipes */}
          <div>
            <div className="text-[10px] font-mono uppercase tracking-wider text-amber-300 mb-2 flex items-center gap-1.5">
              <Utensils className="w-3.5 h-3.5" /> Farm-to-Pot &amp; Prehistoric Campfire Recipes
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {[
                {
                  kind: 'roasted_ginkgo_nuts' as CampfireRecipeId,
                  label: 'Roasted Ginkgo Nuts',
                  detail: '+34 FOOD · +12 HP · Stamina boost (1 Ginkgo Nuts)',
                  ready: ginkgoNutSum > 0,
                  have: `Ginkgo Nuts: ${ginkgoNutSum}`,
                },
                {
                  kind: 'gondwana_harvest_stew' as CampfireRecipeId,
                  label: 'Gondwana Harvest Stew',
                  detail: '+62 FOOD · +26 H₂O · +30 HP · 180s Stamina Buff',
                  ready: (f.cycadHeart ?? 0) > 0 && (f.lotusRoot ?? 0) > 0 && herbsSum > 0,
                  have: `Cycad Heart: ${f.cycadHeart ?? 0} · Lotus: ${f.lotusRoot ?? 0} · Herbs: ${herbsSum} (or ${stewHeartSum} roots)`,
                },
                {
                  kind: 'spiced_podocarp_tonic' as CampfireRecipeId,
                  label: 'Spiced Podocarp Tonic',
                  detail: '+38 H₂O · +22 FOOD · 210s Polar Warmth Resist',
                  ready: ((f.podocarpArils ?? 0) > 0 || (f.lovelleaBerries ?? 0) > 0) && herbsSum > 0,
                  have: `Berries/Arils: ${(f.podocarpArils ?? 0) + (f.lovelleaBerries ?? 0)} · Herbs: ${herbsSum}`,
                },
                {
                  kind: 'roast_nuts_tubers' as CampfireRecipeId,
                  label: 'Roast Bunya / Ginkgo / Cycad / Tubers',
                  detail: '+35 FOOD + Stamina (detoxifies raw seeds)',
                  ready: rawKernelSum > 0,
                  have: `Kernels/Tubers: ${rawKernelSum}`,
                },
                {
                  kind: 'fish_fruit_glaze' as CampfireRecipeId,
                  label: 'Seared Fish & Fruit Glaze',
                  detail: '+55 FOOD · +25 HP (1 Fish + 1 Fruit/Aril)',
                  ready: (preFishRawSum + (f.cookedFish ?? 0)) > 0 && fruitSum > 0,
                  have: `Fish: ${preFishRawSum + (f.cookedFish ?? 0)} · Fruit: ${fruitSum}`,
                },
                {
                  kind: 'billabong_fish_chowder' as CampfireRecipeId,
                  label: 'Winton Billabong Fish Chowder',
                  detail: '+60 FOOD · +30 H₂O · +180s Warmth (1 Fish + Lotus/Tuber + Herbs + H₂O)',
                  ready:
                    preFishRawSum > 0 &&
                    ((f.lotusRoot ?? 0) > 0 || (f.waterLilyTubers ?? 0) > 0) &&
                    ((f.fernShoots ?? 0) > 0 || (f.lovelleaBerries ?? 0) > 0),
                  have: `Fish: ${preFishRawSum} · Lotus/Tuber: ${(f.lotusRoot ?? 0) + (f.waterLilyTubers ?? 0)} · Herbs: ${(f.fernShoots ?? 0) + (f.lovelleaBerries ?? 0)}`,
                },
                {
                  kind: 'smoked_flindersichthys' as CampfireRecipeId,
                  label: 'Smoked Flindersichthys Fillet',
                  detail: '+55 FOOD · +35 Stamina · +18 HP (1 Fish + Herbs + 1 Stick)',
                  ready:
                    preFishRawSum > 0 &&
                    ((f.fernShoots ?? 0) > 0 || (f.lovelleaBerries ?? 0) > 0),
                  have: `Fish: ${preFishRawSum} · Herbs: ${(f.fernShoots ?? 0) + (f.lovelleaBerries ?? 0)}`,
                },
                {
                  kind: 'ginkgo_polar_fish_roast' as CampfireRecipeId,
                  label: 'Ginkgo-Glazed Polar Fish Roast',
                  detail: '+52 FOOD · +25 HP · +150s Cold Resist (1 Fish + Ginkgo + Herbs)',
                  ready:
                    preFishRawSum > 0 &&
                    ginkgoNutSum > 0 &&
                    ((f.fernShoots ?? 0) > 0 || (f.lovelleaBerries ?? 0) > 0),
                  have: `Fish: ${preFishRawSum} · Ginkgo: ${ginkgoNutSum} · Herbs: ${(f.fernShoots ?? 0) + (f.lovelleaBerries ?? 0)}`,
                },
                {
                  kind: 'skewered_fish' as CampfireRecipeId,
                  label: 'Flame-Skewered Prehistoric Fish',
                  detail: '+42 FOOD · +15 HP (1 Prehistoric Fish + 1 Stick)',
                  ready: preFishSpecSum > 0,
                  have: `Prehistoric Catch: ${preFishSpecSum}`,
                },
                {
                  kind: 'polar_berry_tea' as CampfireRecipeId,
                  label: 'Warming Polar Berry Tea',
                  detail: '+30 H₂O · 180s Polar Cold Resistance',
                  ready: teaFruitSum > 0,
                  have: `Berries/Arils: ${teaFruitSum}`,
                },
                {
                  kind: 'tropical_refresher' as CampfireRecipeId,
                  label: 'Chilled Coconut / Tropical Refresher',
                  detail: '+34 H₂O · Heat Relief & Stamina Boost',
                  ready: tropicalSum > 0,
                  have: `Coconuts/Tropical: ${tropicalSum}`,
                },
                {
                  kind: 'algal_ration' as CampfireRecipeId,
                  label: 'Campfire Algal Field Rations',
                  detail: '+38 FOOD · +12 H₂O (Always cookable from shore algae/shoots)',
                  ready: true,
                  have: `Rations in pack: ${f.algalRation ?? 0}`,
                },
              ].map((rec) => (
                <div
                  key={rec.kind}
                  className="p-2.5 rounded-lg bg-[#1c1713] border border-stone-800 flex flex-col justify-between gap-2"
                >
                  <div>
                    <div className="text-xs font-bold text-amber-100">{rec.label}</div>
                    <div className="text-[10px] text-stone-400">{rec.detail}</div>
                    <div className="text-[10px] font-mono text-amber-300/85 mt-0.5">{rec.have}</div>
                  </div>
                  <button
                    disabled={!rec.ready}
                    onClick={() => onCook(rec.kind)}
                    className={`w-full py-1.5 rounded text-[11px] font-bold font-['Chakra_Petch'] ${
                      rec.ready
                        ? 'bg-amber-500 hover:bg-amber-400 text-black cursor-pointer'
                        : 'bg-stone-800/60 text-stone-600 cursor-not-allowed'
                    }`}
                  >
                    Craft Recipe
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Standard & Prime Roast Raw Catch */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {[
              { kind: 'prime_meat' as CampfireRecipeId, label: 'Prime Meat (+48 HP)', raw: f.primeMeat ?? 0, cooked: f.cookedPrimeMeat ?? 0 },
              { kind: 'marine_fillet' as CampfireRecipeId, label: 'Marine Fillet (+34 HP)', raw: f.marineFillet ?? 0, cooked: f.cookedMarineFillet ?? 0 },
              { kind: 'meat' as CampfireRecipeId, label: 'Raw Meat (+32 HP)', raw: f.rawMeat, cooked: f.cookedMeat },
              { kind: 'fish' as CampfireRecipeId, label: 'Shelf / Prehistoric Fish', raw: preFishRawSum, cooked: f.cookedFish },
              { kind: 'clams' as CampfireRecipeId, label: 'Clams', raw: f.rawClams, cooked: f.cookedClams },
            ].map((row) => (
              <div key={row.kind} className="p-2 rounded-lg bg-[#1b1613] border border-stone-800 flex flex-col justify-between gap-1.5">
                <div>
                  <div className="text-xs font-bold text-stone-100">{row.label}</div>
                  <div className="text-[10px] font-mono text-stone-400">
                    Raw: <span className="text-amber-300">{row.raw}</span> · Cooked:{' '}
                    <span className="text-emerald-300">{row.cooked}</span>
                  </div>
                </div>
                <button
                  disabled={row.raw <= 0}
                  onClick={() => onCook(row.kind)}
                  className={`w-full py-1 rounded text-[11px] font-bold font-['Chakra_Petch'] ${
                    row.raw > 0
                      ? 'bg-orange-500 hover:bg-orange-400 text-black cursor-pointer'
                      : 'bg-stone-800/60 text-stone-600 cursor-not-allowed'
                  }`}
                >
                  Roast (+1)
                </button>
              </div>
            ))}
          </div>

          {/* Eat / Drink Ready Rations & Foraged Fruits */}
          <div>
            <div className="text-[10px] font-mono uppercase tracking-wider text-emerald-300 mb-1.5">
              Eat Meals, Brews &amp; Prehistoric Forage
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['cookedPrimeMeat', 'Seared Prime Cut (+48 HP)', f.cookedPrimeMeat ?? 0, false],
                  ['cookedMarineFillet', 'Charred Marine Fillet (+34 HP)', f.cookedMarineFillet ?? 0, false],
                  ['billabongFishChowder', 'Winton Fish Chowder', f.billabongFishChowder ?? 0, false],
                  ['smokedFlindersichthys', 'Smoked Flindersichthys', f.smokedFlindersichthys ?? 0, false],
                  ['ginkgoPolarFishRoast', 'Ginkgo Polar Fish Roast', f.ginkgoPolarFishRoast ?? 0, false],
                  ['skeweredFish', 'Skewered Fish', f.skeweredFish ?? 0, false],
                  ['gondwanaHarvestStew', 'Gondwana Stew (+Stamina)', f.gondwanaHarvestStew ?? 0, false],
                  ['spicedPodocarpTonic', 'Spiced Podocarp Tonic', f.spicedPodocarpTonic ?? 0, false],
                  ['roastedGinkgoNuts', 'Roasted Ginkgo Nuts', f.roastedGinkgoNuts ?? 0, false],
                  ['glazedFishPlatter', 'Glazed Fish', f.glazedFishPlatter, false],
                  ['roastedKernelMix', 'Roasted Kernels', f.roastedKernelMix, false],
                  ['polarBerryTea', 'Polar Berry Tea', f.polarBerryTea, false],
                  ['tropicalRefresher', 'Tropical Refresher', f.tropicalRefresher, false],
                  ['cookedFish', 'Grilled Fish', f.cookedFish, false],
                  ['algalRation', 'Algal Rations', f.algalRation ?? 0, false],
                  ['cookedClams', 'Roasted Clams', f.cookedClams, false],
                  ['cookedMeat', 'Seared Steak (+32 HP)', f.cookedMeat, false],
                  ['ginkgoNuts', 'Ginkgo Nuts', f.ginkgoNuts ?? 0, false],
                  ['cycadHeart', 'Cycad Heart', f.cycadHeart ?? 0, false],
                  ['lotusRoot', 'Lotus Root', f.lotusRoot ?? 0, false],
                  ['lovelleaBerries', 'Lovellea Berries', f.lovelleaBerries, false],
                  ['podocarpArils', 'Podocarp Arils', f.podocarpArils, false],
                  ['bunyaNuts', 'Bunya-Nuts', f.bunyaNuts, false],
                  ['fernShoots', 'Fiddleheads / Herbs', f.fernShoots, false],
                  ['polarBerries', 'Polar Berries', f.polarBerries, false],
                  ['wildFigsDates', 'Figs & Dates', f.wildFigsDates, false],
                  ['coconuts', 'Split Coconut (+25 H₂O)', f.coconuts, false],
                  ['tropicalFruits', 'Papaya/Guava', f.tropicalFruits, false],
                  ['waterLilyTubers', 'Water-Lily Tubers', f.waterLilyTubers, false],
                  ['ginkgoSeeds', 'Ginkgo (Bitter Raw!)', f.ginkgoSeeds, true],
                  ['cycadSeeds', 'Cycad (Toxic Raw!)', f.cycadSeeds, true],
                ] as [SurvivalFoodId, string, number, boolean][]
              )
                .filter(([, , count]) => count > 0)
                .map(([id, label, count, warn]) => (
                  <button
                    key={id}
                    onClick={() => onEat(id)}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-mono border cursor-pointer ${
                      warn
                        ? 'bg-rose-950/60 hover:bg-rose-900/70 text-rose-200 border-rose-500/45'
                        : 'bg-emerald-950/60 hover:bg-emerald-900/70 text-emerald-200 border-emerald-500/40'
                    }`}
                  >
                    {label} ({count})
                  </button>
                ))}
            </div>
          </div>

          {/* Desalinate Water & Rest / Skip Storm */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            <button
              onClick={onDesalinate}
              className="p-3 rounded-lg bg-cyan-950/60 hover:bg-cyan-900/70 border border-cyan-500/40 text-left flex items-center gap-2.5 cursor-pointer"
            >
              <Droplets className="w-5 h-5 text-cyan-300 shrink-0" />
              <div>
                <div className="text-xs font-bold text-cyan-100">Boil &amp; Desalinate Water</div>
                <div className="text-[10px] text-cyan-300/80">+45% H₂O &amp; Refills Canteen (3/3)</div>
              </div>
            </button>
            <button
              onClick={() => {
                onRestSkipStorm();
                onClose();
              }}
              className="p-3 rounded-lg bg-amber-950/60 hover:bg-amber-900/70 border border-amber-500/40 text-left flex items-center gap-2.5 cursor-pointer"
            >
              <Moon className="w-5 h-5 text-amber-300 shrink-0" />
              <div>
                <div className="text-xs font-bold text-amber-100">Rest &amp; Skip Storm / Night</div>
                <div className="text-[10px] text-amber-300/80">Restores HP, Warmth &amp; advances to Dawn</div>
              </div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// =========================================================================
// 3. FOSSIL TROPHY PEDESTAL DISPLAY MODAL (VISIBLE 3D BOXGEOMETRY TROPHIES)
// =========================================================================
export interface TrophyModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentTrophy: TrophySpecimenId | null;
  trophies: Record<TrophySpecimenId, number>;
  onSelectTrophy: (trophyId: TrophySpecimenId | null) => void;
}

const TROPHY_ITEMS: Array<{ id: TrophySpecimenId; title: string; origin: string; color: string }> = [
  { id: 'opal', title: 'Coober Pedy Precious Opal', origin: 'South Australia · Bulldog Shale', color: 'text-teal-300' },
  { id: 'glendonite', title: 'Polar Glendonite Star Cluster', origin: 'South Australia · Cold Eromanga Sea', color: 'text-amber-300' },
  { id: 'chimbuites', title: 'Chimbuites Giant Ammonite', origin: 'Papua New Guinea · Ieru/Chim Reef', color: 'text-orange-300' },
  { id: 'quartz', title: 'Petrified Quartz Crystal', origin: 'Cretaceous Australia · Volcanic Ridge', color: 'text-slate-200' },
];

export const TrophyPedestalModal: React.FC<TrophyModalProps> = ({
  isOpen,
  onClose,
  currentTrophy,
  trophies,
  onSelectTrophy,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75">
      <div className="w-full max-w-lg bg-[#141518] border border-teal-500/40 rounded-xl overflow-hidden shadow-2xl font-['Inter']">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-stone-800 bg-[#181b20]">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-4 h-4 text-teal-300" />
            <h2 className="text-sm font-bold uppercase tracking-wider text-teal-100 font-['Chakra_Petch']">
              Fossil Trophy Pedestal · 3D Museum Display
            </h2>
          </div>
          <button onClick={onClose} className="p-1.5 text-stone-400 hover:text-white rounded-lg cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-2.5">
          {TROPHY_ITEMS.map((t) => {
            const count = trophies[t.id] ?? 0;
            const isMounted = currentTrophy === t.id;
            const canMount = count > 0 || isMounted;
            return (
              <div
                key={t.id}
                className={`p-3 rounded-lg border flex items-center justify-between gap-3 ${
                  isMounted
                    ? 'bg-teal-950/50 border-teal-400/60'
                    : 'bg-[#1a1e24] border-stone-800'
                }`}
              >
                <div>
                  <div className={`text-xs font-bold ${t.color}`}>{t.title}</div>
                  <div className="text-[10px] text-stone-400">{t.origin}</div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono text-stone-300">Owned: {count}</span>
                  <button
                    disabled={!canMount}
                    onClick={() => {
                      onSelectTrophy(isMounted ? null : t.id);
                      onClose();
                    }}
                    className={`px-3 py-1.5 rounded text-[11px] font-bold font-['Chakra_Petch'] ${
                      isMounted
                        ? 'bg-stone-700 hover:bg-stone-600 text-white cursor-pointer'
                        : canMount
                          ? 'bg-teal-500 hover:bg-teal-400 text-black cursor-pointer'
                          : 'bg-stone-800/50 text-stone-600 cursor-not-allowed'
                    }`}
                  >
                    {isMounted ? 'Clear' : 'Mount 3D'}
                  </button>
                </div>
              </div>
            );
          })}
          <p className="text-[11px] text-stone-400 pt-1">
            Excavate Coober Pedy, Wahgi/Ieru PNG, or Whitsunday outcrops with your Rock Hammer [1] to collect 3D museum trophies!
          </p>
        </div>
      </div>
    </div>
  );
};

// =========================================================================
// 4. [F1] COMPACT QUICK-CONTROLS & SURVIVAL GUIDE OVERLAY
// =========================================================================
export interface ControlsGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const CONTROL_GROUPS: Array<{ title: string; rows: Array<[string, string]> }> = [
  {
    title: 'Exploration, Tools & Combat',
    rows: [
      ['WASD / Shift', 'Move & Sprint (Swim / Dive in water)'],
      ['1 – 6', 'Rock Hammer · Axe · Spears · Bow · Tranq Rifle · Scanner'],
      ['Left / Right Click', 'Use Tool / Shoot · Scope Aim / Hold Bio-Scanner'],
      ['E', 'Interact · Forage Bunya-Nuts/Clams · Drink River · Board Skiff'],
      ['F / U', 'Toggle Resin Torch [F] · Sip Freshwater Canteen [U]'],
    ],
  },
  {
    title: 'Easy Build Mode & Base Stations',
    rows: [
      ['B', 'Toggle Easy Build Mode (25 Pieces + Pontoons & Stations)'],
      ['T / R / Z', 'Cycle Material Tier [T] · Rotate 90° [R] · Undo Last [Z]'],
      ['Q / Scroll', 'Switch Building Piece (Timber · Stone/Basalt · Lab Steel)'],
      ['Left / Right Click', 'Place Piece · Demolish Aimed Piece (Full Refund)'],
      ['Sheltered Cot', 'Place a Cot under Roof/Walls -> Fast-Travel Outpost on [M]'],
    ],
  },
  {
    title: 'Vehicles, Maps & Survival',
    rows: [
      ['V / Space', 'Mount/Exit Vehicle · Drop/Raise Motor Skiff Dive Anchor'],
      ['I', 'Open Vehicle Cargo Trunk (near Vehicle or Garage Pad)'],
      ['M / G / Q / C', 'Survey Map · Field Guide · Quests · Survival Crafting'],
      ['H / F1', 'Toggle Clean Photo Mode HUD · Toggle This Controls Guide'],
    ],
  },
];

export const ControlsGuideModal: React.FC<ControlsGuideModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/75">
      <div className="w-full max-w-3xl max-h-[92vh] bg-[#12151a] border border-cyan-500/35 rounded-xl flex flex-col overflow-hidden shadow-2xl font-['Inter']">
        <div className="flex items-center justify-between gap-2 px-3 sm:px-5 py-3.5 border-b border-stone-800 bg-[#171c22] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Keyboard className="w-4 h-4 text-cyan-300 shrink-0" />
            <h2 className="text-sm font-bold uppercase tracking-wider text-cyan-100 font-['Chakra_Petch'] truncate">
              Expedition Quick-Controls & Survival Guide
            </h2>
          </div>
          <button onClick={onClose} className="p-1.5 text-stone-400 hover:text-white rounded-lg cursor-pointer shrink-0">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3 sm:p-4 pb-10 grid grid-cols-1 md:grid-cols-3 gap-3 overflow-y-auto overscroll-contain flex-1 min-h-0">
          {CONTROL_GROUPS.map((g) => (
            <div key={g.title} className="p-3 rounded-lg bg-[#181d24] border border-stone-800 space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300 font-['Chakra_Petch']">
                {g.title}
              </div>
              {g.rows.map(([key, desc]) => (
                <div key={key} className="flex flex-col gap-0.5 text-[11px] border-t border-stone-800/70 pt-1.5">
                  <span className="font-mono font-bold text-cyan-300">{key}</span>
                  <span className="text-stone-300 leading-snug">{desc}</span>
                </div>
              ))}
            </div>
          ))}
        </div>

        <div className="px-3 sm:px-5 py-2.5 border-t border-stone-800 bg-[#15191f] flex flex-wrap items-center justify-between gap-2 text-[11px] text-stone-400 shrink-0">
          <span>Polar Chill: light Torch [F], wear Polar Parka, or shelter indoors. Saltwater hurts H₂O — boil at Campfire or Still.</span>
          <span className="font-mono text-cyan-300">[F1] / [ESC] Close</span>
        </div>
      </div>
    </div>
  );
};
