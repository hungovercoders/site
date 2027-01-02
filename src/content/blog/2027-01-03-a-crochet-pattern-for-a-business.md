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

That's what [sysspec](https://sysspec.dev) is for. On Friday I said [it would get a post of its own](/blog/2027-01-01-we-defined-full-stack-wrong/#a-better-question), and this is it. There are three steps.

![Three boxes joined from left to right. One, write it down, what the business does in files anyone can read. Two, hand it over, an agent builds it in any language. Three, check it, sysspec tests the build against the files. An arrow labelled questions nobody had answered runs from the last box back to the first.](/assets/2027-01-03-a-crochet-pattern-for-a-business/three-steps.svg)

Read on fellow hungovercoder.

## What a Pattern Tells You

A crochet pattern gives you everything except the yarn and the hook. It says what the words mean, what to do in each row and how the pieces join. Many also give you a tension square, a small piece you make and measure to see whether yours matches.

The specification of a business needs the same parts.

![Five rows, each with an arrow from a part of a crochet pattern on the left to its match in sysspec on the right. Abbreviations, what dc means in this pattern, match concepts, what a hold is and its rules. Rows, what to do in order, match feature files, what should happen and when. Joins, how the pieces fit together, match contracts for the API, the event and the data. The tension square, does yours match the pattern, matches verify, does your service match the specs. Yarn and hook are your choice, and so are the code and the cloud.](/assets/2027-01-03-a-crochet-pattern-for-a-business/pattern-parts.svg)

The pattern leaves the code and the cloud to whoever is making it.

## Biscuit Needs a Home Visit

Biscuit is the made up rescue dog from [We Defined Full Stack Wrong](/blog/2027-01-01-we-defined-full-stack-wrong/#who-gets-biscuit). The Morgans have Biscuit on hold until Friday. The Patels are next in the queue, and they have a cat. The Joneses are behind them, with no pets.

During the week the centre finds out that Biscuit isn't safe with cats. Friday ends, the Morgans haven't visited, and the hold goes to the Joneses. Somebody now has to go and see them at home before Biscuit moves in.

That's our whole business, and it has two services. Holds decides who gets the dog, and Visits books the home visit.

![Three boxes joined from left to right. Friday ends and the Morgans have not visited. The Holds service skips the Patels because of their cat and gives Biscuit to the Joneses. An arrow labelled the news goes to the Visits service, which books the Joneses a home visit.](/assets/2027-01-03-a-crochet-pattern-for-a-business/rescue-centre.svg)

## Write It Down

Each service gets a folder that says what it does. There's no application code in it.

```text
specs/
├── concepts/        what the words mean, and the rules
├── holds/
│   ├── contracts/   its API, events and data
│   └── features/    what should happen
└── visits/
    ├── contracts/
    └── features/
```

The features matter most, because that's where the business is in plain English. This is Biscuit's Friday night, cut down a little.

```gherkin
Scenario: A lapsed hold goes to the next household the dog can live with
  Given the Morgans asked for "Biscuit" on "2027-01-01"
  And the Patels, who set has_cat, asked for "Biscuit" on "2027-01-02"
  And the Joneses asked for "Biscuit" on "2027-01-03"
  And "Biscuit" has since been found not safe_with_cats
  When the day "2027-01-08" ends and the Morgans have not visited
  Then the hold on "Biscuit" has moved
  And the Joneses have "Biscuit" on hold until "2027-01-15" when they ask via get_hold_v1
```

You don't have to type all of this yourself. sysspec comes with [skills for Claude Code](https://sysspec.dev/plugin-and-skills/) that write the files with you, and your job is to say what the business does.

sysspec then turns the folder into a website, and that's the bit you'd share. Somebody from the rescue centre could read this page and tell you whether it's right.

![A page of the Rescue Centre website that sysspec generates. A menu on the left lists the Holds and Visits services, each with its API contract, events and acceptance criteria. The page shows the scenario, a lapsed hold goes to the next household the dog can live with. The Morgans, the Patels with a cat and the Joneses have all asked for Biscuit, who has been found not safe with cats. When 8 January ends and the Morgans have not visited, the Joneses have Biscuit on hold until 15 January, the Patels are still waiting, and one hold moved event is published.](/assets/2027-01-03-a-crochet-pattern-for-a-business/pattern-page.png)

## Hand It Over

The rescue centre's pattern is [on GitHub](https://github.com/hungovercoders/rescue-centre). In an empty folder, this fetches a read-only copy of the Holds part.

```bash
npx sysspec pin holds --repo hungovercoders/rescue-centre
npx sysspec fetch
```

Then add the skills to Claude Code and ask for the service.

```text
/plugin marketplace add hungovercoders/sysspec
/plugin install sysspec@hungovercoders

implement holds, in Go
```

To see whether a pattern is enough on its own, two agents that had never seen the rescue centre were given the specs, sysspec and its skills. One made Holds in Go and the other made Visits in Python. Neither took much more than three minutes.

## Check It

`sysspec verify` is the tension square. It runs every scenario in the pattern against the running service, then sends it made up requests to see whether the answers keep the right shape. Both services passed first time, and the two of them worked together.

```text
sysspec verify: ok - the running services work together as holds/v1.0.0, visits/v1.0.0
```

A check is only worth having if it notices a mistake. To drop a stitch on purpose, Claude Code changed one line of the Go version so that it ignored cats.

```go
// before
func (d *dog) canLiveWith(h household) bool { return d.SafeWithCats || !h.hasCat }
// after
func (d *dog) canLiveWith(h household) bool { return true }
```

All 986 made up requests still passed, because the answers had the right shape. They were about the wrong family, and two of the 13 scenarios caught it.

```text
13 scenarios (11 passed, 2 failed)

sysspec verify: REFUSED - 2 of 6 checks failed against holds/v1.0.0
```

You can run the same check on any of the versions in the repository. Clone it and try `builds/verify.sh holds-node`.

## What Nobody Had Answered

The agents also came back with questions. The best one was about the Morgans. The pattern keeps saying they "have not visited", and there's no way to tell Holds that somebody has. A family that did visit would still lose the dog.

That isn't a coding mistake. It's a question for the rescue centre, and the answer goes back into the pattern as another scenario. Then an agent makes the service again, and the check says whether it got it right.

## Would You Make One

Systems get complicated when rules are copied and dependencies are hidden in the code. In the pattern the cat rule is written once, each service says which others it relies on, and every version is checked. The business is no simpler than it was, but you can read it without reading the code.

Two services is a long way from a real business. Somebody still has to sit with the people who run it and ask what happens when the next family has a cat. An agent can tell you which questions you forgot, but it can't know the answers for you.

[Take the rescue centre pattern](https://github.com/hungovercoders/rescue-centre) and make your own version of it, or see [sysspec on GitHub](https://github.com/hungovercoders/sysspec), or in case I renamed it drunkenly check out [hungovercoders github](https://github.com/hungovercoders). Cheers!

## Sources and Further Reading

- [sysspec](https://sysspec.dev), and its page on [implementing or consuming a service](https://sysspec.dev/implement-and-consume/).
- [How to read a crochet pattern](https://simply-yarn.com/guides/how-to-crochet/how-to-read-a-crochet-pattern), for the real thing.
- [We Defined Full Stack Wrong](/blog/2027-01-01-we-defined-full-stack-wrong/), where Biscuit first turned up.
- [The testing trophy post](/blog/2026-11-22-testing-trophy-for-ai-agents-from-bdd-and-contract-specs/), for more on specs that test what an agent builds.
