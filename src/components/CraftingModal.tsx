import React, { useState } from 'react';
import { CraftingRecipe, ResourceType } from '../engine/CraftingSystem';
import { Hammer, Tent, Wrench, Flame, Archive, Lamp, Swords, Sprout, ShieldAlert, Sun, Castle, FlaskConical, X, Check, AlertCircle } from 'lucide-react';

interface CraftingModalProps {
  isOpen: boolean;
  onClose: () => void;
  inventory: { [key in ResourceType]: number };
  herbsCount?: number;
  opalCount?: number;
  recipes: CraftingRecipe[];
  craftedKits?: Record<string, number>;
  onCraft: (recipeId: string) => { success: boolean; message: string };
}

const RESOURCE_LABELS: Record<string, string> = {
  scrap_metal: 'Scrap Metal',
  flint_stone: 'Stone/Flint',
  timber: 'Timber',
  stick: 'Stick',
  plant_fiber: 'Fiber',
  amber_resin: 'Amber Resin',
  fossil_bone: 'Fossil Bone',
  hide: 'Hide',
  cut_stone_bricks: 'Stone Bricks',
  iron_braced_timber: 'Braced Timber',
  sandstone_slate: 'Sandstone Slate',
  titanium_bauxite_ore: 'Titanium-Bauxite',
  amber_quartz_crystal: 'Amber-Quartz',
  magma_sun_crystal: 'Magma-Sun Crystal',
  deep_tunnel_prism: 'Tunnel Prism',
  coal_ore: 'Coal Ore',
  metal_rebar_frame: 'Metal Rebar',
  sulfur_ore: 'Sulfur Ore',
  obsidian_shard: 'Obsidian Shard',
  saltpeter_ore: 'Saltpeter Ore',
  paleo_fertilizer: 'Paleo-Fertilizer',
  lovellea_seeds: 'Lovellea Seeds',
  fern_spores: 'Fern Spores',
  horsetail_shoots: 'Horsetail Shoots',
  ginkgo_seeds: 'Ginkgo Seeds',
  cycad_bulb: 'Cycad Bulb',
  lotus_tuber: 'Lotus Tuber',
  podocarp_cutting: 'Podocarp Cutting',
  sharp_claws_fangs: 'Claws/Fangs',
  armor_plate_shards: 'Armor Shards',
  blubber_oil: 'Blubber Oil',
  thick_fur_pelt: 'Thick Fur Pelt',
  ivory_tusk_shards: 'Ivory Shards',
  chitin_shell: 'Chitin Shell',
  venom_gland: 'Venom Gland',
  redwood_heartwood: 'Redwood Heartwood',
  larch_polar_timber: 'Polar Larch',
  cedar_shingle_bark: 'Cedar Shingle Bark',
  ginkgo_nut_oil: 'Ginkgo Nut Oil',
  czekanowskia_thatch: 'Needle Thatch',
};

export const CraftingModal: React.FC<CraftingModalProps> = ({
  isOpen,
  onClose,
  inventory,
  herbsCount = 0,
  opalCount = 0,
  recipes,
  craftedKits = {},
  onCraft,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [feedback, setFeedback] = useState<{ success: boolean; message: string } | null>(null);

  if (!isOpen) return null;

  const filteredRecipes = recipes.filter(r => selectedCategory === 'all' || r.category === selectedCategory);

  const handleCraft = (id: string) => {
    const result = onCraft(id);
    setFeedback(result);
    setTimeout(() => {
      setFeedback(null);
    }, 3500);
  };

  const getCategoryIcon = (cat: string) => {
    switch (cat) {
      case 'weapon': return <Swords className="w-4 h-4" />;
      case 'tool': return <Hammer className="w-4 h-4" />;
      case 'camp': return <Tent className="w-4 h-4" />;
      case 'storage': return <Archive className="w-4 h-4" />;
      case 'farming': return <Sprout className="w-4 h-4" />;
      case 'power': return <Sun className="w-4 h-4" />;
      case 'fort': return <Castle className="w-4 h-4" />;
      case 'castle': return <Castle className="w-4 h-4" />;
      case 'defense': return <ShieldAlert className="w-4 h-4" />;
      case 'decor': return <Lamp className="w-4 h-4" />;
      case 'vehicle_repair': return <Wrench className="w-4 h-4" />;
      case 'expedition': return <Flame className="w-4 h-4" />;
      case 'beta_lab': return <FlaskConical className="w-4 h-4" />;
      default: return <Hammer className="w-4 h-4" />;
    }
  };

  const totalSeeds =
    (inventory.lovellea_seeds || 0) +
    (inventory.fern_spores || 0) +
    (inventory.horsetail_shoots || 0) +
    (inventory.ginkgo_seeds || 0) +
    (inventory.cycad_bulb || 0) +
    (inventory.lotus_tuber || 0) +
    (inventory.podocarp_cutting || 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/80 backdrop-blur-md">
      <div className="relative w-full max-w-4xl h-[92vh] sm:h-[82vh] bg-[#141210] border border-[#d48b28]/40 rounded-2xl flex flex-col overflow-hidden shadow-2xl shadow-black/90 font-['Inter']">
        
        {/* Header */}
        <div className="flex items-center justify-between gap-2.5 px-3 sm:px-6 py-3 sm:py-4 border-b border-[#3e3428] bg-[#1a1714]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 bg-[#d48b28]/20 border border-[#d48b28]/40 rounded-lg text-[#f4a261] shrink-0">
              <Hammer className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-xl font-bold tracking-wide text-[#fdf0d5] font-['Chakra_Petch'] truncate">
                FIELD SURVIVAL &amp; EXPEDITION CRAFTING
              </h2>
              <p className="text-[11px] sm:text-xs text-[#a89f91] truncate">
                Fabricate fiber, masonry, solar lights, Cretaceous planters, forts &amp; Castle / Chapel kits
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close Crafting"
            className="p-2 text-stone-400 hover:text-white rounded-lg hover:bg-stone-800/60 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Resources Inventory Bar */}
        <div className="px-3 sm:px-6 py-2.5 sm:py-3 bg-[#110f0d] border-b border-[#2d251d] flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-xs">
          <span className="text-[#f4a261] font-bold font-['Chakra_Petch'] uppercase tracking-wider">
            Field Gear:
          </span>
          <div className="flex items-center gap-1">
            <span className="text-stone-400">Timber:</span>
            <span className="font-mono font-bold text-white bg-stone-800/80 px-1.5 py-0.5 rounded tabular-nums">{inventory.timber || 0}</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="text-amber-300">Stick:</span>
            <span className="font-mono font-bold text-amber-100 bg-amber-950/60 border border-amber-500/30 px-1.5 py-0.5 rounded tabular-nums">{inventory.stick || 0}</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="text-stone-400">Stone:</span>
            <span className="font-mono font-bold text-white bg-stone-800/80 px-1.5 py-0.5 rounded tabular-nums">{inventory.flint_stone || 0}</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="text-stone-400">Ore/Scrap:</span>
            <span className="font-mono font-bold text-white bg-stone-800/80 px-1.5 py-0.5 rounded tabular-nums">{inventory.scrap_metal || 0}</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="text-stone-400">Fiber:</span>
            <span className="font-mono font-bold text-white bg-stone-800/80 px-1.5 py-0.5 rounded tabular-nums">{inventory.plant_fiber || 0}</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="text-emerald-300">Herbs:</span>
            <span className="font-mono font-bold text-emerald-200 bg-emerald-950/50 border border-emerald-500/30 px-1.5 py-0.5 rounded tabular-nums">{herbsCount}</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="text-amber-400">Resin:</span>
            <span className="font-mono font-bold text-amber-300 bg-amber-950/60 border border-amber-500/30 px-1.5 py-0.5 rounded tabular-nums">{inventory.amber_resin || 0}</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="text-stone-300">Bone:</span>
            <span className="font-mono font-bold text-stone-100 bg-stone-800/80 px-1.5 py-0.5 rounded tabular-nums">{inventory.fossil_bone || 0}</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="text-orange-300">Hide:</span>
            <span className="font-mono font-bold text-orange-200 bg-orange-950/60 border border-orange-500/30 px-1.5 py-0.5 rounded tabular-nums">{inventory.hide || 0}</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="text-slate-300">Bricks:</span>
            <span className="font-mono font-bold text-slate-100 bg-slate-800/80 border border-slate-500/30 px-1.5 py-0.5 rounded tabular-nums">{inventory.cut_stone_bricks || 0}</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="text-amber-200">Braced:</span>
            <span className="font-mono font-bold text-amber-100 bg-stone-800/80 border border-amber-500/30 px-1.5 py-0.5 rounded tabular-nums">{inventory.iron_braced_timber || 0}</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="text-orange-200">Slate:</span>
            <span className="font-mono font-bold text-orange-100 bg-orange-950/50 border border-orange-400/30 px-1.5 py-0.5 rounded tabular-nums">{inventory.sandstone_slate || 0}</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="text-slate-200">Titanium:</span>
            <span className="font-mono font-bold text-slate-100 bg-slate-800/80 border border-slate-400/35 px-1.5 py-0.5 rounded tabular-nums">{inventory.titanium_bauxite_ore || 0}</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="text-amber-300">Quartz:</span>
            <span className="font-mono font-bold text-amber-100 bg-amber-950/60 border border-amber-400/35 px-1.5 py-0.5 rounded tabular-nums">{inventory.amber_quartz_crystal || 0}</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="text-rose-300">Magma:</span>
            <span className="font-mono font-bold text-rose-100 bg-rose-950/60 border border-rose-400/35 px-1.5 py-0.5 rounded tabular-nums">{inventory.magma_sun_crystal || 0}</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="text-cyan-300">Prism:</span>
            <span className="font-mono font-bold text-cyan-100 bg-cyan-950/60 border border-cyan-400/35 px-1.5 py-0.5 rounded tabular-nums">{inventory.deep_tunnel_prism || 0}</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="text-zinc-300">Coal:</span>
            <span className="font-mono font-bold text-zinc-100 bg-zinc-800/90 border border-zinc-500/35 px-1.5 py-0.5 rounded tabular-nums">{inventory.coal_ore || 0}</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="text-sky-200">Rebar:</span>
            <span className="font-mono font-bold text-sky-100 bg-sky-950/60 border border-sky-400/35 px-1.5 py-0.5 rounded tabular-nums">{inventory.metal_rebar_frame || 0}</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="text-yellow-300">Sulfur:</span>
            <span className="font-mono font-bold text-yellow-100 bg-yellow-950/60 border border-yellow-400/35 px-1.5 py-0.5 rounded tabular-nums">{inventory.sulfur_ore || 0}</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="text-purple-300">Obsidian:</span>
            <span className="font-mono font-bold text-purple-100 bg-purple-950/60 border border-purple-400/35 px-1.5 py-0.5 rounded tabular-nums">{inventory.obsidian_shard || 0}</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="text-stone-200">Saltpeter:</span>
            <span className="font-mono font-bold text-stone-100 bg-stone-800/90 border border-stone-400/35 px-1.5 py-0.5 rounded tabular-nums">{inventory.saltpeter_ore || 0}</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="text-teal-300">Opal:</span>
            <span className="font-mono font-bold text-teal-100 bg-teal-950/60 border border-teal-400/35 px-1.5 py-0.5 rounded tabular-nums">{opalCount}</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="text-lime-300">Fertilizer:</span>
            <span className="font-mono font-bold text-lime-200 bg-lime-950/60 border border-lime-500/30 px-1.5 py-0.5 rounded tabular-nums">{inventory.paleo_fertilizer || 0}</span>
          </div>
          <div
            className="flex items-center gap-1"
            title={`Lovellea: ${inventory.lovellea_seeds || 0} · Fern: ${inventory.fern_spores || 0} · Horsetail: ${inventory.horsetail_shoots || 0} · Ginkgo: ${inventory.ginkgo_seeds || 0} · Cycad: ${inventory.cycad_bulb || 0} · Lotus: ${inventory.lotus_tuber || 0} · Podocarp: ${inventory.podocarp_cutting || 0}`}
          >
            <span className="text-emerald-300">Seeds:</span>
            <span className="font-mono font-bold text-emerald-200 bg-emerald-950/60 border border-emerald-500/30 px-1.5 py-0.5 rounded tabular-nums">
              {totalSeeds}
            </span>
          </div>
          {(
            [
              ['sharp_claws_fangs', 'Claws', 'text-amber-300'],
              ['armor_plate_shards', 'Armor', 'text-stone-200'],
              ['blubber_oil', 'Blubber', 'text-yellow-200'],
              ['thick_fur_pelt', 'Fur Pelt', 'text-orange-200'],
              ['ivory_tusk_shards', 'Ivory', 'text-amber-100'],
              ['chitin_shell', 'Chitin', 'text-teal-200'],
              ['venom_gland', 'Venom', 'text-lime-300'],
            ] as const
          ).map(([key, shortLabel, colorCls]) =>
            (inventory[key] || 0) > 0 ? (
              <div key={key} className="flex items-center gap-1">
                <span className={colorCls}>{shortLabel}:</span>
                <span className="font-mono font-bold text-slate-100 bg-slate-800/80 border border-slate-600/40 px-1.5 py-0.5 rounded tabular-nums">
                  {inventory[key]}
                </span>
              </div>
            ) : null
          )}
        </div>

        {/* Categories Bar */}
        <div className="px-3 sm:px-6 py-2.5 bg-[#161310] border-b border-[#2d251d] flex items-center gap-2 overflow-x-auto">
          {['all', 'beta_lab', 'tool', 'weapon', 'storage', 'farming', 'power', 'fort', 'castle', 'defense', 'decor', 'camp', 'vehicle_repair', 'expedition'].map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold uppercase tracking-wider transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                selectedCategory === cat
                  ? cat === 'beta_lab'
                    ? 'bg-cyan-400 text-black font-bold'
                    : 'bg-[#d48b28] text-black font-bold'
                  : cat === 'beta_lab'
                    ? 'bg-cyan-950/60 border border-cyan-400/40 text-cyan-200 hover:bg-cyan-900/60'
                    : 'bg-stone-800/40 text-stone-300 hover:bg-stone-800'
              }`}
            >
              {cat === 'beta_lab'
                ? 'BETA LAB v1.2'
                : cat === 'vehicle_repair'
                  ? 'Vehicle Repair'
                  : cat === 'weapon'
                    ? 'Weapons'
                    : cat === 'power'
                      ? 'Power & Lights'
                      : cat === 'fort'
                        ? 'Fort & Masonry'
                        : cat === 'castle'
                          ? 'Castle & Chapel'
                          : cat}
            </button>
          ))}
        </div>

        {/* Feedback Alert */}
        {feedback && (
          <div className={`mx-3 sm:mx-6 mt-3 px-4 py-2.5 rounded-lg flex items-center gap-2 text-xs font-medium ${
            feedback.success ? 'bg-emerald-950/80 border border-emerald-500/40 text-emerald-200' : 'bg-red-950/80 border border-red-500/40 text-red-200'
          }`}>
            {feedback.success ? <Check className="w-4 h-4 text-emerald-400 shrink-0" /> : <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />}
            <span>{feedback.message}</span>
          </div>
        )}

        {/* Recipes Grid */}
        <div className="flex-1 min-h-0 p-3 sm:p-6 pb-10 overflow-y-auto overscroll-contain paleo-scrollbar grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredRecipes.map((r) => {
            let canCraft = true;
            for (const [res, count] of Object.entries(r.ingredients)) {
              if ((inventory[res as ResourceType] || 0) < (count as number)) {
                canCraft = false;
                break;
              }
            }
            if (r.herbsCost && herbsCount < r.herbsCost) {
              canCraft = false;
            }
            if (r.opalCost && opalCount < r.opalCost) {
              canCraft = false;
            }
            const kitQty = r.buildPieceId ? (craftedKits[r.buildPieceId] ?? 0) : 0;

            return (
              <div
                key={r.id}
                className="bg-[#1c1916] border border-[#382f24] hover:border-[#d48b28]/60 p-4 rounded-xl flex flex-col justify-between transition-all"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="p-1.5 rounded bg-[#d48b28]/10 text-[#d48b28] shrink-0">
                        {getCategoryIcon(r.category)}
                      </div>
                      <h3 className="font-bold text-white font-['Chakra_Petch'] leading-snug">
                        {r.name}
                      </h3>
                    </div>
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      {r.buildPieceId ? (
                        <span className="text-[10px] font-mono bg-amber-950/80 text-amber-200 border border-amber-500/45 px-2 py-0.5 rounded whitespace-nowrap">
                          {kitQty > 0 ? `KIT ×${kitQty} IN [B] BUILD` : '[B] BUILD KIT'}
                        </span>
                      ) : r.isPlaceable ? (
                        <span className="text-[10px] font-mono bg-[#2a9d8f]/20 text-[#2a9d8f] border border-[#2a9d8f]/40 px-2 py-0.5 rounded whitespace-nowrap">
                          PLACEABLE 3D PROP
                        </span>
                      ) : null}
                    </div>
                  </div>

                  <p className="text-xs text-stone-300 mb-3 leading-relaxed">
                    {r.description}
                  </p>

                  {/* Ingredients Checklist */}
                  <div className="flex flex-wrap gap-2 mb-4">
                    {Object.entries(r.ingredients).map(([res, count]) => {
                      const req = count as number;
                      const has = inventory[res as ResourceType] || 0;
                      const hasEnough = has >= req;

                      return (
                        <div
                          key={res}
                          className={`text-[11px] font-mono px-2 py-1 rounded border flex items-center gap-1.5 ${
                            hasEnough
                              ? 'bg-emerald-950/40 border-emerald-500/30 text-emerald-300'
                              : 'bg-red-950/40 border-red-500/30 text-red-300'
                          }`}
                        >
                          <span>{RESOURCE_LABELS[res] ?? res.replace(/_/g, ' ')}:</span>
                          <span className="font-bold">{has}/{req}</span>
                        </div>
                      );
                    })}
                    {r.herbsCost ? (
                      <div
                        className={`text-[11px] font-mono px-2 py-1 rounded border flex items-center gap-1.5 ${
                          herbsCount >= r.herbsCost
                            ? 'bg-emerald-950/40 border-emerald-500/30 text-emerald-300'
                            : 'bg-red-950/40 border-red-500/30 text-red-300'
                        }`}
                      >
                        <span>Herbs:</span>
                        <span className="font-bold">{herbsCount}/{r.herbsCost}</span>
                      </div>
                    ) : null}
                    {r.opalCost ? (
                      <div
                        className={`text-[11px] font-mono px-2 py-1 rounded border flex items-center gap-1.5 ${
                          opalCount >= r.opalCost
                            ? 'bg-emerald-950/40 border-emerald-500/30 text-emerald-300'
                            : 'bg-red-950/40 border-red-500/30 text-red-300'
                        }`}
                      >
                        <span>Opal:</span>
                        <span className="font-bold">{opalCount}/{r.opalCost}</span>
                      </div>
                    ) : null}
                  </div>
                </div>

                <button
                  disabled={!canCraft}
                  onClick={() => handleCraft(r.id)}
                  className={`w-full py-2.5 rounded-lg text-xs font-bold uppercase tracking-wider font-['Chakra_Petch'] transition-all ${
                    canCraft
                      ? 'bg-[#d48b28] hover:bg-[#f4a261] text-black shadow-lg shadow-[#d48b28]/30 cursor-pointer active:scale-95'
                      : 'bg-stone-800/40 text-stone-500 border border-stone-800 cursor-not-allowed'
                  }`}
                >
                  {r.buildPieceId
                    ? r.category === 'storage'
                      ? `Craft Storage Kit [B]`
                      : r.category === 'farming'
                        ? `Craft Farming Kit [B]`
                        : r.category === 'power'
                          ? `Craft Solar / Light Kit [B]`
                          : r.category === 'fort'
                            ? `Craft Fort Kit [B]`
                            : r.category === 'castle'
                              ? `Craft Castle / Chapel Kit [B]`
                              : r.category === 'defense'
                                ? `Craft Defense Kit [B]`
                                : `Craft Cabin / Deco Kit [B]`
                    : r.id === 'twisted_fiber_sticks' || r.id === 'twisted_fiber_herbs'
                      ? 'Twist +3 Plant Fiber'
                      : r.id === 'cut_stone_bricks'
                        ? 'Cut +4 Stone Bricks'
                        : r.id === 'iron_braced_timber'
                          ? 'Forge +3 Braced Timber'
                          : r.category === 'weapon'
                            ? `Craft ${r.name}`
                            : r.id === 'campfire'
                              ? 'Craft & Deploy Campfire'
                              : r.id === 'field_tent'
                                ? 'Craft & Pitch Tent'
                                : r.id === 'expedition_skiff'
                                  ? 'Craft & Launch Motor Skiff'
                                  : r.id === 'resin_torch'
                                    ? 'Craft Resin Torch [F]'
                                    : r.id === 'freshwater_canteen'
                                      ? 'Craft Canteen (3 Sips) [U]'
                                      : r.id === 'polar_parka'
                                        ? 'Stitch & Equip Polar Parka'
                                        : `Fabricate ${r.name}`}
                </button>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="px-3 sm:px-6 py-3 border-t border-[#3e3428] bg-[#161310] flex flex-wrap items-center justify-between gap-2 text-xs text-stone-400">
          <span>Craft Fiber, Masonry, Solar Lights, Farm Plots &amp; Forts here — press <span className="text-amber-300 font-mono">[B]</span> to place kits &amp; <span className="text-amber-300 font-mono">[X]</span> to safely pick up (100% refund).</span>
          <span className="font-mono text-[#f4a261]">[C] Close Crafting</span>
        </div>
      </div>
    </div>
  );
};

