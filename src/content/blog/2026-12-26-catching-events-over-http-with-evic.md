---
title: Catching Events over HTTP with evic
date: 2026-12-26
author: dataGriff
description: evic is a small Go CLI that catches events from a message bus or a webhook and answers questions about them over HTTP, shown here on a Christmas present wrapping workshop
tags:
  - evic
  - Events
  - Testing
  - CLI
image:
  path: /assets/2026-12-26-catching-events-over-http-with-evic/link.png
series:
  name: Testing APIs and Events from the Terminal
  part: 2
---

evic is my new CLI that catches events from a message bus or a webhook and answers questions about them over HTTP, so a test can say "this command caused that event" with nothing more than curl.

I wrote this on Christmas Eve, after a day of Christmas shopping, wrapping presents, eating cheese and bread and sharing treats with the dog. I didn't have the heart to publish it on that magical night and reveal I was doing this when I should've been eating mince pies.

evic is the events half of [apic](/blog/2026-12-21-lightweight-api-requests-in-the-terminal-with-apic), which sends the request that causes them.

This post is a quick tour on the made-up payments service inside the binary, then the same steps on a present wrapping workshop of your own. The detail is in the [evic docs](https://evic.sh) and [the course](https://evic.sh/learn/).

Read on fellow hungovercoder.

## Pre-Requisites

- A terminal with curl and [jq](https://github.com/jqlang/jq)
- [apic](https://apic.sh), for the section that writes a test
- For the last section, a service of your own that publishes events, or an idea for one

## Where It Listens

![A flow from left to right. On the left is a box, your service, which publishes events. An arrow labelled events leads to a second box, a bus or a webhook, listing EventBridge, SNS, Kafka, NATS, RabbitMQ and Cloudflare Queues. An arrow labelled listens leads to the third box, evic, one static binary, which keeps the events in memory and checks each payload against its AsyncAPI contract. Three arrows labelled HTTP leave evic to a column of three boxes on the right that ask it questions. They are curl or any HTTP client, apic test, where a feature asks for an event, and an AI agent, through evic mcp](/assets/2026-12-26-catching-events-over-http-with-evic/where-evic-sits.svg)

A test of an API can read the response. The events the call published went to a bus, where the test can't see them. evic listens on that bus, keeps what it hears in memory and answers questions about it on `http://127.0.0.1:4010`, so anything that can make an HTTP request can ask.

## Install

Pick whichever suits your machine:

```bash
brew install hungovercoders/tap/evic
go install github.com/hungovercoders/evic/cmd/evic@latest
curl -fsSL https://raw.githubusercontent.com/hungovercoders/evic/main/install.sh | sh
```

Windows, packages, the Docker image and the GitHub Action are on the [getting started](https://evic.sh/getting-started/#install) page.

## Watch Them Arrive

Before any setup, run this:

```bash
evic demo --ui
```

It starts evic with a made-up payments service beside it that publishes an event every second and a half, and lists them on a screen as they arrive. Nothing is written and nothing leaves the machine. Press `q` to quit.

![The evic terminal UI. On the left is a list of three events with their time, type and id, the first ticked as valid and the second crossed. The second, a PaymentSettled event, is selected and opened on the right, where it is marked as breaking its contract because data.amount is a string and not a number, with its JSON payload below and a curl command to ask evic for it](/assets/2026-12-26-catching-events-over-http-with-evic/evic_ui.svg)

Events are on the left. The one under the cursor is opened on the right, with what its contract said of it and the curl command that asks for it.

## Something to Listen To

The remaining commands ask questions from a second terminal, so run the demo without the screen in the first:

```bash
evic demo
```

After a line saying where it is listening, it prints:

```text
validating: PaymentFailed, PaymentRefunded, PaymentRequested, PaymentSettled
demo: a made-up payments service publishes an event every 1.5s. In another terminal:
  curl 'http://127.0.0.1:4010/v1/events?type=PaymentSettled'
  curl 'http://127.0.0.1:4010/v1/events?where=data.paymentId:p-1000'
  curl 'http://127.0.0.1:4010/v1/events?type=PaymentFailed&absent=3s'
2026-12-24T18:09:36Z  PaymentRequested  demo-1 · valid
2026-12-24T18:09:38Z  PaymentSettled  demo-2 · valid
2026-12-24T18:09:39Z  ReceiptEmailed  demo-3
2026-12-24T18:09:41Z  PaymentRequested  demo-4 · valid
2026-12-24T18:09:42Z  PaymentSettled  demo-5 · INVALID (data.amount: type: 42.00 has type "string", want "number")
2026-12-24T18:09:44Z  PaymentRefunded  demo-6 · valid
```

Leave it running. Each line is an event evic heard, and it prints three questions to try.

## Ask What It Heard

Ask for an event by its type:

```bash
curl -s 'http://127.0.0.1:4010/v1/events?type=PaymentSettled' | jq .
```

```json
{
  "count": 2,
  "cursor": "dnt5xo1zos141tvl2uw.6",
  "events": [
    {
      "id": "demo-2",
      "type": "PaymentSettled",
      "source": "demo-payments",
      "time": "2026-12-24T18:09:38Z",
      "data": {
        "amount": 12.5,
        "currency": "GBP",
        "paymentId": "p-1000"
      },
      "valid": true,
      "errors": []
    },
    {
      "id": "demo-5",
      "type": "PaymentSettled",
      "source": "demo-payments",
      "time": "2026-12-24T18:09:42Z",
      "data": {
        "amount": "42.00",
        "currency": "EUR",
        "paymentId": "p-1001"
      },
      "valid": false,
      "errors": [
        {
          "path": "data.amount",
          "message": "type: 42.00 has type \"string\", want \"number\""
        }
      ]
    }
  ]
}
```

The payload is under `data` whether the event arrived as a CloudEvent or as an EventBridge event. `where` picks events by a field of the payload, so this follows one payment through everything that happened to it:

```bash
curl -s 'http://127.0.0.1:4010/v1/events?where=data.paymentId:p-1000' | jq -c '.events[] | {id, type, valid}'
```

```text
{"id":"demo-1","type":"PaymentRequested","valid":true}
{"id":"demo-2","type":"PaymentSettled","valid":true}
{"id":"demo-3","type":"ReceiptEmailed","valid":null}
{"id":"demo-6","type":"PaymentRefunded","valid":true}
```

## Ask That Nothing Turned Up

A test often needs the opposite. The payment settled, so no `PaymentFailed` should follow. `absent` watches for a while and says whether a match was heard:

```bash
curl -s 'http://127.0.0.1:4010/v1/events?type=PaymentFailed&absent=3s' | jq .
```

```json
{
  "count": 0,
  "cursor": "dnt5xo1zos141tvl2uw.8",
  "events": [],
  "absent": {
    "window": "3s",
    "held": true
  }
}
```

The answer takes three seconds to come back. `held` is `true` because the demo never publishes a `PaymentFailed`.

## A Contract Catches a Bad Payload

The demo checks every payload against a built-in [AsyncAPI](https://www.asyncapi.com) contract, and each event carries the verdict as `valid`. The second `PaymentSettled` above sent its amount as the text `"42.00"`, so it is `valid: false` with the path and the reason. `ReceiptEmailed` is `null` because no contract covers it.

Your own contracts go in with `--contracts`, which the last section of this post uses.

## Say It in a Feature

The [apic post](/blog/2026-12-21-lightweight-api-requests-in-the-terminal-with-apic/#tests-in-plain-english) ran requests as tests written in Gherkin. The feature file comes first, because it says what should happen before anything exists to check it. This one says the first payment settles and nothing fails:

```bash
mkdir -p shop/features
cat > shop/features/payments.feature <<'GHERKIN'
Feature: The demo's payments

  Scenario: The first payment settles
    Then a PaymentSettled event is published for paymentId "p-1000"
    And the response body "$.events[0].data.currency" is "GBP"

  Scenario: Nothing fails
    Then no PaymentFailed event is published for paymentId "p-1000"
GHERKIN
apic test -C shop
```

Among what it prints:

```text
2 scenarios (2 undefined)
3 steps (2 undefined, 1 skipped)
```

apic has no request behind either sentence about an event yet, so it calls them undefined and exits `1`. evic's API is plain HTTP, so apic can ask it like any other API, and evic writes the requests:

```bash
evic init --apic -C shop
```

That writes `shop/events.http`, four requests against evic. This is the one behind the first sentence:

```http
### An event was published: polls until it arrives
# @name event-published
# @step a {type} event is published for {field} {value}
# @retry 20 250ms
# @assert status == 200
# @assert body.$.count >= 1
# @assert body.$.events[0].valid != false
POST {{evicUrl}}/v1/events/search
Content-Type: application/json

{
  "type": "{{type}}",
  "where": ["data.{{field}}:{{value}}"],
  "since": "{{evicCursor}}"
}
```

`# @step` is the sentence from the feature, with the type, the field and the value as blanks to fill. `# @retry` asks again every quarter of a second, because an event takes a moment to arrive. The last assertion fails the step if the event breaks its contract.

Run the feature again:

```bash
apic test -C shop
```

The run ends with:

```text
2 scenarios (2 passed)
3 steps (3 passed)
3.011629106s
```

The three seconds are the second scenario, watching for a failure that never came.

Against the demo there is no API to call, so these scenarios ask about events evic already holds. In a project of your own the feature marks the moment, calls your API, then asks:

```gherkin
Background:
  Given I am watching for events

Scenario: Settling a payment publishes PaymentSettled
  Given a payment of 25.50 GBP is taken
  When the payment is settled
  Then a PaymentSettled event is published for paymentId "{{paymentId}}"
  And no PaymentFailed event is published for paymentId "{{paymentId}}"
```

`I am watching for events` is another of the four requests. The two middle steps are requests to your own API, in your own `.http` file. The [payments example](https://github.com/hungovercoders/evic/tree/main/examples/payments) in evic's repo is this, whole and runnable.

## Agents Ask the Same Way

`evic ui` is the only interactive command. The others take `--json`, and the API is plain HTTP, so an agent that can run curl can already ask. To set a project up for one, run this in the project:

```bash
evic init --agents
```

That writes three skills, on using evic, on designing events and on securing them, and registers `evic mcp` in `.mcp.json`. The MCP server gives the agent three tools, `events`, `health` and `mock`.

When you are done with the demo, press Ctrl+C in the first terminal and delete the `shop` folder.

## Now Wrap Your Own Events

evic needs to know two things about your events. It needs their contract, if you want payloads checked, and it needs where to listen.

### 1. Write the Contract

Make a folder for the service and put an AsyncAPI 3 document in it. Here is one for a workshop that publishes an event for every present wrapped:

```bash
mkdir -p workshop/asyncapi && cd workshop
```

<details>
<summary>asyncapi/workshop.yaml</summary>

```yaml
asyncapi: 3.0.0
info:
  title: Workshop events
  version: 1.0.0
channels:
  workshop:
    address: workshop
    messages:
      PresentWrapped:
        $ref: "#/components/messages/PresentWrapped"
operations:
  publishWorkshop:
    action: send
    channel:
      $ref: "#/channels/workshop"
components:
  messages:
    PresentWrapped:
      summary: A present was wrapped.
      payload:
        type: object
        required: [presentId, gift, weightKg]
        properties:
          presentId:
            type: string
          gift:
            type: string
          weightKg:
            type: number
      examples:
        - name: A bag of treats for the dog
          payload: { presentId: present-1, gift: Dog treats, weightKg: 0.4 }
```

</details>

`evic check` reads the contracts before anything runs and reports what is wrong with them:

```bash
evic check --contracts ./asyncapi
```

```text
checked 1 document, 1 message: no problems
```

### 2. Deliver a Present by Hand

Start evic with the contract. With no bus named, it takes events over HTTP:

```bash
evic serve --contracts ./asyncapi
```

In a second terminal, deliver two `PresentWrapped` events as CloudEvents. The second has its weight as a word:

```bash
curl -s -X POST http://127.0.0.1:4010/v1/ingest \
  -H 'Content-Type: application/cloudevents+json' \
  -d '{"specversion":"1.0","id":"e-1","type":"PresentWrapped","source":"workshop","data":{"presentId":"present-7","gift":"Cheese board","weightKg":1.2}}'

curl -s -X POST http://127.0.0.1:4010/v1/ingest \
  -H 'Content-Type: application/cloudevents+json' \
  -d '{"specversion":"1.0","id":"e-2","type":"PresentWrapped","source":"workshop","data":{"presentId":"present-8","gift":"Sourdough loaf","weightKg":"heavy"}}'
```

Each answers `{"accepted":1}`. Ask what evic made of them:

```bash
curl -s 'http://127.0.0.1:4010/v1/events?type=PresentWrapped' | jq -c '.events[] | {id, valid, errors}'
```

```text
{"id":"e-1","valid":true,"errors":[]}
{"id":"e-2","valid":false,"errors":[{"path":"data.weightKg","message":"type: heavy has type \"string\", want \"number\""}]}
```

Stop evic with Ctrl+C. What it heard was only ever in memory, so it is gone.

### 3. Point It at the Bus

Your service publishes to a bus, so tell evic which one. Each of these is `evic serve` with one more flag, and the API your tests call is the same for all of them:

```bash
evic serve --bus workshop                                        # Amazon EventBridge
evic serve --sns arn:aws:sns:eu-west-2:123456789012:workshop     # Amazon SNS
evic serve --kafka localhost:9092 --topic workshop               # Kafka
evic serve --nats nats://localhost:4222 --subject 'workshop.>'   # NATS
evic serve --rabbitmq amqp://localhost --exchange workshop       # RabbitMQ
```

The [getting started](https://evic.sh/getting-started/#listen-on-a-bus) page says what each one creates on the bus and what it needs, and it covers Cloudflare Queues too.

### 4. Stand In for a Service That Isn't There

If the service doesn't exist yet, `evic mock` publishes events made from the contract. With `--every 0` it publishes only when asked:

```bash
evic mock --contracts ./asyncapi --every 0
```

From the second terminal, ask for a `PresentWrapped` with a `presentId` of your choosing, then ask evic for it:

```bash
curl -s -d '{"type":"PresentWrapped","data":{"presentId":"present-42"}}' http://127.0.0.1:4010/v1/mock
curl -s 'http://127.0.0.1:4010/v1/events?where=data.presentId:present-42' | jq -c '.events[] | {type, data, valid}'
```

```text
{"type":"PresentWrapped","data":{"gift":"Dog treats","presentId":"present-42","weightKg":0.4},"valid":true}
```

The gift and its weight came from the example in the contract. Stop it with Ctrl+C.

### 5. Put It in the Pipeline

A pipeline runs `evic check` first, then starts evic, waits for `GET /v1/health` to answer `200`, runs the tests and stops it. An event published before evic is ready may not be caught, so the wait matters. The course's [pipeline lesson](https://evic.sh/learn/10-ci/) has the script and the GitHub Actions workflow.

## Cheat Sheet

The full list is in the [CLI reference](https://evic.sh/cli/).

| Command | What it does |
| --- | --- |
| `evic demo` | A made-up service to listen to |
| `evic serve` | Listen and answer over HTTP |
| `evic ui` | The same, on a screen |
| `evic tail` | Print events as JSON lines |
| `evic check` | Read the contracts first |
| `evic mock` | Publish from the contracts |
| `evic init --apic` | Write `events.http` for apic |
| `evic init --agents` | Skills and the MCP server |

And the questions:

| Query | What it asks |
| --- | --- |
| `type=PresentWrapped` | Events of that type |
| `where=data.presentId:present-7` | Events with that field |
| `absent=3s` | That none turns up |

## The Verdict

apic is standalone. evic often needs extra pieces of infrastructure to get at the events.

To listen on EventBridge it puts a temporary rule and queue on the bus. On SNS it subscribes a temporary queue to the topic, and on RabbitMQ it binds a queue of its own to the exchange. It removes them when it stops, but while it runs they are extra things in the account or on the broker.

That could make evic too invasive for a production environment. For local work it's fine.

## Sources and Further Reading

- [evic docs](https://evic.sh), with [the HTTP API](https://evic.sh/http-api/), [the `where` syntax](https://evic.sh/where/) and [validation](https://evic.sh/validation/)
- [How evic compares](https://evic.sh/comparison/) with other ways of testing events
- [The cookbook](https://evic.sh/cookbook/), for the same assertions from a shell, a test framework and GitHub Actions
- [AsyncAPI 3](https://www.asyncapi.com/docs/reference/specification/v3.0.0) and [CloudEvents](https://cloudevents.io), the two specs evic reads
- [apic](https://apic.sh), which runs the features

## Wrap Up

evic is at version 0.2 and still moving. To see the most up to date version of the code go to [github.com/hungovercoders/evic](https://github.com/hungovercoders/evic). Crack open a can, run `evic demo --ui`, then `evic serve` beside a service of your own. Well done on catching your first events, and Merry Christmas fellow hungovercoder!
