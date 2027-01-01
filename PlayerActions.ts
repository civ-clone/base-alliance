import AllianceNote from './AllianceNote';
import Player from '@civ-clone/core-player/Player';
import PlayerAction from '@civ-clone/core-player/PlayerAction';

// What a person may do about alliances. None is mandatory, so nobody is held up by them. Computer players see to theirs
//  with `Alliances#manage`.

/** A player can ask somebody for an alliance (`Alliances#propose`): whom, whoever takes it says. */
export class ProposeAlliance extends PlayerAction<null> {
  constructor(player: Player) {
    super(player, null);
  }
}

/** A player can end an alliance openly (`Alliances#leave`): with whom, whoever takes it says. */
export class LeaveAlliance extends PlayerAction<null> {
  constructor(player: Player) {
    super(player, null);
  }
}

/** An alliance a player has been offered, or an ally's call to war, for them to answer: one for each (`Alliances#reply`). */
export class AnswerAlliance extends PlayerAction<AllianceNote> {}
