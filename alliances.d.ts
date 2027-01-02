import { AllianceNote, AllianceNoteRegistry } from './AllianceNote';
import Dependencies from '@civ-clone/base-diplomacy/lib/Dependencies';
import Game from '@civ-clone/core-game/Game';
import Player from '@civ-clone/core-player/Player';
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
  /** For how many turns after a war a computer player wouldn't ally with whoever it was with. */
  estranged: number;
  /** How many turns a person has to answer an ally's call, before the ally takes it that they won't. */
  waits: number;
};
/** First guesses, for a game to change. */
export declare const NUMBERS: AllianceNumbers;
export type AllianceOptions = {
  numbers?: Partial<AllianceNumbers>;
  /** Which players decide for themselves: computer players. Nobody, if not given. */
  automatic?: (player: Player) => boolean;
  /** Who may have allies at all: not barbarians, say. Everyone, if not given. */
  mayAlly?: (player: Player) => boolean;
  /**
   * Whether a computer player would hear of an alliance with `other` at all, whatever it would gain: for a story in which
   *  somebody has to be won over first. Anyone, if not given.
   */
  willing?: (player: Player, other: Player) => boolean;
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
export declare class Alliances {
  readonly numbers: AllianceNumbers;
  readonly options: AllianceOptions;
  private _game;
  private _dependencies;
  private _parting;
  private _joining;
  private _deal;
  constructor(
    game: Game,
    dependencies: Dependencies,
    options?: AllianceOptions
  );
  notes(): AllianceNoteRegistry;
  allied(player: Player, other: Player): boolean;
  alliesOf(player: Player): Player[];
  /** Whether the two are at war: declared, or met and with no treaty. */
  atWar(player: Player, other: Player): boolean;
  /** Whether `player` has quietly dropped its peace with `other`, who doesn't know until the first blow. */
  hidesWar(player: Player, other: Player): boolean;
  /** Whether `player` and `other` could ally: they have met, aren't at war, and aren't allies already. */
  canAlly(player: Player, other: Player): boolean;
  /**
   * Whether a computer player would be `other`'s ally, or stay it: when the two have a common enemy, or there is
   *  somebody a good deal stronger than either, and as long as `other` hasn't lately betrayed anyone, the two haven't
   *  just been at war, neither has as many allies as it would want, and the two together wouldn't be too strong for anyone to stand up to.
   *  Nor would it if the game says it isn't `willing`.
   */
  wouldAlly(player: Player, other: Player): boolean;
  /** Whether `player` has gone to war with an ally, and it is still remembered. */
  hasBetrayed(player: Player): boolean;
  /**
   * `by` asks `to` for an alliance: `'made'` or `'refused'` by a computer player, `'asked'` of a person, who answers
   *  with `answer`, or `null` when it can't be asked. Two people who have asked each other have made one.
   */
  propose(by: Player, to: Player): 'made' | 'refused' | 'asked' | null;
  /**
   * `player`'s answer to an alliance `from` offered. Whether they are allies now: a computer player who no longer wants
   *  what it asked for doesn't have it.
   */
  answer(player: Player, from: Player, accept: boolean): boolean;
  /** Everyone `player` has met who could have allies. */
  known(player: Player): Player[];
  /** Whether `player` has asked `other`, a person, for an alliance, and has had no answer yet. */
  hasAsked(player: Player, other: Player): boolean;
  /** What `player` has to answer: alliances offered and calls to war, those that still stand. */
  toAnswer(player: Player): AllianceNote[];
  /** How many more of its player's turns there are to answer `note` in, this one included. */
  turnsToAnswer(note: AllianceNote): number;
  /**
   * `player`'s answer to `note`: an alliance is made or turned down, and a call to war is gone to, or refused, which ends
   *  the alliance there and then. Whether it was theirs to answer.
   */
  reply(player: Player, note: AllianceNote, accept: boolean): boolean;
  /** `player` ends its alliance with `other`, openly: they stay at peace, and nobody holds it against them. */
  leave(player: Player, other: Player): void;
  /**
   * `by` has gone to war with `victim`, whose allies come to its defence: a computer player at once, unless it is
   *  `by`'s ally too, when it leaves that alliance and fights neither. A person is called on (`join`).
   *
   * Who started the war is remembered for as long as it lasts, so the same war told of again, by a declaration after
   *  the blow or by whoever was struck first, does nothing more. Nor is anyone called out against a player who joins a
   *  war on the other side from whoever started it, asked to by an ally's call or in a deal.
   */
  attacked(by: Player, victim: Player): void;
  /** `by` has broken a treaty with `victim` by attacking it. Any war they had before that was another one. */
  brokePeace(by: Player, victim: Player): void;
  /** Until `dealEnds`, a treaty `by` ends is one that a deal with `asker` says to. */
  dealBegins(by: Player, asker: Player): void;
  dealEnds(): void;
  /** The two have fought, `by` attacking: where no treaty stood between them, that is how a war is seen to start. */
  fought(by: Player, victim: Player): void;
  /** `player` answers its ally `ally`'s call to war. Whether there was one, for a war still on, and it went. */
  join(player: Player, ally: Player): boolean;
  /**
   * `by` has ended its alliance with `ally` by attacking it: a betrayal, unless `ally` started a war with another ally of
   *  `by`'s, who called on them. Then `by` has had to take a side. Nobody else's asking excuses it, in a deal or not.
   */
  betray(by: Player, ally: Player): void;
  /**
   * What `player`'s turn starts with: what has gone unanswered too long, or is long past, is dropped. An ally whose
   *  call `player` hasn't answered leaves them. Nor does `player` only pretend to keep the peace with an ally.
   */
  tidy(player: Player): void;
  /** A computer player's turn: it asks for an alliance it wants, and leaves one it no longer does. */
  manage(player: Player): void;
  /**
   * A player is out of the game. Whoever betrayed them is still known for it. A call against them stands until whoever
   *  was called has their next turn: theirs may be the blow that did it, and the treaties it ends are still to come.
   *  And a war an ally joined at their call goes on without them, started by whoever it was.
   */
  forget(player: Player): void;
  /**
   * Makes the two allies as things stand, whatever either would say: for what a story brings about. Whether they are now:
   *  not if they couldn't ally (`canAlly`). It is an alliance like any other after that: a computer player leaves one it
   *  wouldn't have made (`wouldAlly`), in its own time, unless `numbers.leaves` is 0.
   */
  bind(player: Player, other: Player): boolean;
  /**
   * `player` joins the war its ally `ally` has with `enemy`, called on or not. Whether it is at war with them now: not if
   *  it has never met them. Where `ally` started that war, `player` is taking part in an attack, and whoever is allied
   *  with `enemy` comes to its defence.
   */
  joinWar(player: Player, ally: Player, enemy: Player): boolean;
  private _make;
  private _call;
  private _join;
  private _stands;
  private _refused;
  private _mean;
  private _war;
  private _foes;
  private _estranged;
  private _between;
  private _remember;
  private _forgetWar;
  private _isOn;
  private _callsAgainst;
  private _askedAgainst;
  private _offer;
  private _forgetBetween;
  private _automatic;
  private _plays;
  private _may;
  private _others;
  private _power;
  private _tell;
}
export default Alliances;
