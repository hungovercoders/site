---
title: We Defined Full Stack Wrong
date: 2027-01-01
author: dataGriff
description: Full stack should mean the API, the event and the data contract, because the points where systems integrate are where the skill is
tags:
  - Full Stack
  - OpenAPI
  - AsyncAPI
  - Data Contracts
  - Software Factory
image:
  path: /assets/2027-01-01-we-defined-full-stack-wrong/link.png
---

Full stack should mean you can design an API contract, an event contract and a data contract. I think we defined it wrong when we settled on UI through to API.

The integration points are the important bit, and getting them right is the skill. I said in November that [a true full stack API includes events and data contracts](/blog/2026-11-16-asyncapi-cloudevents-data-contract-software-factory-unit/) as well as HTTP. This post is the argument for it, with one beer as the example.

Read on fellow hungovercoder.

## The Stack We Ended Up With

Look up full stack and you get the same answer most places. [roadmap.sh](https://roadmap.sh/full-stack) says a full stack developer is "someone who can work on both the front-end and the back-end of an application". [MongoDB](https://www.mongodb.com/resources/basics/full-stack-development) says it covers "both the front-end and back-end development".

That describes a real job, and plenty of people are good at it. It also describes one application from top to bottom, as if nothing else will ever need to talk to it. Most software has neighbours. Another team's service wants to know when something changed, and an analyst wants last year's numbers. Neither of them will ever open your UI.

![Two panels. The left panel, full stack as we defined it, is one column of three boxes joined top to bottom by arrows: UI, API, database. The right panel, full stack as the contracts, has a blue box on the left, your service, holding the business logic. Three arrows lead from it to three orange boxes in a column. The API contract, openapi.yaml, is for callers who want an answer now. The event contract, asyncapi.yaml, is for services that need to know what happened. The data contract, datacontract.yaml, is for analysts asking about it later. The UI appears in the API contract box as one of its callers.](/assets/2027-01-01-we-defined-full-stack-wrong/full-stack.svg)

On the right, the UI is one of the API's callers. The database has gone from the picture because nobody outside the service should be reading it.

## One Beer and Three Contracts

My [Lambda template](https://github.com/hungovercoders/template-aws-api) has a Beer Catalogue as its example, and it has all three. Each snippet here is cut down from a longer file.

A beer gets added over HTTP. The [OpenAPI](https://www.openapis.org) contract says what a caller can ask for and what comes back.

```yaml
post:
  operationId: create_beer
  summary: Add a beer to the catalogue
  requestBody:
    required: true
    content:
      application/json:
        schema:
          $ref: "#/components/schemas/NewBeer"
```

Somebody drinks it and rates it in a taproom's app. That rating turns up as a message, and the [AsyncAPI](https://www.asyncapi.com/docs) contract says what the message looks like and which way it travels.

```yaml
receive_beer_rating:
  action: receive
  summary: Record a rating that was submitted elsewhere
  channel:
    $ref: "#/channels/beer_ratings"
  messages:
    - $ref: "#/channels/beer_ratings/messages/beer_rating_submitted"
```

The service publishes its own event when the beer has been rated, and that event is kept in S3. The data contract, written in the [Open Data Contract Standard](https://bitol-io.github.io/open-data-contract-standard/latest/home), says who owns the data, how long it lasts and how fresh it is.

```yaml
team:
  name: catalogue
slaProperties:
  - property: retention
    value: 2
    unit: y
  - property: latency
    value: 15
    unit: m
```

The same beer is described three times because three different people need it. The caller wants an answer now, the other service needs to hear that something happened, and the analyst will ask about it months later.

## Where It Gets Hard

You can rewrite the code behind an API on a Tuesday and nobody needs to know, as long as the contract holds. Change the contract and you have changed other people's software.

Each contract goes wrong in its own way.

- **An API** usually breaks while somebody is watching. The caller gets an error and comes to find you.
- **An event** breaks later and somewhere else. The publisher may not know who is subscribed, so it can't know who it has hurt.
- **Data** can break without an error at all. A field changes its meaning, the report still runs and the number on it is wrong.

The questions are hard too. What happens when the same message arrives twice? Does the order matter? Who is allowed to see this field, and when does it get deleted? A framework won't answer those for you, and a UI won't show you that nobody asked.

My own template has an example. After the agent had built the events, I asked which EventBridge it had used and [whether they were really CloudEvents if they sat in an envelope](/blog/2026-11-16-asyncapi-cloudevents-data-contract-software-factory-unit/#cloudevents-in-a-borrowed-envelope). The answer was "partly". If I did it again I'd explore the other options before committing to EventBridge blindly.

## The Middle Is Getting Cheaper

Claude Code wrote the code inside that service. What it needed from a person was the feature files and the contracts, which told it what to build and then [tested what it had built](/blog/2026-11-22-testing-trophy-for-ai-agents-from-bdd-and-contract-specs/).

An agent can have another go at a function until the tests pass. It can't ring up the team who consume your event and ask what they need from it. That conversation ends up in a contract, and somebody has to be good at having it.

## Somebody Did Say This Before

Around 2002, by [Steve Yegge's account](https://courses.cs.washington.edu/courses/cse452/22wi/papers/yegge-platform-rant.html), Jeff Bezos told every team at Amazon to expose its data and functionality through service interfaces. No team could read another's data store directly. Yegge remembers the technology being left open, with "HTTP, Corba, Pubsub, custom protocols" all allowed.

Data and functionality, over a request or a published message. That's close to all three contracts, and the UI doesn't get a mention.

## Three Files for One Beer

Take one thing that happens in a business, a beer being rated say. A full stack developer should be able to write the contract for the API that records it, the event it causes and the data it leaves behind. They should also be able to say what breaks, and for whom, when a field changes.

It's a bigger ask than a form and an endpoint, and it's what we should all expect from our software.

If you want to try it, the contracts for the beer are in [template-aws-api](https://github.com/hungovercoders/template-aws-api), or in case I renamed it drunkenly check out [hungovercoders github](https://github.com/hungovercoders). Cheers!

## Sources and Further Reading

- The [OpenAPI Initiative](https://www.openapis.org), [AsyncAPI](https://www.asyncapi.com/docs) and the [Open Data Contract Standard](https://bitol-io.github.io/open-data-contract-standard/latest/home), for the three contracts.
- [Data Contracts](https://martinfowler.com/articles/data-contracts.html) on Martin Fowler's site, for more on the third one.
- [Steve Yegge's platform rant](https://courses.cs.washington.edu/courses/cse452/22wi/papers/yegge-platform-rant.html), for the Amazon story.
- My posts on [the API half](/blog/2026-11-14-repeatable-unit-of-a-software-factory/) and [the events and data half](/blog/2026-11-16-asyncapi-cloudevents-data-contract-software-factory-unit/) of the template, and on [apic](/blog/2026-12-21-lightweight-api-requests-in-the-terminal-with-apic/) and [evic](/blog/2026-12-26-catching-events-over-http-with-evic/) for testing both from a terminal.
