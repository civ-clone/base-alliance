import DataObject from '@civ-clone/core-data-object/DataObject';
import EntityRegistry from '@civ-clone/core-registry/EntityRegistry';
import Player from '@civ-clone/core-player/Player';
/**
 * - `offer`: `from` has asked `to`, a person, for an alliance, and waits for an answer.
 * - `call`: `from` has called on `to`, a person, to join its war with `against`.
 * - `betrayal`: `from` went to war with `to`, its ally.
 * - `refusal`: `to`, a person, turned down an alliance with `from`, or never answered.
 * - `war`: `from` started the war it has with `to`, or `to` joined one that `from` started: for `against`, if an ally of
 *   theirs called them to it.
 * - `foes`: the two are at war, or were as late as its turn.
 */
export type NoteKind =
  | 'offer'
  | 'call'
  | 'betrayal'
  | 'refusal'
  | 'war'
  | 'foes';
/** Something between two players that an alliance leaves to be answered, or remembered. */
export declare class AllianceNote extends DataObject {
  private _kind;
  private _from;
  private _to;
  private _against;
  private _turn;
  constructor(
    kind: NoteKind,
    from: Player,
    to: Player,
    turn: number,
    against?: Player | null
  );
  /**
   * What it is to a page that is told of it with the action that answers it: itself. An action's value is otherwise taken
   *  for something the page has been sent already, and sent as no more than its id, and this is sent nowhere else.
   */
  actionKey(): string;
  kind(): NoteKind;
  from(): Player;
  to(): Player;
  against(): Player | null;
  /** Who it is from, and whom it is against, each by civilization. */
  fromCivilization(): string;
  againstCivilization(): string | null;
  /** The turn it was made. */
  turn(): number;
  /** What it tells of is so still. */
  renew(turn: number): void;
}
export declare class AllianceNoteRegistry extends EntityRegistry<AllianceNote> {
  constructor();
  of(kind: NoteKind): AllianceNote[];
}
/** What is waiting for an answer and what is remembered, saved with the game. The alliances are diplomacy's own. */
export declare const allianceNotes: import('@civ-clone/core-game/Extension').Extension<AllianceNoteRegistry>;
export default AllianceNote;
