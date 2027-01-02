"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Alliances = exports.NUMBERS = void 0;
const AllianceNote_1 = require("./AllianceNote");
const declareWar_1 = require("@civ-clone/base-diplomacy/lib/declareWar");
const standing_1 = require("@civ-clone/base-diplomacy/lib/standing");
const shamPeace_1 = require("@civ-clone/base-diplomacy/lib/shamPeace");
const Rules_1 = require("./Rules");
const ShamPeace_1 = require("@civ-clone/library-diplomacy/Declarations/ShamPeace");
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
    refused: 15,
    estranged: 10,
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
        // Who is ending a treaty just now because a deal with somebody else says to, and with whom that deal is.
        this._deal = null;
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
    /** Whether `player` has quietly dropped its peace with `other`, who doesn't know until the first blow. */
    hidesWar(player, other) {
        return (0, shamPeace_1.sneakAttack)(this._dependencies, player, other) !== null;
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
     *  somebody a good deal stronger than either, and as long as `other` hasn't lately betrayed anyone, the two haven't
     *  just been at war, neither has as many allies as it would want, and the two together wouldn't be too strong for anyone to stand up to.
     *  Nor would it if the game says it isn't `willing`.
     */
    wouldAlly(player, other) {
        var _a, _b, _c;
        const { most, share, shareToStay, threat, threatToStay } = this.numbers, already = this.allied(player, other), allies = (one, not) => this.alliesOf(one).filter((ally) => ally !== not).length, strengths = new Map([player, ...this._others(player)]
            .filter((one) => this._may(one))
            .map((one) => [one, this._power(one)])), total = [...strengths.values()].reduce((sum, one) => sum + one, 0), [ours, theirs] = [player, other].map((one) => { var _a; return (_a = strengths.get(one)) !== null && _a !== void 0 ? _a : 0; });
        return (((_c = (_b = (_a = this.options).willing) === null || _b === void 0 ? void 0 : _b.call(_a, player, other)) !== null && _c !== void 0 ? _c : true) &&
            !this.hasBetrayed(other) &&
            (already || !this._estranged(player, other)) &&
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
        // To say it can't be asked would give a quietly dropped peace away.
        if (this.hidesWar(to, by)) {
            return 'refused';
        }
        if (!this.canAlly(by, to)) {
            return null;
        }
        // A computer player who asked some turns ago may think otherwise by now.
        if (!this._automatic(to) && this._offer(to, by) !== undefined) {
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
    /**
     * `player`'s answer to an alliance `from` offered. Whether they are allies now: a computer player who no longer wants
     *  what it asked for doesn't have it.
     */
    answer(player, from, accept) {
        const offer = this._offer(from, player);
        if (offer === undefined) {
            return false;
        }
        this.notes().unregister(offer);
        if (!accept) {
            this._refused(offer);
            return false;
        }
        if (!this._stands(offer)) {
            return false;
        }
        this._make(player, from);
        return true;
    }
    /** Everyone `player` has met who could have allies. */
    known(player) {
        return this._others(player).filter((other) => this._may(other) && (0, standing_1.haveMet)(this._dependencies, player, other));
    }
    /** Whether `player` has asked `other`, a person, for an alliance, and has had no answer yet. */
    hasAsked(player, other) {
        const offer = this._offer(player, other);
        return offer !== undefined && this._stands(offer);
    }
    /** What `player` has to answer: alliances offered and calls to war, those that still stand. */
    toAnswer(player) {
        return [
            ...this.notes()
                .of('call')
                .filter((call) => call.to() === player && this._isOn(call)),
            ...this.notes()
                .of('offer')
                .filter((offer) => offer.to() === player && this._stands(offer)),
        ];
    }
    /** How many more of its player's turns there are to answer `note` in, this one included. */
    turnsToAnswer(note) {
        const { offered, waits } = this.numbers;
        return Math.max(1, note.turn() +
            (note.kind() === 'call' ? waits : offered) -
            this._game.turn.value());
    }
    /**
     * `player`'s answer to `note`: an alliance is made or turned down, and a call to war is gone to, or refused, which ends
     *  the alliance there and then. Whether it was theirs to answer.
     */
    reply(player, note, accept) {
        if (!this.toAnswer(player).includes(note)) {
            return false;
        }
        if (note.kind() === 'offer') {
            this.answer(player, note.from(), accept);
        }
        else if (accept) {
            this._join(player, note.from(), note.against());
        }
        else {
            this.leave(player, note.from());
        }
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
     *  `by`'s ally too, when it leaves that alliance and fights neither. A person is called on (`join`).
     *
     * Who started the war is remembered for as long as it lasts, so the same war told of again, by a declaration after
     *  the blow or by whoever was struck first, does nothing more. Nor is anyone called out against a player who joins a
     *  war on the other side from whoever started it, asked to by an ally's call or in a deal.
     */
    attacked(by, victim) {
        [this._offer(by, victim), this._offer(victim, by)].forEach((offer) => void (offer && this.notes().unregister(offer)));
        if (this._joining ||
            // Whoever it finished off is out of the game before the battle that did it is told of: there is no war to join.
            !this._plays(by) ||
            !this._plays(victim) ||
            this._war(by, victim) !== undefined) {
            return;
        }
        // Called on, and gone to war without waiting to be asked how.
        const [call] = this._callsAgainst(by, victim);
        if (call !== undefined || this._askedAgainst(by, victim)) {
            this._callsAgainst(by, victim).forEach((one) => this.notes().unregister(one));
            this._remember(victim, by, call === null || call === void 0 ? void 0 : call.from());
            if (call !== undefined) {
                this._tell('joined-war', by, call.from(), victim);
            }
            return;
        }
        this._remember(by, victim);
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
    /** `by` has broken a treaty with `victim` by attacking it. Any war they had before that was another one. */
    brokePeace(by, victim) {
        if (!this._joining) {
            this._forgetWar(by, victim);
        }
        this.attacked(by, victim);
    }
    /** Until `dealEnds`, a treaty `by` ends is one that a deal with `asker` says to. */
    dealBegins(by, asker) {
        this._deal = { by, asker };
    }
    dealEnds() {
        this._deal = null;
    }
    /** The two have fought, `by` attacking: where no treaty stood between them, that is how a war is seen to start. */
    fought(by, victim) {
        if (this.atWar(by, victim)) {
            this.attacked(by, victim);
        }
    }
    /** `player` answers its ally `ally`'s call to war. Whether there was one, for a war still on, and it went. */
    join(player, ally) {
        const calls = this.notes()
            .of('call')
            .filter((call) => call.from() === ally && call.to() === player);
        return (calls.filter((call) => {
            if (!this._isOn(call)) {
                this.notes().unregister(call);
                return false;
            }
            this._join(player, ally, call.against());
            return true;
        }).length > 0);
    }
    /**
     * `by` has ended its alliance with `ally` by attacking it: a betrayal, unless `ally` started a war with another ally of
     *  `by`'s, who called on them. Then `by` has had to take a side. Nobody else's asking excuses it, in a deal or not.
     */
    betray(by, ally) {
        var _a;
        if (this._parting) {
            return;
        }
        const notes = this.notes();
        // The peace beside the alliance may have ended first, and the call been answered by it (`attacked`).
        if (this._callsAgainst(by, ally).length > 0 ||
            ((_a = this._war(by, ally)) === null || _a === void 0 ? void 0 : _a.against())) {
            this._forgetBetween(by, ally);
            this._tell('ended', by, ally);
            return;
        }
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
     *  call `player` hasn't answered leaves them. Nor does `player` only pretend to keep the peace with an ally.
     */
    tidy(player) {
        this.alliesOf(player).forEach((ally) => this._mean(player, ally));
        const turn = this._game.turn.value(), { estranged, offered, refused, remembered, waits } = this.numbers, notes = this.notes(), old = (note, turns) => turn - note.turn() >= turns;
        this._others(player)
            .filter((other) => this._may(other) && this.atWar(player, other))
            .forEach((foe) => {
            const known = this._foes(player, foe);
            if (known === undefined) {
                notes.register(new AllianceNote_1.AllianceNote('foes', player, foe, turn));
            }
            else {
                known.renew(turn);
            }
        });
        notes
            .entries()
            .slice()
            .forEach((note) => {
            if (note.kind() === 'offer' && note.to() === player) {
                if (!this._stands(note)) {
                    notes.unregister(note);
                }
                else if (old(note, offered)) {
                    notes.unregister(note);
                    this._refused(note);
                }
            }
            else if ((note.kind() === 'refusal' &&
                note.to() === player &&
                old(note, refused)) ||
                (note.kind() === 'betrayal' &&
                    note.from() === player &&
                    old(note, remembered)) ||
                (note.kind() === 'foes' && old(note, estranged)) ||
                (note.kind() === 'war' &&
                    (!this._plays(note.from()) ||
                        !this._plays(note.to()) ||
                        !this.atWar(note.from(), note.to())))) {
                notes.unregister(note);
            }
            else if (note.kind() === 'call' && note.to() === player) {
                if (!this._isOn(note)) {
                    notes.unregister(note);
                }
                else if (old(note, waits)) {
                    this.leave(note.from(), player);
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
            .filter((other) => this.canAlly(player, other) &&
            !this.notes()
                .of('refusal')
                .some((note) => note.from() === player && note.to() === other) &&
            this.wouldAlly(player, other))
            .sort((a, b) => this._power(b) - this._power(a));
        if (best !== undefined) {
            this.propose(player, best);
        }
    }
    /**
     * A player is out of the game. Whoever betrayed them is still known for it. A call against them stands until whoever
     *  was called has their next turn: theirs may be the blow that did it, and the treaties it ends are still to come.
     *  And a war an ally joined at their call goes on without them, started by whoever it was.
     */
    forget(player) {
        const notes = this.notes();
        notes
            .entries()
            .filter((note) => note.from() === player ||
            (note.kind() !== 'betrayal' && note.to() === player))
            .forEach((note) => notes.unregister(note));
    }
    /**
     * Makes the two allies as things stand, whatever either would say: for what a story brings about. Whether they are now:
     *  not if they couldn't ally (`canAlly`). It is an alliance like any other after that: a computer player leaves one it
     *  wouldn't have made (`wouldAlly`), in its own time, unless `numbers.leaves` is 0.
     */
    bind(player, other) {
        if (this._plays(player) &&
            this._plays(other) &&
            this.canAlly(player, other)) {
            this._make(player, other);
        }
        return this.allied(player, other);
    }
    /**
     * `player` joins the war its ally `ally` has with `enemy`, called on or not. Whether it is at war with them now: not if
     *  it has never met them. Where `ally` started that war, `player` is taking part in an attack, and whoever is allied
     *  with `enemy` comes to its defence.
     */
    joinWar(player, ally, enemy) {
        var _a;
        if (this._plays(enemy) &&
            this.allied(player, ally) &&
            this.atWar(ally, enemy) &&
            (0, standing_1.haveMet)(this._dependencies, player, enemy) &&
            !this.atWar(player, enemy)) {
            if (((_a = this._war(ally, enemy)) === null || _a === void 0 ? void 0 : _a.from()) === ally) {
                this.leave(player, enemy);
                this._forgetWar(player, enemy);
                (0, declareWar_1.declareWar)(this._dependencies, player, enemy, true);
                this.attacked(player, enemy);
                this._tell('joined-war', player, ally, enemy);
            }
            else {
                this._join(player, ally, enemy);
            }
        }
        return this.atWar(player, enemy);
    }
    _make(player, other) {
        (0, declareWar_1.makeAlliance)(this._dependencies, player, other);
        this._forgetWar(player, other);
        this._mean(player, other);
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
        // Any they had before, since made up, was another one.
        this._forgetWar(player, enemy);
        this._remember(enemy, player, ally);
        this._joining = true;
        try {
            (0, declareWar_1.declareWar)(this._dependencies, player, enemy, true);
        }
        finally {
            this._joining = false;
        }
        this._tell('joined-war', player, ally, enemy);
    }
    // Whether what was offered could still be had, and is still wanted by whoever asked.
    _stands(offer) {
        const from = offer.from(), to = offer.to();
        return (this.canAlly(from, to) &&
            (!this._automatic(from) || this.wouldAlly(from, to)));
    }
    _refused(offer) {
        this.notes().register(new AllianceNote_1.AllianceNote('refusal', offer.from(), offer.to(), this._game.turn.value()));
    }
    // Allies mean to keep the peace between them, whatever either meant by it before.
    _mean(player, other) {
        (0, declareWar_1.activeDeclarations)(this._dependencies, ShamPeace_1.default, player, other).forEach((sham) => sham.expire());
    }
    _war(player, other) {
        return this._between('war', player, other);
    }
    _foes(player, other) {
        return this._between('foes', player, other);
    }
    // Whether the two were at war too lately to be allies now. Not asked of a person, who may forgive whom they like.
    _estranged(player, other) {
        const foes = this._foes(player, other);
        return (foes !== undefined &&
            this._game.turn.value() - foes.turn() < this.numbers.estranged);
    }
    _between(kind, player, other) {
        return this.notes()
            .of(kind)
            .find((note) => [note.from(), note.to()].includes(player) &&
            [note.from(), note.to()].includes(other));
    }
    _remember(by, victim, calledBy = null) {
        if (this._war(by, victim) === undefined) {
            this.notes().register(new AllianceNote_1.AllianceNote('war', by, victim, this._game.turn.value(), calledBy));
        }
    }
    _forgetWar(player, other) {
        const war = this._war(player, other);
        if (war !== undefined) {
            this.notes().unregister(war);
        }
    }
    // Whether the war `player` is called to is still there to go to.
    _isOn(call) {
        const against = call.against();
        return (this._plays(against) &&
            this.allied(call.to(), call.from()) &&
            this.atWar(call.from(), against) &&
            !this.atWar(call.to(), against));
    }
    _callsAgainst(player, enemy) {
        return this.notes()
            .of('call')
            .filter((call) => call.to() === player && call.against() === enemy);
    }
    // Whether `player` is ending its treaty with `enemy` for somebody `enemy` started a war with.
    _askedAgainst(player, enemy) {
        var _a, _b;
        return (((_a = this._deal) === null || _a === void 0 ? void 0 : _a.by) === player &&
            this.atWar(this._deal.asker, enemy) &&
            ((_b = this._war(this._deal.asker, enemy)) === null || _b === void 0 ? void 0 : _b.from()) === enemy);
    }
    _offer(from, to) {
        return this.notes()
            .of('offer')
            .find((offer) => offer.from() === from && offer.to() === to);
    }
    // Offers and calls between the two. A betrayal is remembered, and who started a war while it lasts.
    _forgetBetween(player, other) {
        const notes = this.notes();
        notes
            .entries()
            .filter((note) => ['offer', 'call', 'refusal'].includes(note.kind()) &&
            [note.from(), note.to()].includes(player) &&
            [note.from(), note.to()].includes(other))
            .forEach((note) => notes.unregister(note));
    }
    _automatic(player) {
        var _a, _b;
        return ((_b = (_a = this.options).automatic) === null || _b === void 0 ? void 0 : _b.call(_a, player)) === true;
    }
    _plays(player) {
        return this._game.players.includes(player);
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