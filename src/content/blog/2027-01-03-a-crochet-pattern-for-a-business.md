---
title: A Crochet Pattern for a Business
date: 2027-01-03
author: dataGriff
description: Put the specification of a whole business online with sysspec, the way people share crochet patterns, and hand it to agents to build
tags:
  - sysspec
  - BDD
  - Data Contracts
  - AI
  - Software Factory
image:
  path: /assets/2027-01-03-a-crochet-pattern-for-a-business/link.png
---

A crochet pattern goes online and a stranger makes the same blanket from it, in their own colours. I want to do that with an entire business, by putting its specifications online and handing them to agents to build.

That's what [sysspec](https://sysspec.dev) is for. On Friday I said [it would get a post of its own](/blog/2027-01-01-we-defined-full-stack-wrong/#a-better-question), and this is it. We'll write the pattern for a small dog rescue centre, have it made by agents that have never seen it before, and drop a stitch on purpose to see who notices.

Read on fellow hungovercoder.

## What a Pattern Tells You

A crochet pattern is everything you need to make a blanket except the yarn and the hook, and it's strict about it.

It starts with what the words mean. A [double crochet in the UK is a single crochet in the US](https://simply-yarn.com/guides/how-to-crochet/how-to-read-a-crochet-pattern), so two people can follow the same row and make different things. Then come the rows, and how the pieces join. Many patterns also give you a tension square, a small test piece you measure before you make the rest.

The specification of a business needs the same parts.

![Five rows, each with an arrow from a part of a crochet pattern on the left to its match in sysspec on the right. Abbreviations, what dc means in this pattern, match concepts, what a hold is and its rules. Rows, what to do in order, match feature files, what should happen and when. Joins, how the pieces fit together, match contracts for the API, the event and the data. The tension square, does yours match the pattern, matches verify, does your service match the specs. Yarn and hook are your choice, and so are the code and the cloud.](/assets/2027-01-03-a-crochet-pattern-for-a-business/pattern-parts.svg)

The pattern leaves the code and the cloud to whoever is making it.

## Biscuit Needs a Home Visit

Biscuit is the made up rescue dog from [We Defined Full Stack Wrong](/blog/2027-01-01-we-defined-full-stack-wrong/#who-gets-biscuit). The Morgans have Biscuit on hold until Friday. The Patels are next in the queue, and they have a cat. The Joneses are behind them, with no pets.

During the week the centre finds out that Biscuit isn't safe with cats. Friday ends, the Morgans haven't visited, and the hold goes to the Joneses.

Somebody now has to go and see the Joneses at home before Biscuit moves in. That's a different job, so it gets a different service, and the rescue centre becomes a very small business with two of them.

![A flow from left to right. A grey box, Friday ends and the Morgans have not visited, leads to a blue box, the Holds service, which skips the Patels because of their cat, picks the Joneses and writes down what ended. Two arrows leave it. One, labelled holds.moved.v1, goes to a second blue box, the Visits service, which books the Joneses a home visit. The other goes to an orange box, dog_holds, the record of every hold that has ended.](/assets/2027-01-03-a-crochet-pattern-for-a-business/rescue-centre.svg)

Holds decides who gets the dog. Visits hears the news and books the visit. Neither needs to know how the other one works.

## Writing It Down

The whole business is one folder of specs, and there's no application code in it.

```text
specs/
├── system.yaml              what the business is
├── domains.yaml             the parts it is split into
├── teams.yaml               who looks after them
├── concepts/rehoming.yaml   what the words mean
├── holds/
│   ├── service.yaml
│   ├── contracts/           API, event and data
│   └── features/            what should happen
└── visits/
    ├── service.yaml
    ├── contracts/           API, and the event it listens for
    └── features/
```

The words come first, as they do in a crochet pattern. This is the cut down entry for a hold, with its two rules.

```yaml
- name: hold
  title: Hold
  owner: holds
  definition: >
    A dog kept for one household until a day they have to visit by.
    Everyone else who wants that dog waits in the order they asked.
  rules:
    - id: one-household-at-a-time
      statement: A dog is on hold for one household at a time.
    - id: cats-come-first
      statement: A dog that is not safe with cats is never held for a household with a cat.
```

A rule on its own is only a sentence, so sysspec won't accept one until a scenario carries its name. `cats-come-first` is held by Biscuit's Friday night.

sysspec turns the folder into a website, and that's the bit you'd share. Here's Friday night on it.

![A page of the Rescue Centre website that sysspec generates. A menu on the left lists the Holds and Visits services, each with its API contract, events and acceptance criteria. The page shows the scenario, a lapsed hold goes to the next household the dog can live with. The Morgans, the Patels with a cat and the Joneses have all asked for Biscuit, who has been found not safe with cats. When 8 January ends and the Morgans have not visited, the Joneses have Biscuit on hold until 15 January, the Patels are still waiting, and one hold moved event is published.](/assets/2027-01-03-a-crochet-pattern-for-a-business/pattern-page.png)

Somebody from the rescue centre could read that and tell you whether it's right. An agent can read the same specs through sysspec's [MCP server](https://sysspec.dev/mcp/).

## Made in Two Yarns

The whole pattern is [on GitHub](https://github.com/hungovercoders/rescue-centre), with every version made from it. Whoever makes a service would normally do it in a repository of their own. They pin a release of the pattern, and the copy they fetch is read-only. You can take one service, or the whole business with `--all`.

```bash
npx sysspec pin --all --repo hungovercoders/rescue-centre
npx sysspec fetch
```

```text
pinned the system in contracts.lock: 2 services, at releases that fit together
```

Releases that don't fit together are refused, so you can't end up with a Holds and a Visits that disagree about the news passing between them.

Claude Code made Holds twice from the same release, once in Node and once in Python. Then `sysspec verify` ran the pattern's scenarios against each of them, the way you'd measure a tension square.

```text
  pass    the bound feature suite, through the recording proxy
  pass    evidence - every exchange valid, every documented response, event and message reached
  pass    data contract - the rows the implementation holds are as it says
  pass    null service - the suite against a service that answers 200 {}
  pass    schema fuzz

sysspec verify: ok - this repository satisfies holds/v1.0.0
```

The data contract line reads the rows each version wrote about holds that ended, and compares them with what the pattern promises. The null service line runs the same tests against a fake service that says yes to everything. Every scenario has to fail there, because a test that passes against nothing isn't checking anything. There's an optional check as well, not in this run, that replays the pattern's example messages and needs Docker.

To try it yourself, clone the repository and run `builds/verify.sh holds-node`.

![A flow from left to right. An orange box, the pattern, holds version 1.0.0 with 13 scenarios, has arrows to two purple boxes: Node, 128 lines of JavaScript, and Python, 173 lines of Python. Both have arrows to one green box, verify, where 13 of 13 scenarios pass for both.](/assets/2027-01-03-a-crochet-pattern-for-a-business/two-yarns.svg)

That checks each piece on its own. The pieces still have to join, so `verify` can also run against the two services together while the scenario follows Biscuit from one to the other.

```text
  holds -> visits on holds.moved.v1: 1 event(s)
  pass    the suite against the running services
  pass    together - every exchange valid, every service reached, every channel between them carrying events
  pass    null service - the suite against services that answer 200 {}

sysspec verify: ok - the running services work together as holds/v1.0.0, visits/v1.0.0
```

Either version of Holds gives Biscuit to the Joneses, and Visits books them in by 15 January. You can swap the Node one for the Python one and Visits carries on as before.

There's a catch in that test. Claude Code wrote the pattern as well, so it had seen the answers.

## Handing It to Somebody New

The fair test is an agent that has only ever seen the pattern. Two fresh ones were given the released specs, sysspec and its instructions for building a service. One made Holds in Go, the other made Visits in Python, and neither was shown any earlier version.

Both passed `verify` on their first run, and neither took much more than three minutes. Put together, they gave Biscuit to the Joneses and booked the visit for 15 January.

They also came back with a list of everything they'd had to guess. Nobody had said what happens when a hold runs out and there's no other family waiting. The Node version lets Biscuit go, so anyone can ask. The Go version leaves Biscuit on hold for the Morgans, who never turned up.

![A flow from left to right. A grey box, Friday ends, the Morgans never came and nobody else is waiting, has arrows to two purple boxes. In the Node version the hold has gone and Biscuit is free. In the Go version the Morgans still have the hold. Both have arrows to one green box, verify, which passes both.](/assets/2027-01-03-a-crochet-pattern-for-a-business/two-answers.svg)

Both versions pass, because no scenario covers it. They found a bigger hole as well. The pattern keeps saying "the Morgans have not visited", and there's no way to tell Holds that somebody has. A family that did visit would still lose the dog.

Neither of those is a coding mistake. They're questions for the rescue centre, and each answer is another scenario.

## Dropping a Stitch

A pattern is only worth following if you can tell when you've gone wrong. To try that, Claude Code changed one line of the Node version, in `builds/holds-node/server.mjs`, so that it ignored cats.

```js
// before
const canLiveWith = (dog, who) => dog.safe_with_cats || !who.has_cat;
// after
const canLiveWith = () => true;
```

The API still looked perfect. sysspec threw 936 generated requests at it and every one passed, because the answers were all the right shape. They were just about the wrong family.

```text
  FAIL    the bound feature suite, through the recording proxy
  FAIL    evidence - every exchange valid, every documented response, event and message reached
  pass    data contract - the rows the implementation holds are as it says
  pass    null service - the suite against a service that answers 200 {}
  pass    schema fuzz

sysspec verify: REFUSED - 2 of 6 checks failed against holds/v1.0.0
```

Two scenarios failed, and both were about the cat. A contract can tell you that `status` is either `held` or `waiting`. Only the feature file knows that it shouldn't be `held` for the Patels.

The pattern had a mistake of its own too. The first version said "one hold has moved" when Friday ends, as if Biscuit were the only dog in the building. With other dogs waiting, the count came back as two, and a correct service failed. The scenario now asks whether the hold on Biscuit has moved.

That change altered an API answer from a number to a list, and sysspec refused to let it through as a small edit. Anybody already making version 1 would have been caught out, so it wanted a new major version, and it named Visits as the service to check with.

## Say It Once

sysspec could name Visits because Visits had written down that it listens to Holds. In a lot of systems nobody has written that down anywhere, and you find out who depends on you when you break them.

Systems get complicated when rules are copied and dependencies are hidden in the code. The cat rule ends up in three places, and one day somebody changes two of them.

![Two flows, one above the other, each from left to right. In the top one the cat rule is copied into the code three times and changed in two. The booking screen and the report say no cats, and the midnight script still says cats are fine. Nobody checks, so the Patels could get Biscuit. In the bottom one the pattern holds the cat rule and its scenarios. It leads to the Node, Python and Go versions, which all say no cats, and the three lead to verify, where the same scenarios check all of them.](/assets/2027-01-03-a-crochet-pattern-for-a-business/say-it-once.svg)

The rule is still coded every time somebody makes the service. One set of scenarios checks every copy.

That doesn't make the business any simpler. There's still a queue, a hold and a family with a cat, but you can see them all without reading the code. You only see what somebody wrote down, mind. Nobody had written that Holds needs to hear about a visit, and it stayed hidden until an agent tried to build from the pattern.

## What's Still Missing

sysspec couldn't always do everything above. Taking the whole pattern in one go, checking the services together and reading the data a service wrote were all added because the rescue centre needed them.

It needs two more.

- **Say where the data lives.** The pattern says what a row of `dog_holds` looks like and not where to put it. The Node version wrote a file and the Go version put the rows at a web address of its own, so only the versions that write a file have had their rows checked.
- **See one service call another.** Holds and Visits only share news, and `verify` can watch that. If one service asked another a question directly, [it wouldn't see it](https://github.com/hungovercoders/sysspec/blob/main/website/src/content/docs/contracts-lock.md#the-services-together).

## Would You Make One

Two services is a long way from a real business. Somebody still has to sit with the people who run it and ask what happens when the next family has a cat. An agent can type up the answer, and it can tell you which questions you forgot, but it can't know the answer for you.

Once that answer is written down, nobody has to work it out again. Another rescue centre could take the same pattern, change the seven days to ten, and have it made in whatever they like to run.

[Take the rescue centre pattern](https://github.com/hungovercoders/rescue-centre) and make your own version of it. Have a look round [the sysspec demo](https://demo.sysspec.dev), a pattern for a small shop, or see [sysspec on GitHub](https://github.com/hungovercoders/sysspec), or in case I renamed it drunkenly check out [hungovercoders github](https://github.com/hungovercoders). Cheers!

## Sources and Further Reading

- [sysspec](https://sysspec.dev), and its page on [implementing or consuming a service](https://sysspec.dev/implement-and-consume/).
- [How to read a crochet pattern](https://simply-yarn.com/guides/how-to-crochet/how-to-read-a-crochet-pattern), for the real thing.
- [We Defined Full Stack Wrong](/blog/2027-01-01-we-defined-full-stack-wrong/), where Biscuit first turned up.
- [The testing trophy post](/blog/2026-11-22-testing-trophy-for-ai-agents-from-bdd-and-contract-specs/), for more on specs that test what an agent builds.
