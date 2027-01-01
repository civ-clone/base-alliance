import {
  AllianceNote,
  AllianceNoteRegistry,
  allianceNotes,
} from './AllianceNote';
import {
  activeDeclarations,
  cancelAlliance,
  declareWar,
  makeAlliance,
} from '@civ-clone/base-diplomacy/lib/declareWar';
import { atWar, haveMet, power } from '@civ-clone/base-diplomacy/lib/standing';
import { Betrayed } from './Rules';
import Declaration from '@civ-clone/core-diplomacy/Declaration';
import Dependencies from '@civ-clone/base-diplomacy/lib/Dependencies';
import Game from '@civ-clone/core-game/Game';
import Player from '@civ-clone/core-player/Player';
import ShamPeace from '@civ-clone/library-diplomacy/Declarations/ShamPeace';
import {
  TreatyLevel,
  treatyLevel,
} from '@civ-clone/base-diplomacy/lib/treatyLevel';

export type AllianceNumbers = {
  /** How many allies a computer player would have at once. */
  most: number;
  /** How much stronger than each of two players a third must be for them to ally against it in peacetime. */
  threat: number;
  /** The most of everyone's strength an alliance may come to, as a share, for a computer player to join it. */
  share: number;
  /** The same two for staying in one, which takes less, so that it doesn't come and go with every battle. */
  threatToStay: number;
  shareToStay: number;
  /** The chance each turn that a computer player asks for an alliance it wants, or ends one it no longer does. */
  asks: number;
  leaves: number;
  /** For how many turns nobody would ally with a player who betrayed an ally. */
  remembered: number;
  /** For how many turns an offer stands. */
  offered: number;
  /** For how many turns a person who wouldn't have an alliance isn't asked for it again by the same player. */
  refused: number;
  /** How many turns a person has to answer an ally's call, before the ally takes it that they won't. */
  waits: number;
};

/** First guesses, for a game to change. */
export const NUMBERS: AllianceNumbers = {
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
  waits: 3,
};

export type AllianceOptions = {
  numbers?: Partial<AllianceNumbers>;
  /** Which players decide for themselves: computer players. Nobody, if not given. */
  automatic?: (player: Player) => boolean;
  /** Who may have allies at all: not barbarians, say. Everyone, if not given. */
  mayAlly?: (player: Player) => boolean;
  /** How strong a player is: every unit's attack and defence, if not given. */
  power?: (player: Player) => number;
};

/**
 * A game's alliances, and everything that can be done about them. Made once for a game, and given to `allianceRules`.
 *  The alliance itself is base-diplomacy's `Alliance`, which implies a peace. This is what makes it worth something.
 *
 * What happens is told on the game's engine, for a UI: `alliance:made`, `alliance:ended`, `alliance:offered`,
 *  `alliance:called`, `alliance:joined-war` and `alliance:betrayed`. The player who did it is first, then the other.
 */
export class Alliances {
  readonly numbers: AllianceNumbers;
  readonly options: AllianceOptions;
  private _game: Game;
  private _dependencies: Dependencies;
  // True while an alliance ends by agreement, and while an ally is joining a war: neither is an attack.
  private _parting = false;
  private _joining = false;

  constructor(
    game: Game,
    dependencies: Dependencies,
    options: AllianceOptions = {}
  ) {
    this._game = game;
    this._dependencies = dependencies;
    this.options = options;
    this.numbers = { ...NUMBERS, ...options.numbers };
  }

  notes(): AllianceNoteRegistry {
    return this._game.extension(allianceNotes);
  }

  allied(player: Player, other: Player): boolean {
    return (
      player !== other &&
      treatyLevel(this._dependencies, player, other) === TreatyLevel.Alliance
    );
  }

  alliesOf(player: Player): Player[] {
    return this._others(player).filter((other) => this.allied(player, other));
  }

  /** Whether the two are at war: declared, or met and with no treaty. */
  atWar(player: Player, other: Player): boolean {
    return atWar(this._dependencies, player, other);
  }

  /** Whether `player` and `other` could ally: they have met, aren't at war, and aren't allies already. */
  canAlly(player: Player, other: Player): boolean {
    return (
      player !== other &&
      this._may(player) &&
      this._may(other) &&
      haveMet(this._dependencies, player, other) &&
      !this.atWar(player, other) &&
      !this.allied(player, other)
    );
  }

  /**
   * Whether a computer player would be `other`'s ally, or stay it: when the two have a common enemy, or there is
   *  somebody a good deal stronger than either, and as long as `other` hasn't lately betrayed anyone, neither has as
   *  many allies as it would want, and the two together wouldn't be too strong for anyone to stand up to.
   */
  wouldAlly(player: Player, other: Player): boolean {
    const { most, share, shareToStay, threat, threatToStay } = this.numbers,
      already = this.allied(player, other),
      allies = (one: Player, not: Player): number =>
        this.alliesOf(one).filter((ally) => ally !== not).length,
      strengths = new Map<Player, number>(
        [player, ...this._others(player)]
          .filter((one) => this._may(one))
          .map((one) => [one, this._power(one)])
      ),
      total = [...strengths.values()].reduce((sum, one) => sum + one, 0),
      [ours, theirs] = [player, other].map((one) => strengths.get(one) ?? 0);

    return (
      !this.hasBetrayed(other) &&
      allies(player, other) < most &&
      allies(other, player) < most &&
      ours + theirs <= total * (already ? shareToStay : share) &&
      [...strengths].some(
        ([third, strength]): boolean =>
          third !== player &&
          third !== other &&
          !this.allied(player, third) &&
          !this.allied(other, third) &&
          ((this.atWar(player, third) && this.atWar(other, third)) ||
            strength >
              Math.max(ours, theirs) * (already ? threatToStay : threat))
      )
    );
  }

  /** Whether `player` has gone to war with an ally, and it is still remembered. */
  hasBetrayed(player: Player): boolean {
    return this.notes()
      .of('betrayal')
      .some((note): boolean => note.from() === player);
  }

  /**
   * `by` asks `to` for an alliance: `'made'` or `'refused'` by a computer player, `'asked'` of a person, who answers
   *  with `answer`, or `null` when it can't be asked. Two people who have asked each other have made one.
   */
  propose(by: Player, to: Player): 'made' | 'refused' | 'asked' | null {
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
      this.notes().register(
        new AllianceNote('offer', by, to, this._game.turn.value())
      );
      this._tell('offered', by, to);
    }

    return 'asked';
  }

  /**
   * `player`'s answer to an alliance `from` offered. Whether they are allies now: a computer player who no longer wants
   *  what it asked for doesn't have it.
   */
  answer(player: Player, from: Player, accept: boolean): boolean {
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

  /** `player` ends its alliance with `other`, openly: they stay at peace, and nobody holds it against them. */
  leave(player: Player, other: Player): void {
    if (!this.allied(player, other)) {
      return;
    }

    this._parting = true;

    try {
      cancelAlliance(this._dependencies, player, other);
    } finally {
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
   *  the blow or by whoever was struck first, does nothing more. Nor does one against a player who started a war
   *  that is still on, by somebody at peace with whoever they started it with: they have brought that on themselves.
   */
  attacked(by: Player, victim: Player): void {
    if (
      this._joining ||
      // Whoever it finished off is out of the game before the battle that did it is told of: there is no war to join.
      !this._plays(by) ||
      !this._plays(victim) ||
      this._war(by, victim) !== undefined
    ) {
      return;
    }

    if (this._startedOne(victim, by)) {
      this._remember(victim, by);

      return;
    }

    this._remember(by, victim);

    this.alliesOf(victim)
      .filter(
        (ally) =>
          ally !== by &&
          haveMet(this._dependencies, ally, by) &&
          !this.atWar(ally, by)
      )
      .forEach((ally): void => {
        if (!this._automatic(ally)) {
          this._call(ally, victim, by);
        } else if (this.allied(ally, by)) {
          this.leave(ally, by);
        } else {
          this._join(ally, victim, by);
        }
      });
  }

  /** `by` has broken a peace with `victim` by attacking it. Any war they had before that peace was another one. */
  brokePeace(by: Player, victim: Player): void {
    const before = this._war(by, victim);

    if (!this._joining && before !== undefined) {
      this.notes().unregister(before);
    }

    this.attacked(by, victim);
  }

  /** The two have fought, `by` attacking: where no treaty stood between them, that is how a war is seen to start. */
  fought(by: Player, victim: Player): void {
    if (this.atWar(by, victim)) {
      this.attacked(by, victim);
    }
  }

  /** `player` answers its ally `ally`'s call to war. Whether there was one, and it went. */
  join(player: Player, ally: Player): boolean {
    const calls = this.notes()
      .of('call')
      .filter((call) => call.from() === ally && call.to() === player);

    calls.forEach((call): void => this._join(player, ally, call.against()!));

    return calls.length > 0;
  }

  /** `by` has ended its alliance with `ally` by attacking it. */
  betray(by: Player, ally: Player): void {
    if (this._parting) {
      return;
    }

    const notes = this.notes();

    this._forgetBetween(by, ally);
    notes.register(
      new AllianceNote('betrayal', by, ally, this._game.turn.value())
    );
    this._tell('betrayed', by, ally);

    // Nobody is safe with such an ally. Those who decide for themselves say so.
    this.alliesOf(by)
      .filter((other) => other !== ally && this._automatic(other))
      .forEach((other): void => this.leave(other, by));

    this._game.rules.process(Betrayed, by, ally);
  }

  /**
   * What `player`'s turn starts with: what has gone unanswered too long, or is long past, is dropped. An ally whose
   *  call `player` hasn't answered leaves them. Nor does `player` only pretend to keep the peace with an ally.
   */
  tidy(player: Player): void {
    this.alliesOf(player).forEach((ally): void => this._mean(player, ally));

    const turn = this._game.turn.value(),
      { offered, refused, remembered, waits } = this.numbers,
      notes = this.notes(),
      old = (note: AllianceNote, turns: number): boolean =>
        turn - note.turn() >= turns;

    notes
      .entries()
      .slice()
      .forEach((note): void => {
        if (note.kind() === 'offer' && note.to() === player) {
          if (!this._stands(note)) {
            notes.unregister(note);
          } else if (old(note, offered)) {
            notes.unregister(note);
            this._refused(note);
          }
        } else if (
          (note.kind() === 'refusal' &&
            note.to() === player &&
            old(note, refused)) ||
          (note.kind() === 'betrayal' &&
            note.from() === player &&
            old(note, remembered)) ||
          (note.kind() === 'war' &&
            (!this._plays(note.from()) ||
              !this._plays(note.to()) ||
              !this.atWar(note.from(), note.to())))
        ) {
          notes.unregister(note);
        } else if (note.kind() === 'call' && note.to() === player) {
          const ally = note.from(),
            over =
              !this.allied(player, ally) ||
              this.atWar(player, note.against()!) ||
              !this.atWar(ally, note.against()!);

          if (over) {
            notes.unregister(note);
          } else if (old(note, waits)) {
            this.leave(ally, player);
          }
        }
      });
  }

  /** A computer player's turn: it asks for an alliance it wants, and leaves one it no longer does. */
  manage(player: Player): void {
    if (!this._may(player)) {
      return;
    }

    const allies = this.alliesOf(player);

    allies.forEach((ally): void => {
      if (
        !this.wouldAlly(player, ally) &&
        this._game.rng() < this.numbers.leaves
      ) {
        this.leave(player, ally);
      }
    });

    if (
      allies.length >= this.numbers.most ||
      this._game.rng() >= this.numbers.asks
    ) {
      return;
    }

    const [best] = this._others(player)
      .filter(
        (other) =>
          this.canAlly(player, other) &&
          !this.notes()
            .of('refusal')
            .some((note) => note.from() === player && note.to() === other) &&
          this.wouldAlly(player, other)
      )
      .sort((a, b): number => this._power(b) - this._power(a));

    if (best !== undefined) {
      this.propose(player, best);
    }
  }

  /** A player is out of the game. Whoever betrayed them is still known for it. */
  forget(player: Player): void {
    const notes = this.notes();

    notes
      .entries()
      .filter(
        (note) =>
          note.from() === player ||
          (note.kind() !== 'betrayal' &&
            [note.to(), note.against()].includes(player))
      )
      .forEach((note): void => notes.unregister(note));
  }

  private _make(player: Player, other: Player): void {
    makeAlliance(this._dependencies, player, other);
    this._mean(player, other);
    this._forgetBetween(player, other);
    this._tell('made', player, other);
  }

  private _call(ally: Player, victim: Player, by: Player): void {
    const notes = this.notes();

    if (
      !notes
        .of('call')
        .some(
          (call) =>
            call.from() === victim &&
            call.to() === ally &&
            call.against() === by
        )
    ) {
      notes.register(
        new AllianceNote('call', victim, ally, this._game.turn.value(), by)
      );
      this._tell('called', victim, ally, by);
    }
  }

  private _join(player: Player, ally: Player, enemy: Player): void {
    const notes = this.notes();

    notes
      .of('call')
      .filter((call) => call.to() === player && call.against() === enemy)
      .forEach((call): void => notes.unregister(call));

    if (this.atWar(player, enemy)) {
      return;
    }

    // An alliance with the enemy is left first: a side is taken, and nobody is betrayed.
    this.leave(player, enemy);
    this._remember(enemy, player);
    this._joining = true;

    try {
      declareWar(this._dependencies, player, enemy, true);
    } finally {
      this._joining = false;
    }

    this._tell('joined-war', player, ally, enemy);
  }

  // Whether what was offered could still be had, and is still wanted by whoever asked.
  private _stands(offer: AllianceNote): boolean {
    const from = offer.from(),
      to = offer.to();

    return (
      this.canAlly(from, to) &&
      (!this._automatic(from) || this.wouldAlly(from, to))
    );
  }

  private _refused(offer: AllianceNote): void {
    this.notes().register(
      new AllianceNote(
        'refusal',
        offer.from(),
        offer.to(),
        this._game.turn.value()
      )
    );
  }

  // Allies mean to keep the peace between them, whatever either meant by it before.
  private _mean(player: Player, other: Player): void {
    activeDeclarations(this._dependencies, ShamPeace, player, other).forEach(
      (sham: Declaration): void => sham.expire()
    );
  }

  private _war(player: Player, other: Player): AllianceNote | undefined {
    return this.notes()
      .of('war')
      .find(
        (war) =>
          [war.from(), war.to()].includes(player) &&
          [war.from(), war.to()].includes(other)
      );
  }

  private _remember(by: Player, victim: Player): void {
    if (this._war(by, victim) === undefined) {
      this.notes().register(
        new AllianceNote('war', by, victim, this._game.turn.value())
      );
    }
  }

  // Whether `player` started a war that is still on, with somebody `not` isn't at war with.
  private _startedOne(player: Player, not: Player): boolean {
    return this.notes()
      .of('war')
      .some(
        (war) =>
          war.from() === player &&
          war.to() !== not &&
          this.atWar(player, war.to()) &&
          !this.atWar(not, war.to())
      );
  }

  private _offer(from: Player, to: Player): AllianceNote | undefined {
    return this.notes()
      .of('offer')
      .find((offer) => offer.from() === from && offer.to() === to);
  }

  // Offers and calls between the two. A betrayal is remembered, and who started a war while it lasts.
  private _forgetBetween(player: Player, other: Player): void {
    const notes = this.notes();

    notes
      .entries()
      .filter(
        (note) =>
          ['offer', 'call', 'refusal'].includes(note.kind()) &&
          [note.from(), note.to()].includes(player) &&
          [note.from(), note.to()].includes(other)
      )
      .forEach((note): void => notes.unregister(note));
  }

  private _automatic(player: Player): boolean {
    return this.options.automatic?.(player) === true;
  }

  private _plays(player: Player): boolean {
    return this._game.players.includes(player);
  }

  private _may(player: Player): boolean {
    return this.options.mayAlly?.(player) ?? true;
  }

  private _others(player: Player): Player[] {
    return this._game.players.entries().filter((other) => other !== player);
  }

  private _power(player: Player): number {
    return this.options.power?.(player) ?? power(this._dependencies, player);
  }

  private _tell(what: string, ...players: Player[]): void {
    this._game.engine.emit(`alliance:${what}`, ...players);
  }
}

export default Alliances;
