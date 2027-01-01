"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.allianceReport = exports.reportedNote = void 0;
const DataObject_1 = require("@civ-clone/core-data-object/DataObject");
const civilizationOf = (player) => (0, DataObject_1.typeNameOf)(player.civilization().sourceClass());
const reportedNote = (alliances, note) => {
    const against = note.against();
    return {
        id: note.id(),
        kind: note.kind(),
        against: against === null ? null : civilizationOf(against),
        turns: alliances.turnsToAnswer(note),
    };
};
exports.reportedNote = reportedNote;
/** What `player` is told of everyone they have met who could have allies: how each stands with them, and with the others. */
const allianceReport = (alliances, player) => {
    const known = alliances.known(player), toAnswer = alliances.toAnswer(player);
    return known.map((other) => {
        var _a, _b;
        const asked = alliances.hasAsked(player, other), 
        // Nothing is said of a peace they have quietly dropped: they can be asked, and would only say no.
        secret = alliances.hidesWar(other, player), canAsk = !asked && (secret || alliances.canAlly(player, other));
        return {
            id: other.id(),
            civilization: civilizationOf(other),
            relation: alliances.allied(player, other)
                ? 'ally'
                : !secret && alliances.atWar(player, other)
                    ? 'war'
                    : 'peace',
            allies: alliances
                .alliesOf(other)
                .filter((ally) => known.includes(ally))
                .map(civilizationOf),
            betrayed: alliances.hasBetrayed(other),
            canAsk,
            willing: !canAsk
                ? null
                : ((_b = (_a = alliances.options).automatic) === null || _b === void 0 ? void 0 : _b.call(_a, other)) === true
                    ? !secret && alliances.wouldAlly(other, player)
                    : null,
            asked,
            notes: toAnswer
                .filter((note) => note.from() === other)
                .map((note) => (0, exports.reportedNote)(alliances, note)),
        };
    });
};
exports.allianceReport = allianceReport;
exports.default = exports.allianceReport;
//# sourceMappingURL=report.js.map