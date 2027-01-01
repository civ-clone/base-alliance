"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.allianceRules = exports.allianceRuleIds = void 0;
const PlayerActions_1 = require("./PlayerActions");
const Action_1 = require("@civ-clone/core-player/Rules/Action");
const Alliance_1 = require("@civ-clone/base-diplomacy-declaration-alliance/Alliance");
const Captured_1 = require("@civ-clone/core-city/Rules/Captured");
const Criterion_1 = require("@civ-clone/core-rule/Criterion");
const DeclaredWar_1 = require("@civ-clone/base-diplomacy/Rules/DeclaredWar");
const Defeated_1 = require("@civ-clone/core-player/Rules/Defeated");
const Effect_1 = require("@civ-clone/core-rule/Effect");
const Expired_1 = require("@civ-clone/core-diplomacy/Rules/Declaration/Expired");
const EndTreatyTerm_1 = require("@civ-clone/base-deal-term-end-treaty/EndTreatyTerm");
const High_1 = require("@civ-clone/core-rule/Priorities/High");
const Low_1 = require("@civ-clone/core-rule/Priorities/Low");
const MayNegotiate_1 = require("@civ-clone/library-diplomacy/Rules/Player/MayNegotiate");
const Peace_1 = require("@civ-clone/base-diplomacy-declaration-peace/Peace");
const ShamPeace_1 = require("@civ-clone/library-diplomacy/Declarations/ShamPeace");
const TermCarriedOut_1 = require("@civ-clone/core-deal/Rules/TermCarriedOut");
const treatyLevel_1 = require("@civ-clone/base-diplomacy/lib/treatyLevel");
const TurnStart_1 = require("@civ-clone/core-player/Rules/TurnStart");
const Defeated_2 = require("@civ-clone/core-unit/Rules/Defeated");
const shamPeace_1 = require("@civ-clone/base-diplomacy/lib/shamPeace");
/** The ids of the rules `allianceRules` makes. */
const allianceRuleIds = (id) => ({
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
exports.allianceRuleIds = allianceRuleIds;
/**
 * The rules that make an alliance worth having: allies come to each other's defence, and an ally who attacks another is
 *  remembered for it. A war is seen where it is declared, where a peace is broken by an attack, as Civilization has it,
 *  and where there was no treaty, at the first battle or city taken. End an alliance with `Alliances#leave`, and not base-diplomacy's `cancelAlliance`, which looks like one.
 */
const allianceRules = (alliances, id) => {
    const ids = (0, exports.allianceRuleIds)(id), { automatic } = alliances.options, 
    // Whom `by` broke `declaration` with.
    other = (declaration, by) => declaration.players().find((player) => player !== by);
    return [
        new Expired_1.default(ids.betrayal, new Criterion_1.default((declaration, by) => by !== null && declaration instanceof Alliance_1.default), new Effect_1.default((declaration, by) => {
            const ally = other(declaration, by);
            if (ally !== undefined) {
                alliances.betray(by, ally);
            }
        })),
        new Expired_1.default(ids.attack, new Criterion_1.default((declaration, by) => by !== null &&
            declaration instanceof Peace_1.default &&
            !(declaration instanceof Alliance_1.default) &&
            !(declaration instanceof ShamPeace_1.default) &&
            // Nobody is told of a peace that is quietly dropped: the first battle after it is when the allies hear.
            !(0, shamPeace_1.isDroppingShamPeace)(declaration)), new Effect_1.default((declaration, by) => {
            const victim = other(declaration, by);
            if (victim !== undefined) {
                alliances.brokePeace(by, victim);
            }
        })),
        // One that broke a peace was heard of as that ended.
        new DeclaredWar_1.default(ids.war, new Criterion_1.default((by, against, forced, broken) => broken < treatyLevel_1.TreatyLevel.Peace), new Effect_1.default((by, against, forced, broken) => broken === treatyLevel_1.TreatyLevel.Ceasefire
            ? alliances.brokePeace(by, against)
            : alliances.attacked(by, against))),
        // A deal by which a player ends its peace with somebody, as one asked to join a war does.
        new TermCarriedOut_1.default(ids.deal, new High_1.default(), new Criterion_1.default((term) => term instanceof EndTreatyTerm_1.EndTreatyTerm), new Effect_1.default((term) => alliances.dealBegins(term.from(), term.to()))),
        new TermCarriedOut_1.default(ids.dealOver, new Low_1.default(), new Criterion_1.default((term) => term instanceof EndTreatyTerm_1.EndTreatyTerm), new Effect_1.default(() => alliances.dealEnds())),
        new Defeated_2.default(ids.fought, new Effect_1.default((loser, winner, action) => {
            const by = action.unit().player();
            alliances.fought(by, loser.player() === by ? winner.player() : loser.player());
        })),
        new Captured_1.default(ids.captured, 
        // By an army: one that changes sides of itself says why.
        new Criterion_1.default((city, by, from, cause) => cause === null || cause === undefined), new Effect_1.default((city, by, from) => alliances.fought(by, from))),
        // Two computer players' talks are where they go to war: allies have no need of them.
        new MayNegotiate_1.default(ids.talk, new Criterion_1.default((player, other) => (automatic === null || automatic === void 0 ? void 0 : automatic(player)) === true &&
            automatic(other) &&
            alliances.allied(player, other)), new Effect_1.default(() => false)),
        // First, while a peace made since the last turn still stands: a player may drop one as its turn starts.
        new TurnStart_1.default(ids.turn, new High_1.default(), new Effect_1.default((player) => {
            alliances.tidy(player);
            if ((automatic === null || automatic === void 0 ? void 0 : automatic(player)) === true) {
                alliances.manage(player);
            }
        })),
        // What a person may do: a computer player's are seen to as its turn starts.
        new Action_1.default(ids.actions, new Criterion_1.default((player) => (automatic === null || automatic === void 0 ? void 0 : automatic(player)) !== true), new Effect_1.default((player) => [
            ...alliances
                .toAnswer(player)
                .map((note) => new PlayerActions_1.AnswerAlliance(player, note)),
            ...(alliances
                .known(player)
                .some((other) => alliances.canAlly(player, other))
                ? [new PlayerActions_1.ProposeAlliance(player)]
                : []),
            ...(alliances.alliesOf(player).length > 0
                ? [new PlayerActions_1.LeaveAlliance(player)]
                : []),
        ])),
        new Defeated_1.default(ids.forget, new Effect_1.default((player) => alliances.forget(player))),
    ];
};
exports.allianceRules = allianceRules;
exports.default = exports.allianceRules;
//# sourceMappingURL=allianceRules.js.map