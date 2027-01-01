import { AllianceNote, AllianceOptions, Alliances, allianceRules } from '../..';
import Alliance from '@civ-clone/base-diplomacy-declaration-alliance/Alliance';
import Civilization from '@civ-clone/core-civilization/Civilization';
import Contact from '@civ-clone/base-diplomacy-interaction-contact/Contact';
import Dependencies from '@civ-clone/base-diplomacy/lib/Dependencies';
import Game from '@civ-clone/core-game/Game';
import Peace from '@civ-clone/base-diplomacy-declaration-peace/Peace';
import Player from '@civ-clone/core-player/Player';
import War from '@civ-clone/base-diplomacy-declaration-war/War';
import { hydrate } from '@civ-clone/core-save-game/hydrate';
import { makePeace } from '@civ-clone/base-diplomacy/lib/declareWar';
import { registerClasses } from '@civ-clone/core-save-game/registerClasses';
import { save } from '@civ-clone/core-save-game/save';

export class Wei extends Civilization {}
export class Shu extends Civilization {}
export class Wu extends Civilization {}
export class Hebei extends Civilization {}

/** How strong each player is, by id, and which decide for themselves: the tests' own, outside the game. */
export const powers = new Map<string, number>(),
  automatic = new Set<string>();

const options: AllianceOptions = {
  power: (player: Player): number => powers.get(player.id()) ?? 10,
  automatic: (player: Player): boolean => automatic.has(player.id()),
  numbers: { asks: 1, leaves: 1 },
};

export const newGame = () => {
  const game = new Game(),
    dependencies: Dependencies = {
      cityRegistry: game.cities,
      clientRegistry: game.clients,
      interactionRegistry: game.interactions,
      landMassRegistry: game.landMasses,
      playerGovernmentRegistry: game.playerGovernments,
      playerRegistry: game.players,
      playerResearchRegistry: game.playerResearch,
      playerTreasuryRegistry: game.playerTreasuries,
      ruleRegistry: game.rules,
      traitRegistry: game.traits,
      turn: game.turn,
      unitRegistry: game.units,
    },
    alliances = new Alliances(game, dependencies, options);

  game.rules.register(...(allianceRules(alliances, 'test') as any[]));
  game.engine.registerPlugins({ '@civ-clone/base-alliance': 'test' });
  registerClasses(game);
  game.classes.register(
    ...([
      Wei,
      Shu,
      Wu,
      Hebei,
      AllianceNote,
      Alliance,
      Peace,
      War,
      Contact,
    ] as any[])
  );

  return { game, alliances, dependencies };
};

/** Four players who have met and are at peace, computer players all. */
export const setUp = () => {
  powers.clear();
  automatic.clear();

  const { game, alliances, dependencies } = newGame(),
    told: string[] = [],
    players = [Wei, Shu, Wu, Hebei].map((CivilizationType) => {
      const player = new Player(game.rules);

      player.setCivilization(new CivilizationType());
      game.players.register(player);
      automatic.add(player.id());

      return player;
    }),
    name = (player: Player): string => player.civilization().constructor.name;

  players.forEach((player, index) =>
    players.slice(index + 1).forEach((other) => {
      game.interactions.register(new Contact(player, other, game.rules));
      makePeace(dependencies, player, other);
    })
  );

  ['made', 'ended', 'offered', 'called', 'joined-war', 'betrayed'].forEach(
    (what) =>
      game.engine.on(`alliance:${what}`, (...who: Player[]) =>
        told.push(`${what} ${who.map(name).join(' ')}`)
      )
  );

  const [wei, shu, wu, hebei] = players;

  return { game, alliances, dependencies, told, wei, shu, wu, hebei };
};

export const reload = (game: Game): ReturnType<typeof newGame> => {
  const file = save(game, { name: 'test', createdAt: 0 }),
    loaded = newGame();

  hydrate(JSON.parse(JSON.stringify(file)), loaded.game);

  return loaded;
};

export default setUp;
