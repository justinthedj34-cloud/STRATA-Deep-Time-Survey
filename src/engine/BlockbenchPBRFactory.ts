import { Species } from '../types/paleo';
import { DetailedCreatureBuilder, CreatureRig, RigNode } from './DetailedCreatureBuilder';

export type { CreatureRig, RigNode };

/**
 * BlockbenchPBRFactory
 * Delegates directly to DetailedCreatureBuilder so every creature in the world
 * and Field Guide uses sculpted organic 3D anatomy instead of crude boxes.
 */
export class BlockbenchPBRFactory {
  public static createRig(species: Species, isJuvenile = false): CreatureRig {
    return DetailedCreatureBuilder.createRig(species, isJuvenile);
  }
}
