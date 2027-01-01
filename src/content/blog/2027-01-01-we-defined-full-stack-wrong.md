---
title: We Defined Full Stack Wrong
date: 2027-01-01
author: dataGriff
description: Everyone may soon have their own personal UI, so the skills to ask for are the feature files and the API, event and data contracts behind it
tags:
  - Full Stack
  - BDD
  - OpenAPI
  - AsyncAPI
  - Data Contracts
  - Software Factory
image:
  path: /assets/2027-01-01-we-defined-full-stack-wrong/link.png
---

I was halfway up Garth Mountain in the snow this morning, properly cold, listening to [Boris Cherny on Lex Fridman](https://lexfridman.com/boris-cherny-katelyn-lesse-transcript), and I got to wondering why we still ask "are you full stack?" We know what it means, the UI through to the API. But soon everyone could have their own personal UI, made just for them, so that question isn't searching for the foundation skills we should want now.

The behaviour and outcomes behind all those screens are the thing to solve once. The skill is in the behaviour and the integration points: the feature files, and the API, event and data contracts. I said in November that [a true full stack API includes events and data contracts](/blog/2026-11-16-asyncapi-cloudevents-data-contract-software-factory-unit/), and this post is the argument for it.

So yes, the title is knowingly click bait, with a hint of truth in it. Maybe we didn't define it wrong. We're just asking the wrong question.

Read on fellow hungovercoder.

## The Stack We Ended Up With

Look up full stack and you get the same answer most places. [roadmap.sh](https://roadmap.sh/full-stack) says a full stack developer is "someone who can work on both the front-end and the back-end of an application". [MongoDB](https://www.mongodb.com/resources/basics/full-stack-development) says it covers "both the front-end and back-end development".

That's a real job, and plenty of people are good at it. Ask for it, though, and you're asking about one application from top to bottom, as if it lived on its own. Most software doesn't. Another team's service wants to know when something changed, and an analyst wants last year's numbers. Neither of them will ever open your UI.

![Two panels. The left panel, what we ask for, is one column of three boxes joined top to bottom by arrows: UI, API, database. The right panel, what we should ask for, starts with a purple box, the feature file, holds.feature, which says what should happen. An arrow leads down from it to a blue box, your service, holding the business logic. Three arrows lead from it to three orange boxes in a column. The API contract, openapi.yaml, is for callers who want an answer now. The event contract, asyncapi.yaml, is for services that need to know what happened. The data contract, datacontract.yaml, is for analysts asking about it later. The API contract box says every UI is one of its callers.](/assets/2027-01-01-we-defined-full-stack-wrong/full-stack.svg)

On the right, everything starts with the feature file. It says what should happen, in plain words. The three contracts are how everybody outside the service gets to rely on it.

A UI is one of the API's callers, and there can be as many of them as you like. The database has gone from the picture because nobody outside the service should be reading it.

It's easier to see with something that could really happen, so let's follow one dog through that picture. A rescue centre needs a rule for who gets a dog next, and plenty of people outside the centre need to know the answer.

## Who Gets Biscuit

Biscuit is a dog in a rescue centre, and three families want to take Biscuit home. They're all made up, and there's no code behind any of this, only the files below.

The centre holds a dog for one family at a time. Everyone else waits in a queue.

- **The Morgans** have Biscuit on hold until Friday.
- **The Patels** are first in the queue, and they have a cat.
- **The Joneses** are second in the queue, and they have no pets.

During the week the centre finds out that Biscuit isn't safe with cats. Then Friday ends and the Morgans haven't visited, so they lose their hold. The Patels are next, but they have the cat. Biscuit is held for the Joneses instead.

### The Centre Agrees the Rules

What happened to Biscuit is the behaviour, and everything else rests on it. Before there's any code or any contract, somebody has to agree what happens when a hold runs out and the next family has a cat.

A [feature file](https://cucumber.io/docs/gherkin/reference/) is where you write that down. People can read it and tell you whether it's right, and a test can run it and tell you whether the code does it. Here's Biscuit's Friday night as a scenario.

```gherkin
@operation:publish_hold_moved
Scenario: A lapsed hold goes to the next household the dog can live with
  Given "Biscuit" is on hold for the Morgans until Friday
  And the Patels are first on the waiting list and have a cat
  And the Joneses are second on the waiting list and have no pets
  And "Biscuit" has since been found unsafe with cats
  When Friday ends and the Morgans have not visited
  Then "Biscuit" is on hold for the Joneses for 7 days
  And the Patels are passed over because of their cat
  And one "hold moved" event is published, from the Morgans to the Joneses
```

There's no screen and no database in there, so it stays true whatever gets built around it.

Now other people need to know what happened on Friday night. Some of them want to ask, some need to be told, and some will look back on it months later. Each of those gets a contract.

![A flow from left to right in three columns. First, a grey box, before Friday ends: the Morgans have the hold, the Patels are first in the queue with a cat, the Joneses are second with no pets. An arrow labelled no visit leads to a blue box, after Friday ends: the Joneses have the hold for 7 days, the Patels are skipped because of their cat, the Morgans have lapsed. Three arrows lead from it to three orange boxes. API contract: the Joneses ask and the status is held. Event contract: hold_moved, from the Morgans to the Joneses. Data contract: a row for the Morgans with the outcome lapsed.](/assets/2027-01-01-we-defined-full-stack-wrong/hold-moves.svg)

### The Joneses Ask About Biscuit

On Saturday morning the Joneses open the app and ask for Biscuit again. They want an answer there and then, and that's what an API is for.

There are two answers they could get. Either Biscuit is held for them until a date, or they're still waiting and this is their place in the queue. The API contract writes those answers down, in a format called [OpenAPI](https://www.openapis.org).

```yaml
Hold:
  type: object
  required: [status]
  properties:
    status:
      type: string
      enum: [held, waiting]
    held_until:
      type: string
      format: date
      description: The last day to visit. Only when status is held.
    place:
      type: integer
      minimum: 1
      description: Place in the queue. Only when status is waiting.
```

### The Centre Spreads the News

Some systems need to know without asking. One emails the Joneses, one books a home visit and one changes the card on the kennel door. The service sends out a single message saying that the hold has moved, and all three pick it up. That message is an event.

The event contract says what's in the message, in a format called [AsyncAPI](https://www.asyncapi.com/docs). Here are three of its fields. The first stops the Joneses getting the same email twice, the second stops an old message replacing a newer one, and the third says why the Patels were skipped.

```yaml
event_id:
  type: string
  description: The same on every delivery, so a repeat can be ignored.
hold_number:
  type: integer
  description: Goes up by one each time the dog is held. Ignore a lower one.
passed_over:
  type: array
  description: Households skipped on the way, and why.
```

### Somebody Looks Back in the Summer

Months later the centre wants to know how long dogs wait for a home, and how often a cat gets in the way. One answer about Biscuit won't help with that. They need a list of every hold that has ended, with the day it started and the day it finished.

The data contract says what's in that list, in a format called the [Open Data Contract Standard](https://bitol-io.github.io/open-data-contract-standard/latest/home). It also protects the families, who appear as an id and never a name.

```yaml
- name: household_id
  logicalType: string
  required: true
  classification: restricted
  description: An id and never a name. Blanked when a household asks to be forgotten.
- name: outcome
  logicalType: string
  required: true
  classification: public
  description: One of adopted, lapsed or cancelled
```

Those are all cut from longer files. Open any of these to see the whole thing.

<details>
<summary>holds.feature</summary>

```gherkin
Feature: Holding a dog for a household

  A rescue centre holds a dog for one household at a time. Everyone else who
  wants that dog waits in the order they asked.

  @operation:hold_dog
  Scenario: The second household to ask joins the waiting list
    Given "Biscuit" is on hold for the Morgans
    When the Joneses ask to hold "Biscuit"
    Then the Joneses are first on the waiting list for "Biscuit"
    And "Biscuit" is still on hold for the Morgans

  @operation:publish_hold_moved
  Scenario: A lapsed hold goes to the next household the dog can live with
    Given "Biscuit" is on hold for the Morgans until Friday
    And the Patels are first on the waiting list and have a cat
    And the Joneses are second on the waiting list and have no pets
    And "Biscuit" has since been found unsafe with cats
    When Friday ends and the Morgans have not visited
    Then "Biscuit" is on hold for the Joneses for 7 days
    And the Patels are passed over because of their cat
    And one "hold moved" event is published, from the Morgans to the Joneses
```

</details>

<details>
<summary>openapi.yaml</summary>

```yaml
openapi: 3.1.0
info:
  title: Dog holds
  version: 1.0.0
  description: Hold a rescue dog for a household, or join its waiting list.
servers:
  - url: https://api.example.com
security:
  - household: []
tags:
  - name: holds
    description: Holding a dog for a household
paths:
  /dogs/{dog_id}/holds:
    post:
      operationId: hold_dog
      summary: Hold a dog, or join its waiting list
      description: Asking twice for the same household changes nothing.
      tags: [holds]
      parameters:
        - name: dog_id
          in: path
          required: true
          schema:
            type: string
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: "#/components/schemas/HoldRequest"
      responses:
        "200":
          description: The household has the hold, or a place in the queue
          content:
            application/json:
              schema:
                $ref: "#/components/schemas/Hold"
        "404":
          description: There is no such dog
        "409":
          description: The dog cannot live with this household
components:
  securitySchemes:
    household:
      type: http
      scheme: bearer
  schemas:
    HoldRequest:
      type: object
      required: [household_id]
      properties:
        household_id:
          type: string
    Hold:
      type: object
      required: [status]
      properties:
        status:
          type: string
          enum: [held, waiting]
        held_until:
          type: string
          format: date
          description: The last day to visit. Only when status is held.
        place:
          type: integer
          minimum: 1
          description: Place in the queue. Only when status is waiting.
```

</details>

<details>
<summary>asyncapi.yaml</summary>

```yaml
asyncapi: 3.0.0
info:
  title: Dog holds
  version: 1.0.0
  description: What happens to the hold on a rescue dog.
channels:
  holds:
    address: dogs.holds
    messages:
      hold_moved:
        $ref: "#/components/messages/hold_moved"
operations:
  publish_hold_moved:
    action: send
    summary: A hold lapsed and the dog went to the next household
    channel:
      $ref: "#/channels/holds"
    messages:
      - $ref: "#/channels/holds/messages/hold_moved"
components:
  messages:
    hold_moved:
      contentType: application/json
      payload:
        type: object
        required: [event_id, dog_id, hold_number, from_household, to_household, held_until]
        properties:
          event_id:
            type: string
            description: The same on every delivery, so a repeat can be ignored.
          dog_id:
            type: string
          hold_number:
            type: integer
            description: Goes up by one each time the dog is held. Ignore a lower one.
          from_household:
            type: string
          to_household:
            type: string
          held_until:
            type: string
            format: date
          passed_over:
            type: array
            description: Households skipped on the way, and why.
            items:
              type: object
              required: [household_id, reason]
              properties:
                household_id:
                  type: string
                reason:
                  type: string
                  enum: [cats, dogs, children]
```

</details>

<details>
<summary>datacontract.yaml</summary>

```yaml
apiVersion: v3.0.2
kind: DataContract
id: dog-holds
name: Dog holds
version: 1.0.0
status: active
description:
  purpose: Show how long dogs wait for a home, and what gets in the way.
team:
  - username: rehoming
    role: owner
slaProperties:
  - property: retention
    value: 2
    unit: y
  - property: latency
    value: 1
    unit: d
schema:
  - name: dog_holds
    logicalType: object
    description: One row for every hold that has ended
    properties:
      - name: dog_id
        logicalType: string
        required: true
        classification: public
      - name: hold_number
        logicalType: integer
        required: true
        classification: public
      - name: household_id
        logicalType: string
        required: true
        classification: restricted
        description: An id and never a name. Blanked when a household asks to be forgotten.
      - name: held_from
        logicalType: date
        required: true
        classification: public
        description: The day the hold started
      - name: ended_on
        logicalType: date
        required: true
        classification: public
        description: The day the hold ended, whatever the outcome
      - name: outcome
        logicalType: string
        required: true
        classification: public
        description: One of adopted, lapsed or cancelled
      - name: passed_over_for_cats
        logicalType: integer
        required: true
        classification: public
        description: Households skipped because the dog cannot live with cats
```

</details>

## Where It Gets Hard

You can rewrite the code behind an API on a Tuesday and nobody needs to know, as long as the contract holds. Change the contract and you have changed other people's software.

Here's how each one breaks.

- **An API** usually breaks while somebody is watching. Rename `held_until` and the caller gets an error and comes to find you.
- **An event** breaks later and somewhere else. Drop `event_id` and the Joneses get the same email twice, from a system you may not know is listening.
- **Data** can break without an error at all. Start counting a cancelled hold as lapsed and the report still runs, with the wrong number on it.

![A flow from left to right. A blue box, your service, makes one small change. Three arrows lead from it to three orange boxes, and each of those leads to a box saying who notices. API contract: rename held_until, and it is noticed straight away, because the caller gets an error and comes to find you. Event contract: drop event_id, and it is noticed later, when the Joneses get the same email twice. Data contract: count a cancelled hold as lapsed, and it may never be noticed, because the report still runs with the wrong number on it.](/assets/2027-01-01-we-defined-full-stack-wrong/contracts-break.svg)

The hard part is the decisions behind those fields. What happens if Friday's event turns up after Saturday's? Do the Patels get told why they were skipped? What do you keep when the Morgans ask to be forgotten? You have to go and ask people, because no framework knows. Each answer is another scenario for the feature file.

I ran into one of those questions in my own [Lambda template](https://github.com/hungovercoders/template-aws-api), which has all three contracts on an example service that runs locally. The events were meant to follow CloudEvents, a standard shape for an event. EventBridge puts a wrapper of its own round each one, so what arrives is [only partly a CloudEvent](/blog/2026-11-16-asyncapi-cloudevents-data-contract-software-factory-unit/#cloudevents-in-a-borrowed-envelope). If I did it again I'd explore the other options before committing to EventBridge blindly.

## A Screen Each

Picture the rescue centre with a different UI for everyone who uses it. A volunteer wants a list for the morning walk, somebody else asks an agent whether there's a dog that can live with their cat, and one person wants nothing but photos of the dogs' noses. An agent can build each of those for just one person, and they can look nothing like each other.

![Three very different screens on the left, each with an arrow to one orange box in the middle. The first is a morning walk list with Biscuit, Crumpet and Pickle to tick off. The second is a chat with an agent: asked for a dog for a home with a cat, it answers, not Biscuit. Its arrow is labelled MCP. The third is called noses only and shows nothing but four dogs' noses. The orange box is the API contract, the only way in for every screen. An arrow leads from it to a blue box on the right, your service, which holds the cat rule, written once.](/assets/2027-01-01-we-defined-full-stack-wrong/screen-each.svg)

They do all have to agree about who has Biscuit. A screen that works out the queue for itself would put the Patels next, because it never heard about the cats.

The cat rule belongs in the feature file and behind the contract, where it's written once. Put it in the UI and everybody who makes their own has to write it again, and get it right.

Some people won't have a screen at all. They'll ask an agent, and the agent will reach the rescue centre through an [MCP](https://modelcontextprotocol.io) server. That server is often a thin layer over the same API, so the cat rule still holds and nobody has to write it again.

An agent can write the code behind the contract as well, and in my template Claude Code did. It worked from the feature files and the contracts, which told it what to build and then [tested what it had built](/blog/2026-11-22-testing-trophy-for-ai-agents-from-bdd-and-contract-specs/). It can keep trying until the tests pass. Somebody still has to ask the people who use your event what they need from it, and write the answer down.

## Somebody Did Say This Before

Putting the contracts first isn't a new idea. Around 2002, by [Steve Yegge's account](https://courses.cs.washington.edu/courses/cse452/22wi/papers/yegge-platform-rant.html), Jeff Bezos told every team at Amazon to expose its data and functionality through service interfaces. No team could read another's data store directly. Yegge remembers the technology being left open, with "HTTP, Corba, Pubsub, custom protocols" all allowed.

That covers data as well as functionality, and published messages as well as requests, so it's close to all three contracts. The UI doesn't get a mention.

## A Better Question

Take one thing that happens in a business, such as a dog changing hands. Could you write down what should happen, in a feature file that the business can read and a test can run? Could you write the contracts for the API that records it, the event it causes and the data it leaves behind? Could you say what breaks, and for whom, when a field changes?

Ask those instead of "are you full stack?" They cover more than a form and an endpoint, and the answers still count when everyone has a UI of their own.

Write the feature files and the contracts for every service, and you have the specification of an entire business. It can go online like a crochet pattern, ready to hand to agents to build. That's the idea behind [sysspec](https://sysspec.dev), which will get a post of its own.

To see a service built from its feature files and contracts, and tested by them, look at [template-aws-api](https://github.com/hungovercoders/template-aws-api), or in case I renamed it drunkenly check out [hungovercoders github](https://github.com/hungovercoders). Cheers!

## Sources and Further Reading

- [Gherkin](https://cucumber.io/docs/gherkin/reference/), the language the feature file is written in.
- The [OpenAPI Initiative](https://www.openapis.org), [AsyncAPI](https://www.asyncapi.com/docs) and the [Open Data Contract Standard](https://bitol-io.github.io/open-data-contract-standard/latest/home), for the three contracts.
- [Data Contracts](https://martinfowler.com/articles/data-contracts.html) on Martin Fowler's site, for more on the third one.
- [Steve Yegge's platform rant](https://courses.cs.washington.edu/courses/cse452/22wi/papers/yegge-platform-rant.html), for the Amazon story.
- My posts on [the API half](/blog/2026-11-14-repeatable-unit-of-a-software-factory/) and [the events and data half](/blog/2026-11-16-asyncapi-cloudevents-data-contract-software-factory-unit/) of the template, and on [apic](/blog/2026-12-21-lightweight-api-requests-in-the-terminal-with-apic/) and [evic](/blog/2026-12-26-catching-events-over-http-with-evic/) for testing both from a terminal.
