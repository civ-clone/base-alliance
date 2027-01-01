import Player from '@civ-clone/core-player/Player';
import Rule from '@civ-clone/core-rule/Rule';
/** `by` has gone to war with `ally`, its ally until now: for a game to say what that costs. */
export declare class Betrayed extends Rule<[by: Player, ally: Player], void> {
}
export default Betrayed;
