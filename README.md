# base-alliance

Alliances for [civ-clone](https://github.com/civ-clone) that mean something: allies come to each other's defence,
computer players ally against a common threat, and a betrayal is remembered. For scenarios first
(civ-clone/web-renderer#2545), but nothing here is about one period. Importing it registers nothing.

The alliance itself is the `Alliance` of base-diplomacy, which implies a peace. Civilization III's own are another thing:
agreements against one enemy, for so many turns.

## Using it

```ts
const alliances = new Alliances(game, diplomacyDependencies(game), {
  automatic: (player) => isComputer(player),
  mayAlly: (player) => !isBarbarian(player),
});

game.classes.register(AllianceNote);
game.rules.register(...allianceRules(alliances, 'three-kingdoms'));
```

For a story, `willing` says whether a computer player would hear of an alliance with somebody at all, `bind` makes
one whatever either would say, and `joinWar` brings an ally into a war that is already on.

Every number is in `NUMBERS`, and `numbers` changes any of them. They are first guesses. Each rule has an id
(`allianceRuleIds`), to disable or replace it by.

## How it works

**When an ally is attacked** the others go to war with the attacker: a computer player at once, and a person when they
answer the call (`join`). A person who hasn't after 3 turns loses the ally. A war is noticed where it is declared, where
a surprise attack ends a peace, and, between players with no treaty, at the first battle or city taken. A peace that is
only quietly dropped gives nothing away. Who started it is remembered while it lasts:

- Nobody comes to the help of an ally who started a war, whoever declares it afterwards.
- Nor against somebody who joins that war on the other side, called to by an ally or asked to in a deal.
- A computer player who is an ally of both sides leaves the attacker and fights neither. A person who takes the side that
  called on them has betrayed nobody, but one who attacks an ally at anybody else's asking has.

**An ally who attacks an ally has betrayed them.** For 30 turns no computer player would be their ally, and those who are
leave them. The `Betrayed` rule is for a game to add a cost of its own.

**An alliance ends openly** with `leave`, which keeps the peace and nobody minds. Use that and not base-diplomacy's
`cancelAlliance`, which these rules can't tell from a betrayal.

## Computer players

One would ally with another (`wouldAlly`) when the two are at war with the same player, or somebody is at least 1.3 times
as strong as either; as long as neither has an ally, and the two wouldn't have more than 65% of everyone's strength. Nor would it with somebody
it was at war with in the last 10 turns, which is also what two who have met and made no treaty are. It takes less to stay (1.05 times, and 75%). Once even that is no longer so, it may leave. Two computer players who are allies don't negotiate, which is where they'd go to war.

`propose(by, to)` asks: a computer player answers at once, and a person with `answer`, within 5 turns. A
computer player who no longer wants what it asked for doesn't have it, and one who was turned down doesn't ask again for
15 turns.

## For a UI

- **What a person may do** is three player actions: `ProposeAlliance` and `LeaveAlliance`, each one action for everybody
  (`propose` and `leave`), and an `AnswerAlliance` for each offer or call that waits for them (`reply`). Refusing a call
  ends the alliance at once.
- **What they are told** is `allianceReport(alliances, player)`: how everyone they have met stands with them and with the
  others, whether a computer player would have an alliance, and what waits for an answer. It is plain data. It says nothing of
  anyone they haven't met, nor of a peace that somebody has quietly dropped.

The engine emits `alliance:made`, `ended`, `offered`, `called`, `joined-war` and `betrayed`, each with who did it and then
the other. The last of a call or a war joined is who it is against.

## Building and testing

```bash
pnpm install --ignore-scripts
npm run build
npm test
```

The compiled `.js`, `.d.ts` and `.js.map` files are committed beside each `.ts`.
