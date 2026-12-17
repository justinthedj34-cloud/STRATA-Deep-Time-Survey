import type { SurvivalFoodId } from './SurvivalSystem';

export type PrehistoricFishSpeciesId =
  | 'metaceratodus'
  | 'belonostomus'
  | 'flindersichthys'
  | 'koonwarria'
  | 'cooyoo'
  | 'australopachycormus'
  | 'pachyrhizodus'
  | 'gosfordia';

export type FishingMethod = 'rod' | 'woven_trap' | 'reef_trap';

export interface FishCatchDescriptor {
  speciesId: PrehistoricFishSpeciesId;
  foodId: SurvivalFoodId;
  displayName: string;
  shortLabel: string;
  eraNote: string;
}

export const PREHISTORIC_FISH_CATALOG: Record<PrehistoricFishSpeciesId, FishCatchDescriptor> = {
  metaceratodus: {
    speciesId: 'metaceratodus',
    foodId: 'fishMetaceratodus',
    displayName: 'Metaceratodus wollastoni',
    shortLabel: 'Metaceratodus Lungfish',
    eraNote: 'Winton & Lightning Ridge Freshwater Lungfish (~98–95 Ma)',
  },
  belonostomus: {
    speciesId: 'belonostomus',
    foodId: 'fishBelonostomus',
    displayName: 'Belonostomus',
    shortLabel: 'Belonostomus Needle-Gar',
    eraNote: 'Eromanga Coastal Needle-Gar (~105–98 Ma)',
  },
  flindersichthys: {
    speciesId: 'flindersichthys',
    foodId: 'fishFlindersichthys',
    displayName: 'Flindersichthys denmeadi',
    shortLabel: 'Flindersichthys Predator',
    eraNote: 'Toolebuc / Allaru Giant Predatory Fish (~105–100 Ma)',
  },
  koonwarria: {
    speciesId: 'koonwarria',
    foodId: 'fishKoonwarria',
    displayName: 'Koonwarria manifrons',
    shortLabel: 'Koonwarria Polar Fish',
    eraNote: 'Wonthaggi / Koonwarra Polar Stream Fish (~118–115 Ma)',
  },
  cooyoo: {
    speciesId: 'cooyoo',
    foodId: 'rawFish',
    displayName: 'Cooyoo australis',
    shortLabel: 'Cooyoo Bulldog Fish',
    eraNote: 'Toolebuc / Allaru Eromanga Bulldog Fish (~108–100 Ma)',
  },
  australopachycormus: {
    speciesId: 'australopachycormus',
    foodId: 'rawFish',
    displayName: 'Australopachycormus hurleyi',
    shortLabel: 'Australopachycormus Sword-Fish',
    eraNote: 'Toolebuc Sword-Nosed Predator (~105 Ma)',
  },
  pachyrhizodus: {
    speciesId: 'pachyrhizodus',
    foodId: 'rawFish',
    displayName: 'Pachyrhizodus marathonensis',
    shortLabel: 'Pachyrhizodus Reef Fish',
    eraNote: 'Toolebuc & Allaru Marine School Fish (~108–98 Ma)',
  },
  gosfordia: {
    speciesId: 'gosfordia',
    foodId: 'rawFish',
    displayName: 'Gosfordia truncata',
    shortLabel: 'Gosfordia Lungfish',
    eraNote: 'Triassic Australian Lobe-Finned Lungfish (~245 Ma)',
  },
};

export interface FishingLootRollResult {
  speciesId: PrehistoricFishSpeciesId;
  foodId: SurvivalFoodId;
  displayName: string;
  shortLabel: string;
  bonusItem?: 'rawClams' | 'fossil_bone' | 'trophyOpals';
  xp: number;
}

export function rollPrehistoricFishingCatch(opts: {
  region: string;
  x: number;
  z: number;
  waterDepth: number;
  method: FishingMethod;
  isMorningMist?: boolean;
  isRainburst?: boolean;
  baited?: boolean;
}): FishingLootRollResult {
  const { region, x, z, waterDepth, method, isMorningMist, isRainburst, baited } = opts;

  const isPolarOrCold =
    region === 'wallys_beach_ice_age' ||
    region === 'antarctica_polar_cretaceous' ||
    region === 'eromanga_winton' && z > 280;
  const isTriassic =
    region === 'sydney_triassic' || region === 'chinle_painted_desert' || region === 'cutler_permian';

  const shallowMode = method === 'woven_trap' || (method === 'rod' && waterDepth <= 2.65);

  const weights: { id: PrehistoricFishSpeciesId; w: number }[] = [];

  if (shallowMode) {
    // Freshwater billabongs, Winton channels & polar streams
    weights.push({
      id: 'metaceratodus',
      w: (isMorningMist ? 44 : 30) + (isRainburst ? 8 : 0) + (Math.abs(x) < 350 ? 6 : 0),
    });
    weights.push({
      id: 'koonwarria',
      w: isPolarOrCold ? 42 : 20,
    });
    weights.push({
      id: 'belonostomus',
      w: 22 + (baited ? 6 : 0),
    });
    weights.push({
      id: 'pachyrhizodus',
      w: 16,
    });
    weights.push({
      id: 'gosfordia',
      w: isTriassic ? 36 : 7,
    });
    if (waterDepth >= 1.7 || baited) {
      weights.push({ id: 'flindersichthys', w: baited ? 11 : 6 });
    }
  } else {
    // Deep channel / coastal / Iron-Wire Deep Reef Trap
    weights.push({
      id: 'flindersichthys',
      w: 32 + (baited ? 10 : 0) + (isRainburst ? 6 : 0),
    });
    weights.push({
      id: 'belonostomus',
      w: 24,
    });
    weights.push({
      id: 'cooyoo',
      w: 18,
    });
    weights.push({
      id: 'australopachycormus',
      w: 14,
    });
    weights.push({
      id: 'pachyrhizodus',
      w: 16,
    });
    weights.push({
      id: 'koonwarria',
      w: isPolarOrCold ? 18 : 6,
    });
  }

  let total = 0;
  for (let i = 0; i < weights.length; i++) total += weights[i].w;
  let roll = Math.random() * total;
  let chosen: PrehistoricFishSpeciesId = weights[0].id;
  for (let i = 0; i < weights.length; i++) {
    roll -= weights[i].w;
    if (roll <= 0) {
      chosen = weights[i].id;
      break;
    }
  }

  const desc = PREHISTORIC_FISH_CATALOG[chosen];
  let bonusItem: FishingLootRollResult['bonusItem'];
  if (method === 'reef_trap') {
    const bRoll = Math.random();
    if (bRoll < 0.08) {
      bonusItem = 'trophyOpals';
    } else if (bRoll < 0.24) {
      bonusItem = 'fossil_bone';
    } else if (bRoll < 0.48) {
      bonusItem = 'rawClams';
    }
  } else if (method === 'rod' && Math.random() < 0.08) {
    bonusItem = 'rawClams';
  }

  const xp =
    chosen === 'flindersichthys' || chosen === 'cooyoo' || chosen === 'australopachycormus'
      ? 24
      : chosen === 'metaceratodus' || chosen === 'belonostomus' || chosen === 'koonwarria'
        ? 18
        : 12;

  return {
    speciesId: desc.speciesId,
    foodId: desc.foodId,
    displayName: desc.displayName,
    shortLabel: desc.shortLabel,
    bonusItem,
    xp,
  };
}
