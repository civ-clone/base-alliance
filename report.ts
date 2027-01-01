import AllianceNote from './AllianceNote';
import Alliances from './alliances';
import Player from '@civ-clone/core-player/Player';
import { typeNameOf } from '@civ-clone/core-data-object/DataObject';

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

const civilizationOf = (player: Player): string =>
  typeNameOf(player.civilization().sourceClass());

export const reportedNote = (
  alliances: Alliances,
  note: AllianceNote
): ReportedNote => {
  const against = note.against();

  return {
    id: note.id(),
    kind: note.kind() as 'offer' | 'call',
    against: against === null ? null : civilizationOf(against),
    turns: alliances.turnsToAnswer(note),
  };
};

/** What `player` is told of everyone they have met who could have allies: how each stands with them, and with the others. */
export const allianceReport = (
  alliances: Alliances,
  player: Player
): ReportedPower[] => {
  const known = alliances.known(player),
    toAnswer = alliances.toAnswer(player);

  return known.map((other): ReportedPower => {
    const asked = alliances.hasAsked(player, other),
      // Nothing is said of a peace they have quietly dropped: they can be asked, and would only say no.
      secret = alliances.hidesWar(other, player),
      canAsk = !asked && (secret || alliances.canAlly(player, other));

    return {
      id: other.id(),
      civilization: civilizationOf(other),
      relation: alliances.allied(player, other)
        ? 'ally'
        : !secret && alliances.atWar(player, other)
        ? 'war'
        : 'peace',
      allies: alliances
        .alliesOf(other)
        .filter((ally) => known.includes(ally))
        .map(civilizationOf),
      betrayed: alliances.hasBetrayed(other),
      canAsk,
      willing: !canAsk
        ? null
        : alliances.options.automatic?.(other) === true
        ? !secret && alliances.wouldAlly(other, player)
        : null,
      asked,
      notes: toAnswer
        .filter((note) => note.from() === other)
        .map((note) => reportedNote(alliances, note)),
    };
  });
};

export default allianceReport;
