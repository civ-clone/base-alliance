"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AnswerAlliance = exports.LeaveAlliance = exports.ProposeAlliance = void 0;
const PlayerAction_1 = require("@civ-clone/core-player/PlayerAction");
// What a person may do about alliances. None is mandatory, so nobody is held up by them. Computer players see to theirs
//  with `Alliances#manage`.
/** A player can ask somebody for an alliance (`Alliances#propose`): whom, whoever takes it says. */
class ProposeAlliance extends PlayerAction_1.default {
    constructor(player) {
        super(player, null);
    }
}
exports.ProposeAlliance = ProposeAlliance;
/** A player can end an alliance openly (`Alliances#leave`): with whom, whoever takes it says. */
class LeaveAlliance extends PlayerAction_1.default {
    constructor(player) {
        super(player, null);
    }
}
exports.LeaveAlliance = LeaveAlliance;
/** An alliance a player has been offered, or an ally's call to war, for them to answer: one for each (`Alliances#reply`). */
class AnswerAlliance extends PlayerAction_1.default {
}
exports.AnswerAlliance = AnswerAlliance;
//# sourceMappingURL=PlayerActions.js.map