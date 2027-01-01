import AllianceNote from './AllianceNote';
import Player from '@civ-clone/core-player/Player';
import PlayerAction from '@civ-clone/core-player/PlayerAction';
/** A player can ask somebody for an alliance (`Alliances#propose`): whom, whoever takes it says. */
export declare class ProposeAlliance extends PlayerAction<null> {
  constructor(player: Player);
}
/** A player can end an alliance openly (`Alliances#leave`): with whom, whoever takes it says. */
export declare class LeaveAlliance extends PlayerAction<null> {
  constructor(player: Player);
}
/** An alliance a player has been offered, or an ally's call to war, for them to answer: one for each (`Alliances#reply`). */
export declare class AnswerAlliance extends PlayerAction<AllianceNote> {}
