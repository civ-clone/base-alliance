import Alliance from '@civ-clone/base-diplomacy-declaration-alliance/Alliance';
import { Alliances } from './alliances';
import Criterion from '@civ-clone/core-rule/Criterion';
import Declaration from '@civ-clone/core-diplomacy/Declaration';
import DeclaredWar from '@civ-clone/base-diplomacy/Rules/DeclaredWar';
import Defeated from '@civ-clone/core-player/Rules/Defeated';
import Effect from '@civ-clone/core-rule/Effect';
import Expired from '@civ-clone/core-diplomacy/Rules/Declaration/Expired';
import MayNegotiate from '@civ-clone/library-diplomacy/Rules/Player/MayNegotiate';
import Peace from '@civ-clone/base-diplomacy-declaration-peace/Peace';
import Player from '@civ-clone/core-player/Player';
import Rule from '@civ-clone/core-rule/Rule';
import ShamPeace from '@civ-clone/library-diplomacy/Declarations/ShamPeace';
import TurnStart from '@civ-clone/core-player/Rules/TurnStart';

/** The ids of the rules `allianceRules` makes. */
export const allianceRuleIds = (id: string) => ({
  attack: `${id}:diplomacy/expired/allies`,
  betrayal: `${id}:diplomacy/expired/betrayal`,
  forget: `${id}:player/defeated/alliances`,
  talk: `${id}:player/may-negotiate/allies`,
  turn: `${id}:player/turn-start/alliances`,
  war: `${id}:diplomacy/declared-war/allies`,
});

/**
 * The rules that make an alliance worth having: allies come to each other's defence, and an ally who attacks another is
 *  remembered for it. A war is seen both where it is declared and where a peace is broken by an attack, as Civilization
 *  has it. End an alliance with `Alliances#leave`, and not base-diplomacy's `cancelAlliance`, which looks like one.
 */
export const allianceRules = (alliances: Alliances, id: string): Rule[] => {
  const ids = allianceRuleIds(id),
    { automatic } = alliances.options,
    // Whom `by` broke `declaration` with.
    other = (declaration: Declaration, by: Player): Player | undefined =>
      declaration.players().find((player) => player !== by);

  return [
    new Expired(
      ids.betrayal,
      new Criterion(
        (declaration: Declaration, by: Player | null): boolean =>
          by !== null && declaration instanceof Alliance
      ),
      new Effect((declaration: Declaration, by: Player | null): void => {
        const ally = other(declaration, by!);

        if (ally !== undefined) {
          alliances.betray(by!, ally);
        }
      })
    ),
    new Expired(
      ids.attack,
      new Criterion(
        (declaration: Declaration, by: Player | null): boolean =>
          by !== null &&
          declaration instanceof Peace &&
          !(declaration instanceof Alliance) &&
          !(declaration instanceof ShamPeace)
      ),
      new Effect((declaration: Declaration, by: Player | null): void => {
        const victim = other(declaration, by!);

        if (victim !== undefined) {
          alliances.attacked(by!, victim);
        }
      })
    ),
    new DeclaredWar(
      ids.war,
      new Effect((by: Player, against: Player): void =>
        alliances.attacked(by, against)
      )
    ),
    // Two computer players' talks are where they go to war: allies have no need of them.
    new MayNegotiate(
      ids.talk,
      new Criterion(
        (player: Player, other: Player): boolean =>
          automatic?.(player) === true &&
          automatic(other) &&
          alliances.allied(player, other)
      ),
      new Effect((): boolean => false)
    ),
    new TurnStart(
      ids.turn,
      new Effect((player: Player): void => {
        alliances.tidy(player);

        if (automatic?.(player) === true) {
          alliances.manage(player);
        }
      })
    ),
    new Defeated(
      ids.forget,
      new Effect((player: Player): void => alliances.forget(player))
    ),
  ] as Rule[];
};

export default allianceRules;
