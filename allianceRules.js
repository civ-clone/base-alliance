"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.allianceRules = exports.allianceRuleIds = void 0;
const Alliance_1 = require("@civ-clone/base-diplomacy-declaration-alliance/Alliance");
const Criterion_1 = require("@civ-clone/core-rule/Criterion");
const DeclaredWar_1 = require("@civ-clone/base-diplomacy/Rules/DeclaredWar");
const Defeated_1 = require("@civ-clone/core-player/Rules/Defeated");
const Effect_1 = require("@civ-clone/core-rule/Effect");
const Expired_1 = require("@civ-clone/core-diplomacy/Rules/Declaration/Expired");
const MayNegotiate_1 = require("@civ-clone/library-diplomacy/Rules/Player/MayNegotiate");
const Peace_1 = require("@civ-clone/base-diplomacy-declaration-peace/Peace");
const ShamPeace_1 = require("@civ-clone/library-diplomacy/Declarations/ShamPeace");
const TurnStart_1 = require("@civ-clone/core-player/Rules/TurnStart");
/** The ids of the rules `allianceRules` makes. */
const allianceRuleIds = (id) => ({
    attack: `${id}:diplomacy/expired/allies`,
    betrayal: `${id}:diplomacy/expired/betrayal`,
    forget: `${id}:player/defeated/alliances`,
    talk: `${id}:player/may-negotiate/allies`,
    turn: `${id}:player/turn-start/alliances`,
    war: `${id}:diplomacy/declared-war/allies`,
});
exports.allianceRuleIds = allianceRuleIds;
/**
 * The rules that make an alliance worth having: allies come to each other's defence, and an ally who attacks another is
 *  remembered for it. A war is seen both where it is declared and where a peace is broken by an attack, as Civilization
 *  has it. End an alliance with `Alliances#leave`, and not base-diplomacy's `cancelAlliance`, which looks like one.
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
            !(declaration instanceof ShamPeace_1.default)), new Effect_1.default((declaration, by) => {
            const victim = other(declaration, by);
            if (victim !== undefined) {
                alliances.attacked(by, victim);
            }
        })),
        new DeclaredWar_1.default(ids.war, new Effect_1.default((by, against) => alliances.attacked(by, against))),
        // Two computer players' talks are where they go to war: allies have no need of them.
        new MayNegotiate_1.default(ids.talk, new Criterion_1.default((player, other) => (automatic === null || automatic === void 0 ? void 0 : automatic(player)) === true &&
            automatic(other) &&
            alliances.allied(player, other)), new Effect_1.default(() => false)),
        new TurnStart_1.default(ids.turn, new Effect_1.default((player) => {
            alliances.tidy(player);
            if ((automatic === null || automatic === void 0 ? void 0 : automatic(player)) === true) {
                alliances.manage(player);
            }
        })),
        new Defeated_1.default(ids.forget, new Effect_1.default((player) => alliances.forget(player))),
    ];
};
exports.allianceRules = allianceRules;
exports.default = exports.allianceRules;
//# sourceMappingURL=allianceRules.js.map