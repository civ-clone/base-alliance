import { Alliances } from './alliances';
import Rule from '@civ-clone/core-rule/Rule';
/** The ids of the rules `allianceRules` makes. */
export declare const allianceRuleIds: (id: string) => {
  actions: string;
  attack: string;
  betrayal: string;
  captured: string;
  deal: string;
  dealOver: string;
  forget: string;
  fought: string;
  talk: string;
  turn: string;
  war: string;
};
/**
 * The rules that make an alliance worth having: allies come to each other's defence, and an ally who attacks another is
 *  remembered for it. A war is seen where it is declared, where a peace is broken by an attack, as Civilization has it,
 *  and where there was no treaty, at the first battle or city taken. End an alliance with `Alliances#leave`, and not base-diplomacy's `cancelAlliance`, which looks like one.
 */
export declare const allianceRules: (
  alliances: Alliances,
  id: string
) => Rule[];
export default allianceRules;
