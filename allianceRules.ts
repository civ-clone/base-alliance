import {
  AnswerAlliance,
  LeaveAlliance,
  ProposeAlliance,
} from './PlayerActions';
import PlayerAction from '@civ-clone/core-player/PlayerAction';
import PlayerActionRule from '@civ-clone/core-player/Rules/Action';
import Alliance from '@civ-clone/base-diplomacy-declaration-alliance/Alliance';
import { Alliances } from './alliances';
import Captured from '@civ-clone/core-city/Rules/Captured';
import City from '@civ-clone/core-city/City';
import Criterion from '@civ-clone/core-rule/Criterion';
import Declaration from '@civ-clone/core-diplomacy/Declaration';
import DeclaredWar from '@civ-clone/base-diplomacy/Rules/DeclaredWar';
import Defeated from '@civ-clone/core-player/Rules/Defeated';
import Effect from '@civ-clone/core-rule/Effect';
import Expired from '@civ-clone/core-diplomacy/Rules/Declaration/Expired';
import { EndTreatyTerm } from '@civ-clone/base-deal-term-end-treaty/EndTreatyTerm';
import High from '@civ-clone/core-rule/Priorities/High';
import Low from '@civ-clone/core-rule/Priorities/Low';
import MayNegotiate from '@civ-clone/library-diplomacy/Rules/Player/MayNegotiate';
import Peace from '@civ-clone/base-diplomacy-declaration-peace/Peace';
import Player from '@civ-clone/core-player/Player';
import Rule from '@civ-clone/core-rule/Rule';
import ShamPeace from '@civ-clone/library-diplomacy/Declarations/ShamPeace';
import { Term } from '@civ-clone/core-deal/Term';
import TermCarriedOut from '@civ-clone/core-deal/Rules/TermCarriedOut';
import { TreatyLevel } from '@civ-clone/base-diplomacy/lib/treatyLevel';
import TurnStart from '@civ-clone/core-player/Rules/TurnStart';
import Unit from '@civ-clone/core-unit/Unit';
import UnitAction from '@civ-clone/core-unit/Action';
import UnitDefeated from '@civ-clone/core-unit/Rules/Defeated';
import { isDroppingShamPeace } from '@civ-clone/base-diplomacy/lib/shamPeace';

/** The ids of the rules `allianceRules` makes. */
export const allianceRuleIds = (id: string) => ({
  actions: `${id}:player/action/alliances`,
  attack: `${id}:diplomacy/expired/allies`,
  betrayal: `${id}:diplomacy/expired/betrayal`,
  captured: `${id}:city/captured/allies`,
  deal: `${id}:term/carried-out/end-treaty-begins`,
  dealOver: `${id}:term/carried-out/end-treaty-ends`,
  forget: `${id}:player/defeated/alliances`,
  fought: `${id}:unit/defeated/allies`,
  talk: `${id}:player/may-negotiate/allies`,
  turn: `${id}:player/turn-start/alliances`,
  war: `${id}:diplomacy/declared-war/allies`,
});

/**
 * The rules that make an alliance worth having: allies come to each other's defence, and an ally who attacks another is
 *  remembered for it. A war is seen where it is declared, where a peace is broken by an attack, as Civilization has it,
 *  and where there was no treaty, at the first battle or city taken. End an alliance with `Alliances#leave`, and not base-diplomacy's `cancelAlliance`, which looks like one.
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
          !(declaration instanceof ShamPeace) &&
          // Nobody is told of a peace that is quietly dropped: the first battle after it is when the allies hear.
          !isDroppingShamPeace(declaration)
      ),
      new Effect((declaration: Declaration, by: Player | null): void => {
        const victim = other(declaration, by!);

        if (victim !== undefined) {
          alliances.brokePeace(by!, victim);
        }
      })
    ),
    // One that broke a peace was heard of as that ended.
    new DeclaredWar(
      ids.war,
      new Criterion(
        (
          by: Player,
          against: Player,
          forced: boolean,
          broken: TreatyLevel
        ): boolean => broken < TreatyLevel.Peace
      ),
      new Effect(
        (
          by: Player,
          against: Player,
          forced: boolean,
          broken: TreatyLevel
        ): void =>
          broken === TreatyLevel.Ceasefire
            ? alliances.brokePeace(by, against)
            : alliances.attacked(by, against)
      )
    ),
    // A deal by which a player ends its peace with somebody, as one asked to join a war does.
    new TermCarriedOut(
      ids.deal,
      new High(),
      new Criterion((term: Term): boolean => term instanceof EndTreatyTerm),
      new Effect((term: Term): void =>
        alliances.dealBegins(term.from(), term.to())
      )
    ),
    new TermCarriedOut(
      ids.dealOver,
      new Low(),
      new Criterion((term: Term): boolean => term instanceof EndTreatyTerm),
      new Effect((): void => alliances.dealEnds())
    ),
    new UnitDefeated(
      ids.fought,
      new Effect((loser: Unit, winner: Unit, action: UnitAction): void => {
        const by = action.unit().player();

        alliances.fought(
          by,
          loser.player() === by ? winner.player() : loser.player()
        );
      })
    ),
    new Captured(
      ids.captured,
      // By an army: one that changes sides of itself says why.
      new Criterion(
        (city: City, by: Player, from: Player, cause: unknown): boolean =>
          cause === null || cause === undefined
      ),
      new Effect((city: City, by: Player, from: Player): void =>
        alliances.fought(by, from)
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
    // First, while a peace made since the last turn still stands: a player may drop one as its turn starts.
    new TurnStart(
      ids.turn,
      new High(),
      new Effect((player: Player): void => {
        alliances.tidy(player);

        if (automatic?.(player) === true) {
          alliances.manage(player);
        }
      })
    ),
    // What a person may do: a computer player's are seen to as its turn starts.
    new PlayerActionRule(
      ids.actions,
      new Criterion((player: Player): boolean => automatic?.(player) !== true),
      new Effect((player: Player): PlayerAction[] => [
        ...alliances
          .toAnswer(player)
          .map((note) => new AnswerAlliance(player, note)),
        ...(alliances
          .known(player)
          .some((other) => alliances.canAlly(player, other))
          ? [new ProposeAlliance(player)]
          : []),
        ...(alliances.alliesOf(player).length > 0
          ? [new LeaveAlliance(player)]
          : []),
      ])
    ),
    new Defeated(
      ids.forget,
      new Effect((player: Player): void => alliances.forget(player))
    ),
  ] as Rule[];
};

export default allianceRules;
