"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.allianceNotes = exports.AllianceNoteRegistry = exports.AllianceNote = void 0;
const DataObject_1 = require("@civ-clone/core-data-object/DataObject");
const EntityRegistry_1 = require("@civ-clone/core-registry/EntityRegistry");
const Extension_1 = require("@civ-clone/core-game/Extension");
/** Something between two players that an alliance leaves to be answered, or remembered. */
class AllianceNote extends DataObject_1.default {
    constructor(kind, from, to, turn, against = null) {
        super();
        this._kind = kind;
        this._from = from;
        this._to = to;
        this._turn = turn;
        this._against = against;
        // What a page is told of it: who by name alone, as it may know no more of them.
        this.addKey('kind', 'fromCivilization', 'againstCivilization');
    }
    /**
     * What it is to a page that is told of it with the action that answers it: itself. An action's value is otherwise taken
     *  for something the page has been sent already, and sent as no more than its id, and this is sent nowhere else.
     */
    actionKey() {
        return this.id();
    }
    kind() {
        return this._kind;
    }
    from() {
        return this._from;
    }
    to() {
        return this._to;
    }
    against() {
        return this._against;
    }
    /** Who it is from, and whom it is against, each by civilization. */
    fromCivilization() {
        return (0, DataObject_1.typeNameOf)(this._from.civilization().sourceClass());
    }
    againstCivilization() {
        return this._against === null
            ? null
            : (0, DataObject_1.typeNameOf)(this._against.civilization().sourceClass());
    }
    /** The turn it was made. */
    turn() {
        return this._turn;
    }
    /** What it tells of is so still. */
    renew(turn) {
        this._turn = turn;
    }
}
exports.AllianceNote = AllianceNote;
class AllianceNoteRegistry extends EntityRegistry_1.default {
    constructor() {
        super(AllianceNote);
    }
    of(kind) {
        return this.entries().filter((note) => note.kind() === kind);
    }
}
exports.AllianceNoteRegistry = AllianceNoteRegistry;
/** What is waiting for an answer and what is remembered, saved with the game. The alliances are diplomacy's own. */
exports.allianceNotes = (0, Extension_1.defineExtension)('base-alliance:notes', {
    create: () => new AllianceNoteRegistry(),
    disposition: 'state',
});
exports.default = AllianceNote;
//# sourceMappingURL=AllianceNote.js.map