import AllianceNote from './AllianceNote';
import Alliances from './alliances';
import Player from '@civ-clone/core-player/Player';
/** Something another player waits for an answer to: plain data, for a page to word. */
export type ReportedNote = {
  /** The note's id: what an answer says it is for. */
  id: string;
  kind: 'offer' | 'call';
  /** Whom a call is against, by civilization. */
  against: string | null;
  /** How many more turns there are to answer it, this one included. */
  turns: number;
};
/** Another player, as `player` is told of them. */
export type ReportedPower = {
  /** The player's id: what an order says it is for. */
  id: string;
  civilization: string;
  /** A ceasefire is a peace, for as long as it lasts. */
  relation: 'ally' | 'peace' | 'war';
  /** Who their other allies are, of those `player` has met, by civilization. */
  allies: string[];
  /** Whether they are remembered for going to war with an ally. */
  betrayed: boolean;
  /** Whether they can be asked for an alliance now: not while they haven't answered the last time. */
  canAsk: boolean;
  /** Whether they'd have it: `null` for a person, who says for themself. */
  willing: boolean | null;
  /** Whether they have been asked, and haven't answered. */
  asked: boolean;
  /** What they wait for an answer to. */
  notes: ReportedNote[];
};
export declare const reportedNote: (
  alliances: Alliances,
  note: AllianceNote
) => ReportedNote;
/** What `player` is told of everyone they have met who could have allies: how each stands with them, and with the others. */
export declare const allianceReport: (
  alliances: Alliances,
  player: Player
) => ReportedPower[];
export default allianceReport;
