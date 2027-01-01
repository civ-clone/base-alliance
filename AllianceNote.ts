import DataObject, { typeNameOf } from '@civ-clone/core-data-object/DataObject';
import EntityRegistry from '@civ-clone/core-registry/EntityRegistry';
import Player from '@civ-clone/core-player/Player';
import { defineExtension } from '@civ-clone/core-game/Extension';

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
export class AllianceNote extends DataObject {
  private _kind: NoteKind;
  private _from: Player;
  private _to: Player;
  private _against: Player | null;
  private _turn: number;

  constructor(
    kind: NoteKind,
    from: Player,
    to: Player,
    turn: number,
    against: Player | null = null
  ) {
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
  actionKey(): string {
    return this.id();
  }

  kind(): NoteKind {
    return this._kind;
  }

  from(): Player {
    return this._from;
  }

  to(): Player {
    return this._to;
  }

  against(): Player | null {
    return this._against;
  }

  /** Who it is from, and whom it is against, each by civilization. */
  fromCivilization(): string {
    return typeNameOf(this._from.civilization().sourceClass());
  }

  againstCivilization(): string | null {
    return this._against === null
      ? null
      : typeNameOf(this._against.civilization().sourceClass());
  }

  /** The turn it was made. */
  turn(): number {
    return this._turn;
  }

  /** What it tells of is so still. */
  renew(turn: number): void {
    this._turn = turn;
  }
}

export class AllianceNoteRegistry extends EntityRegistry<AllianceNote> {
  constructor() {
    super(AllianceNote);
  }

  of(kind: NoteKind): AllianceNote[] {
    return this.entries().filter((note) => note.kind() === kind);
  }
}

/** What is waiting for an answer and what is remembered, saved with the game. The alliances are diplomacy's own. */
export const allianceNotes = defineExtension('base-alliance:notes', {
  create: () => new AllianceNoteRegistry(),
  disposition: 'state',
});

export default AllianceNote;
