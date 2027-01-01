"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Alliances = exports.NUMBERS = void 0;
const AllianceNote_1 = require("./AllianceNote");
const declareWar_1 = require("@civ-clone/base-diplomacy/lib/declareWar");
const standing_1 = require("@civ-clone/base-diplomacy/lib/standing");
const Rules_1 = require("./Rules");
const treatyLevel_1 = require("@civ-clone/base-diplomacy/lib/treatyLevel");
/** First guesses, for a game to change. */
exports.NUMBERS = {
    most: 1,
    threat: 1.3,
    share: 0.65,
    threatToStay: 1.05,
    shareToStay: 0.75,
    asks: 0.25,
    leaves: 0.05,
    remembered: 30,
    offered: 5,
    waits: 3,
};
/**
 * A game's alliances, and everything that can be done about them. Made once for a game, and given to `allianceRules`.
 *  The alliance itself is base-diplomacy's `Alliance`, which implies a peace. This is what makes it worth something.
 *
 * What happens is told on the game's engine, for a UI: `alliance:made`, `alliance:ended`, `alliance:offered`,
 *  `alliance:called`, `alliance:joined-war` and `alliance:betrayed`. The player who did it is first, then the other.
 */
class Alliances {
    constructor(game, dependencies, options = {}) {
        // True while an alliance ends by agreement, and while an ally is joining a war: neither is an attack.
        this._parting = false;
        this._joining = false;
        this._game = game;
        this._dependencies = dependencies;
        this.options = options;
        this.numbers = { ...exports.NUMBERS, ...options.numbers };
    }
    notes() {
        return this._game.extension(AllianceNote_1.allianceNotes);
    }
    allied(player, other) {
        return (player !== other &&
            (0, treatyLevel_1.treatyLevel)(this._dependencies, player, other) === treatyLevel_1.TreatyLevel.Alliance);
    }
    alliesOf(player) {
        return this._others(player).filter((other) => this.allied(player, other));
    }
    /** Whether the two are at war: declared, or met and with no treaty. */
    atWar(player, other) {
        return (0, standing_1.atWar)(this._dependencies, player, other);
    }
    /** Whether `player` and `other` could ally: they have met, aren't at war, and aren't allies already. */
    canAlly(player, other) {
        return (player !== other &&
            this._may(player) &&
            this._may(other) &&
            (0, standing_1.haveMet)(this._dependencies, player, other) &&
            !this.atWar(player, other) &&
            !this.allied(player, other));
    }
    /**
     * Whether a computer player would be `other`'s ally, or stay it: when the two have a common enemy, or there is
     *  somebody a good deal stronger than either, and as long as `other` hasn't lately betrayed anyone, neither has as
     *  many allies as it would want, and the two together wouldn't be too strong for anyone to stand up to.
     */
    wouldAlly(player, other) {
        const { most, share, shareToStay, threat, threatToStay } = this.numbers, already = this.allied(player, other), allies = (one, not) => this.alliesOf(one).filter((ally) => ally !== not).length, strengths = new Map([player, ...this._others(player)]
            .filter((one) => this._may(one))
            .map((one) => [one, this._power(one)])), total = [...strengths.values()].reduce((sum, one) => sum + one, 0), [ours, theirs] = [player, other].map((one) => { var _a; return (_a = strengths.get(one)) !== null && _a !== void 0 ? _a : 0; });
        return (!this.hasBetrayed(other) &&
            allies(player, other) < most &&
            allies(other, player) < most &&
            ours + theirs <= total * (already ? shareToStay : share) &&
            [...strengths].some(([third, strength]) => third !== player &&
                third !== other &&
                !this.allied(player, third) &&
                !this.allied(other, third) &&
                ((this.atWar(player, third) && this.atWar(other, third)) ||
                    strength >
                        Math.max(ours, theirs) * (already ? threatToStay : threat))));
    }
    /** Whether `player` has gone to war with an ally, and it is still remembered. */
    hasBetrayed(player) {
        return this.notes()
            .of('betrayal')
            .some((note) => note.from() === player);
    }
    /**
     * `by` asks `to` for an alliance: `'made'` or `'refused'` by a computer player, `'asked'` of a person, who answers
     *  with `answer`, or `null` when it can't be asked. Two people who have asked each other have made one.
     */
    propose(by, to) {
        if (!this.canAlly(by, to)) {
            return null;
        }
        if (this._offer(to, by) !== undefined) {
            this._make(by, to);
            return 'made';
        }
        if (this._automatic(to)) {
            if (!this.wouldAlly(to, by)) {
                return 'refused';
            }
            this._make(by, to);
            return 'made';
        }
        if (this._offer(by, to) === undefined) {
            this.notes().register(new AllianceNote_1.AllianceNote('offer', by, to, this._game.turn.value()));
            this._tell('offered', by, to);
        }
        return 'asked';
    }
    /** `player`'s answer to an alliance `from` offered. Whether they are allies now. */
    answer(player, from, accept) {
        const offer = this._offer(from, player);
        if (offer === undefined) {
            return false;
        }
        this.notes().unregister(offer);
        if (!accept || !this.canAlly(player, from)) {
            return false;
        }
        this._make(player, from);
        return true;
    }
    /** `player` ends its alliance with `other`, openly: they stay at peace, and nobody holds it against them. */
    leave(player, other) {
        if (!this.allied(player, other)) {
            return;
        }
        this._parting = true;
        try {
            (0, declareWar_1.cancelAlliance)(this._dependencies, player, other);
        }
        finally {
            this._parting = false;
        }
        this._forgetBetween(player, other);
        this._tell('ended', player, other);
    }
    /**
     * `by` has gone to war with `victim`, whose allies come to its defence: a computer player at once, unless it is
     *  `by`'s ally too, when it leaves that alliance and fights neither. A person is called on (`join`). Asked again for
     *  the same war, it does nothing more.
     */
    attacked(by, victim) {
        if (this._joining) {
            return;
        }
        this.alliesOf(victim)
            .filter((ally) => ally !== by &&
            (0, standing_1.haveMet)(this._dependencies, ally, by) &&
            !this.atWar(ally, by))
            .forEach((ally) => {
            if (!this._automatic(ally)) {
                this._call(ally, victim, by);
            }
            else if (this.allied(ally, by)) {
                this.leave(ally, by);
            }
            else {
                this._join(ally, victim, by);
            }
        });
    }
    /** `player` answers its ally `ally`'s call to war. Whether there was one, and it went. */
    join(player, ally) {
        const calls = this.notes()
            .of('call')
            .filter((call) => call.from() === ally && call.to() === player);
        calls.forEach((call) => this._join(player, ally, call.against()));
        return calls.length > 0;
    }
    /** `by` has ended its alliance with `ally` by attacking it. */
    betray(by, ally) {
        if (this._parting) {
            return;
        }
        const notes = this.notes();
        this._forgetBetween(by, ally);
        notes.register(new AllianceNote_1.AllianceNote('betrayal', by, ally, this._game.turn.value()));
        this._tell('betrayed', by, ally);
        // Nobody is safe with such an ally. Those who decide for themselves say so.
        this.alliesOf(by)
            .filter((other) => other !== ally && this._automatic(other))
            .forEach((other) => this.leave(other, by));
        this._game.rules.process(Rules_1.Betrayed, by, ally);
    }
    /**
     * What `player`'s turn starts with: what has gone unanswered too long, or is long past, is dropped. An ally whose
     *  call `player` hasn't answered leaves them.
     */
    tidy(player) {
        const turn = this._game.turn.value(), { offered, remembered, waits } = this.numbers, notes = this.notes(), old = (note, turns) => turn - note.turn() >= turns;
        notes
            .entries()
            .slice()
            .forEach((note) => {
            if ((note.kind() === 'offer' &&
                note.to() === player &&
                (old(note, offered) || !this.canAlly(note.from(), player))) ||
                (note.kind() === 'betrayal' &&
                    note.from() === player &&
                    old(note, remembered))) {
                notes.unregister(note);
            }
            else if (note.kind() === 'call' && note.to() === player) {
                const ally = note.from(), over = !this.allied(player, ally) ||
                    this.atWar(player, note.against()) ||
                    !this.atWar(ally, note.against());
                if (over) {
                    notes.unregister(note);
                }
                else if (old(note, waits)) {
                    this.leave(ally, player);
                }
            }
        });
    }
    /** A computer player's turn: it asks for an alliance it wants, and leaves one it no longer does. */
    manage(player) {
        if (!this._may(player)) {
            return;
        }
        const allies = this.alliesOf(player);
        allies.forEach((ally) => {
            if (!this.wouldAlly(player, ally) &&
                this._game.rng() < this.numbers.leaves) {
                this.leave(player, ally);
            }
        });
        if (allies.length >= this.numbers.most ||
            this._game.rng() >= this.numbers.asks) {
            return;
        }
        const [best] = this._others(player)
            .filter((other) => this.canAlly(player, other) && this.wouldAlly(player, other))
            .sort((a, b) => this._power(b) - this._power(a));
        if (best !== undefined) {
            this.propose(player, best);
        }
    }
    /** A player is out of the game. */
    forget(player) {
        const notes = this.notes();
        notes
            .entries()
            .filter((note) => [note.from(), note.to(), note.against()].includes(player))
            .forEach((note) => notes.unregister(note));
    }
    _make(player, other) {
        (0, declareWar_1.makeAlliance)(this._dependencies, player, other);
        this._forgetBetween(player, other);
        this._tell('made', player, other);
    }
    _call(ally, victim, by) {
        const notes = this.notes();
        if (!notes
            .of('call')
            .some((call) => call.from() === victim &&
            call.to() === ally &&
            call.against() === by)) {
            notes.register(new AllianceNote_1.AllianceNote('call', victim, ally, this._game.turn.value(), by));
            this._tell('called', victim, ally, by);
        }
    }
    _join(player, ally, enemy) {
        const notes = this.notes();
        notes
            .of('call')
            .filter((call) => call.to() === player && call.against() === enemy)
            .forEach((call) => notes.unregister(call));
        if (this.atWar(player, enemy)) {
            return;
        }
        // An alliance with the enemy is left first: a side is taken, and nobody is betrayed.
        this.leave(player, enemy);
        this._joining = true;
        try {
            (0, declareWar_1.declareWar)(this._dependencies, player, enemy, true);
        }
        finally {
            this._joining = false;
        }
        this._tell('joined-war', player, ally, enemy);
    }
    _offer(from, to) {
        return this.notes()
            .of('offer')
            .find((offer) => offer.from() === from && offer.to() === to);
    }
    // Offers and calls between the two. A betrayal is remembered.
    _forgetBetween(player, other) {
        const notes = this.notes();
        notes
            .entries()
            .filter((note) => note.kind() !== 'betrayal' &&
            [note.from(), note.to()].includes(player) &&
            [note.from(), note.to()].includes(other))
            .forEach((note) => notes.unregister(note));
    }
    _automatic(player) {
        var _a, _b;
        return ((_b = (_a = this.options).automatic) === null || _b === void 0 ? void 0 : _b.call(_a, player)) === true;
    }
    _may(player) {
        var _a, _b, _c;
        return (_c = (_b = (_a = this.options).mayAlly) === null || _b === void 0 ? void 0 : _b.call(_a, player)) !== null && _c !== void 0 ? _c : true;
    }
    _others(player) {
        return this._game.players.entries().filter((other) => other !== player);
    }
    _power(player) {
        var _a, _b, _c;
        return (_c = (_b = (_a = this.options).power) === null || _b === void 0 ? void 0 : _b.call(_a, player)) !== null && _c !== void 0 ? _c : (0, standing_1.power)(this._dependencies, player);
    }
    _tell(what, ...players) {
        this._game.engine.emit(`alliance:${what}`, ...players);
    }
}
exports.Alliances = Alliances;
exports.default = Alliances;
//# sourceMappingURL=alliances.js.map