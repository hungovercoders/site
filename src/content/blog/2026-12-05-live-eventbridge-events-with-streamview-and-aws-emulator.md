---
title: Live EventBridge Events with streamview and AWS Emulator
date: 2026-12-05
author: dataGriff
description: Tapping an Amazon EventBridge bus into streamview, the live event timeline from the EventCatalog team, with a night at a made-up craft beer bar running on AWS Emulator and no AWS account in sight
tags:
  - EventCatalog
  - streamview
  - EventBridge
  - AWS Emulator
image:
  path: /assets/2026-12-05-live-eventbridge-events-with-streamview-and-aws-emulator/link.png
---

streamview is the new live event timeline from the EventCatalog team, whose tooling I love, and my goal was to understand if I could use it on a serverless setup with Amazon EventBridge. I was at the mercy of a two night out hangover, from a work Christmas do and a mates get together the following day. Over Slack I had been described as a cartoon drunk and a light bulb thief at the Christmas do, and luckily that was the worst of the missing memories that were filled in. A new tool from EventCatalog brightened up my day.

[EventCatalog](https://www.eventcatalog.dev) documents the events of a system, and I [deployed it to Azure Static Web Apps](/blog/2024-12-13-deploy-event-catalog-on-azure-static-web-apps/) back in 2024. [streamview](https://www.eventcatalog.dev/tools/streamview) comes from the same company and does a different job. It shows the events as they happen.

This post puts a night at a made-up bar pouring [Tiny Rebel](https://www.tinyrebel.co.uk/) beer onto an EventBridge bus, taps that bus into streamview, and answers the serverless question. It is a route through the tools and not the reference for them. The [streamview docs](https://www.eventcatalog.dev/tools/streamview/docs) are the source, and the longer do-it-by-hand version lives in the [learn.streamview](https://github.com/hungovercoders/learn.streamview) repo.

Read on fellow hungovercoder.

## Pre-Requisites

- [streamview](https://www.eventcatalog.dev/tools/streamview/docs/how-to/install-streamview), or Docker to run its image
- The [AWS CLI](https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html), [jq](https://jqlang.org) and [task](https://taskfile.dev)
- Docker on macOS, where [AWS Emulator](https://github.com/aws/aws-emulator) has no native package. On Windows, use WSL
- The [learn.streamview](https://github.com/hungovercoders/learn.streamview) repo cloned

## Where streamview Sits

streamview reads Kafka, NATS and RabbitMQ, takes webhooks, and reads any command that prints JSON. EventBridge is not on that list. Its [limits page](https://www.eventcatalog.dev/tools/streamview/docs/reference/limits) says "There are no adapters for SNS, SQS, or EventBridge. streamview shows their icons if an event has that `broker` value."

A bus has nothing to connect to anyway. It pushes events at targets and keeps no log to read back. So the bus gets one more target, a queue of its own, and a small script feeds that queue to streamview.

![A publisher script sends rounds of beer to the taproom EventBridge bus. The bus delivers to your real consumers through their own rules, and a catch-all rule copies every event to an SQS queue called streamview-tap. The tap.sh script turns each event into a CloudEvent and streamview shows them in the browser, one lane per detail-type](/assets/2026-12-05-live-eventbridge-events-with-streamview-and-aws-emulator/eventbridge-tap.svg)

## Open the Bar

Install streamview, then let the repo do the rest:

```bash
curl -fsSL https://github.com/event-catalog/streamview/releases/latest/download/install.sh | sh

git clone https://github.com/hungovercoders/learn.streamview.git
cd learn.streamview
task
```

`task` starts AWS Emulator, creates the bus and the tap, and opens streamview on `localhost:4747`. The emulator answers the AWS APIs on a local port, so there is no account and no bill. On Linux and WSL the script downloads a pinned version and checks AWS's signature, and on macOS it runs the emulator in Docker.

In a second terminal, start serving:

```bash
task publish
```

```text
round 1 rnd_00001_19476: 2 x Clwb Tropica, drunk
round 2 rnd_00002_2632: 1 x Cwtch, drunk
round 3 rnd_00003_10431: 3 x Easy Livin, drunk
```

Each round is a `BeerBought`, then a `BeerPoured`, then a `BeerDrunk` or one time in ten a `BeerSpilled`. One round in ten never starts, because the till sends a `CardDeclined`. Here are 40 of them arriving in a little under two minutes, played back fast:

<video autoplay loop muted playsinline controls>
  <source src="/assets/2026-12-05-live-eventbridge-events-with-streamview-and-aws-emulator/bar-night-live.mp4" type="video/mp4">
  <source src="/assets/2026-12-05-live-eventbridge-events-with-streamview-and-aws-emulator/bar-night-live.webm" type="video/webm">
  <img src="/assets/2026-12-05-live-eventbridge-events-with-streamview-and-aws-emulator/bar-night-live.gif" alt="The streamview page filling with live events from the taproom bus on AWS Emulator. Five lanes, BeerBought, BeerPoured, BeerDrunk, BeerSpilled and CardDeclined, each carry the EventBridge icon and gain a bar for every event. The CardDeclined bars are red and one BeerBought bar is amber">
</video>

Each `detail-type` gets a lane of its own, and the declined cards are red without any setup. A spilled pint stays white. streamview [picks red from the name](https://www.eventcatalog.dev/tools/streamview/docs/reference/the-page), on words such as failed, declined and error, and spilled is not one of them.

## Fit the Tap

The tap is four AWS calls. They make a queue that exists only for streamview and a rule that matches every event on the bus, let that rule write to that queue, and set the queue as the rule's target. The rule works because an empty prefix matches every source:

```bash
aws events put-rule --name streamview-tap-all --event-bus-name taproom \
  --event-pattern '{"source":[{"prefix":""}]}'
```

I'll be honest, my preference would be not to have to deploy a queue at all. If there has to be one, it is separate on purpose. Reading an SQS message hides it from every other reader, so a tap on a queue your service already reads would steal its messages. This one belongs to streamview, and your real consumers keep their own rules and queues.

<details>
<summary>scripts/setup.sh</summary>

```bash
#!/usr/bin/env bash
# Creates the event bus, a dedicated tap queue, and a catch-all rule that
# copies every event on the bus into the tap queue for streamview.
# Safe to run more than once.
set -euo pipefail
. "$(dirname "$0")/env.sh"

if aws events describe-event-bus --name "$BUS" >/dev/null 2>&1; then
  log "bus $BUS already exists"
else
  aws events create-event-bus --name "$BUS" >/dev/null
  log "created bus $BUS"
fi

QURL=$(aws sqs create-queue --queue-name "$TAP_QUEUE" \
  --attributes MessageRetentionPeriod=3600 --query QueueUrl --output text)
QARN=$(aws sqs get-queue-attributes --queue-url "$QURL" \
  --attribute-names QueueArn --query Attributes.QueueArn --output text)
log "tap queue $QARN"

# An empty prefix matches every source, so the rule copies every event on the bus.
# Checked on AWS Emulator 1.0.545 and 1.0.1046: both deliver for it.
RULE_ARN=$(aws events put-rule --name "$TAP_RULE" --event-bus-name "$BUS" \
  --event-pattern '{"source":[{"prefix":""}]}' --query RuleArn --output text)
log "rule $RULE_ARN"

# Lets EventBridge write to the queue. Needed on real AWS and on AWS Emulator.
POLICY=$(jq -nc --arg q "$QARN" --arg r "$RULE_ARN" '{
  Version: "2012-10-17",
  Statement: [{
    Effect: "Allow",
    Principal: { Service: "events.amazonaws.com" },
    Action: "sqs:SendMessage",
    Resource: $q,
    Condition: { ArnEquals: { "aws:SourceArn": $r } }
  }]
}')
aws sqs set-queue-attributes --queue-url "$QURL" \
  --attributes "$(jq -nc --arg p "$POLICY" '{Policy: $p}')"

aws events put-targets --rule "$TAP_RULE" --event-bus-name "$BUS" \
  --targets "Id=streamview-tap,Arn=$QARN" >/dev/null
log "done: every event on $BUS is copied to $TAP_QUEUE"
```

</details>

## From Envelope to CloudEvent

What lands in the queue is the EventBridge envelope, with the round tucked inside `detail`:

```json
{"version":"0","id":"18ef0889-03fa-1799-0000-0000000000e9","detail-type":"BeerBought","source":"com.hungovercoders.till","account":"000000000000","time":"2026-12-07T17:22:40Z","region":"us-east-1","resources":[],"detail":{"roundId":"rnd_00001_32037","drinkerId":"drinker_00065","beer":"Stay Puft","pints":4,"price":24.4,"currency":"GBP"}}
```

streamview keeps every event as a [CloudEvent](https://www.eventcatalog.dev/tools/streamview/docs/reference/event-format). `scripts/tap.sh` long-polls the queue and uses jq to turn each envelope into one:

- `type`, which names the lane, comes from `detail-type`.
- `correlationid`, which joins one round across the lanes, comes from `detail.roundId`.
- `data`, which streamview filters on and checks for a change of shape, is `detail`.
- `broker` is `eventbridge`, which gives the lanes the EventBridge icon.

Then it is one pipe, which `task view` runs for you:

```bash
scripts/tap.sh | streamview serve - --open
```

<details>
<summary>scripts/tap.sh</summary>

```bash
#!/usr/bin/env bash
# Reads the dedicated tap queue and prints one CloudEvent per line,
# ready to pipe into `streamview serve -`.
#
# This queue exists only for streamview, so deleting what we read takes
# nothing away from your real consumers. Never point this at a consumer's queue.
#
#   ./scripts/tap.sh | streamview serve - --open
set -euo pipefail
. "$(dirname "$0")/env.sh"

QURL=$(tap_queue_url)
log "tapping $QURL (bus $BUS)"

# EventBridge envelope -> CloudEvent that streamview understands.
# broker "eventbridge" gives the lane the EventBridge icon,
# detail.roundId (or detail.correlationId) joins one round across lanes.
TO_CLOUDEVENT='
  .Messages[]?.Body | fromjson | {
    specversion: "1.0",
    id: .id,
    source: .source,
    type: .["detail-type"],
    time: .time,
    broker: "eventbridge",
    channel: $bus,
    correlationid: (.detail.roundId // .detail.correlationId // null),
    data: .detail
  } | with_entries(select(.value != null))'

while true; do
  if ! resp=$(aws sqs receive-message --queue-url "$QURL" \
      --max-number-of-messages 10 --wait-time-seconds 10 --output json 2>/dev/null); then
    log "receive failed, retrying"; sleep 2; continue
  fi
  [ -z "$resp" ] && continue

  jq -c --arg bus "$BUS" "$TO_CLOUDEVENT" <<<"$resp"

  entries=$(jq -c '[.Messages[]? | {Id: .MessageId, ReceiptHandle: .ReceiptHandle}]' <<<"$resp")
  if [ "$entries" != "[]" ]; then
    aws sqs delete-message-batch --queue-url "$QURL" --entries "$entries" >/dev/null
  fi
done
```

</details>

## A Bad Release in Amber

After 25 rounds the publisher plays a bad release of the till, and now and then sends `price` as text where it had been a number. Nothing reports it. The events still flow and the rate looks the same.

streamview [learns the usual shape](https://www.eventcatalog.dev/tools/streamview/docs/explanation/flagged-events) of each lane from its first 20 events and flags what differs after that in amber. Click one and the panel says what changed:

![The streamview page with one amber BeerBought event open. The panel is headed Shape drift and reads Differs from the usual shape of this type, price: usually number, sent as string. Below it a trace of 3 events over 2.0 seconds lists BeerBought, BeerPoured one second later and BeerDrunk two seconds later, joined across the lanes by a blue line. The CardDeclined lane has five red bars](/assets/2026-12-05-live-eventbridge-events-with-streamview-and-aws-emulator/drift-and-trace.png)

The panel reads "`price`: usually number, sent as string", on a round of one pint of Fubar. The same click traces the round. streamview joins every event with that `roundId`, here three of them over two seconds, with a blue line across the lanes.

No schema is loaded for any of this, so amber means "this changed" and not "this is wrong". The step times are whole seconds because the `time` on the envelope has no fraction of a second.

## The Lazy Tap

`tap.sh` spends most of its lines on jq, turning each EventBridge envelope into a CloudEvent. That step may not be needed. streamview also reads plain JSON records, and it already knows `detail-type` and `time` as field names. So the lazy tap skips the jq and hands streamview the envelopes as they come off the queue.

With a few of them saved in `raw.ndjson` (the [tutorial](https://github.com/hungovercoders/learn.streamview/blob/main/docs/1.eventbridge_streamview.md#the-lazy-tap) has the command), it is one line:

```bash
streamview serve raw.ndjson --db raw.db --port 4750 \
  --correlation-field detail.roundId --icon eventbridge --open
```

```text
raw.ndjson: end of input, 6 events accepted, 0 rejected
```

Six envelopes gave six events, in lanes named after their `detail-type` and traced by `detail.roundId`. So it works.

What it loses is the amber flag. streamview checks the shape of `data`, and only its top level. The two taps put different things there:

```text
tap.sh      data = { roundId, drinkerId, beer, pints, price, currency }
lazy tap    data = { id, source, detail-type, time, detail: { roundId, ..., price } }
```

With `tap.sh` the round's fields are the top level, so a `price` that turns to text is seen. With the lazy tap the top level is the envelope, which is the same on every event, and `price` sits one level down inside `detail` where streamview does not look. The bad release goes unflagged.

So the lazy tap is fine for a quick look at what is on a bus, and the jq in `tap.sh` stays for catching a change of shape.

## A Bus per Domain

One bus is the simple case. I have used a bus per domain, so the next question is whether the till, the bar and the tables on three buses can still share one page.

They can. streamview's [event format](https://www.eventcatalog.dev/tools/streamview/docs/reference/event-format) says events with the same `type`, `broker` and `channel` share a lane, and `channel` is the name of the topic, queue or bus. So each bus keeps its own lanes. The trace goes by `correlationid` and not by bus, so one round still joins up across all three.

`tap.sh` reads one bus. The repo also has a [prototype adapter](https://github.com/hungovercoders/learn.streamview/tree/main/adapters/eventbridge) in Node.js, in the shape of the ones that ship with streamview, and it takes a list. It fits a rule and a queue of its own to each bus, and removes them when it stops.

This part needs Node.js. Leave the emulator running, stop `task view` and `task publish` with Ctrl-C, and delete `streamview.db` so the page starts empty:

```bash
rm -f streamview.db*
BUS=till,bar,tables ./scripts/adapter.sh | streamview serve - --open
BUS_PER_DOMAIN=1 COUNT=12 DRIFT=0 ./scripts/publish.sh    # in a second terminal
```

```text
[eventbridge] reading the bus tables through the rule and the queue streamview-tap-d4675d93
[eventbridge] reading the bus till through the rule and the queue streamview-tap-482c798f
[eventbridge] reading the bus bar through the rule and the queue streamview-tap-2731e0d2
```

Twelve rounds put 34 events on the three buses, and streamview's `/api/stats` counted 34 received, 34 stored and none rejected. Click a round and the panel names its bus, and the blue line crosses all three:

![The streamview page with five lanes: BeerBought and BeerPoured with 11 events each, BeerDrunk with 9, BeerSpilled with 2 and CardDeclined with 1 in red. One BeerBought event is open. The panel reads EventBridge bus, till, and a trace of 3 events over 2.0 seconds lists BeerBought, BeerPoured 1.2 seconds later and BeerDrunk 2.0 seconds later, joined across three lanes by a blue line](/assets/2026-12-05-live-eventbridge-events-with-streamview-and-aws-emulator/three-buses-one-trace.png)

The lanes carry no bus name here, because each type lives on one bus. streamview [adds the channel to a lane's name](https://www.eventcatalog.dev/tools/streamview/docs/reference/the-page) only when two lanes share a name. The same round, as the adapter printed it, with the bus first:

```text
till    BeerBought  2026-12-07T17:21:59.982Z
bar     BeerPoured  2026-12-07T17:22:01.195Z
tables  BeerDrunk   2026-12-07T17:22:02.004Z
```

The times have milliseconds here. The adapter uses the moment SQS records the event arriving in the queue, where `tap.sh` has only the envelope's whole seconds.

The buses must be in one account and one Region. A bus per domain with an account per domain needs an adapter for each account, and that is not tried.

## Tidy Up

Stop the adapter with Ctrl-C, so it removes its rules and queues, then:

```bash
task down
rm -f streamview.db*
```

`task down` stops the emulator, and the buses and queues go with it. streamview keeps its events in `streamview.db`, so delete that for a clean page next time.

## The Serverless Answer

Yes, with a tap. Each bus needs one rule and one queue, and neither touches a real consumer.

streamview itself is a program and not a service. It runs on a laptop for as long as someone is looking. It has no login, so anyone who can open the page can read every event, and it listens on `127.0.0.1` only unless told otherwise. It also sees only what happens while the tap is fitted. EventBridge keeps no history to replay, and the tap queue holds an hour.

I'd use it as is, queue and all. I happen to be using EventBridge at the moment because it is low maintenance and cheap, so a queue for streamview is a small price.

Everything above ran on AWS Emulator. The same scripts take `USE_REAL_AWS=1` and a bus name for a real account, and that run is still to do:

```bash
USE_REAL_AWS=1 BUS=my-bus ./scripts/setup.sh
USE_REAL_AWS=1 BUS=my-bus ./scripts/tap.sh | streamview serve - --open
```

## Next Steps

streamview is built to take more adapters. Its [design page](https://www.eventcatalog.dev/tools/streamview/docs/explanation/how-streamview-works) says the server knows nothing about any broker and only reads lines of JSON, and each adapter is a small separate program that prints them. The RabbitMQ adapter already works the way this tap does, with a queue of its own that takes nothing from your consumers. The EventBridge icon is in the page waiting.

So I'm wondering whether to try to contribute this one. EventBridge is not on the [roadmap](https://github.com/event-catalog/streamview/blob/main/ROADMAP.md), which asks for an issue first, so the next step is to open one and ask whether a guide or a full `streamview eventbridge` command would be wanted. The prototype adapter above is a start on the second, and it has only run against the emulator. The run against a real account comes before the issue.

Well done on tapping your first bus, fellow hungovercoder. The longer version, one AWS command at a time, is in the repo at [github.com/hungovercoders/learn.streamview](https://github.com/hungovercoders/learn.streamview), or in case I renamed it drunkenly check out [hungovercoders github](https://github.com/hungovercoders).

## Sources and Further Reading

- The [streamview documentation](https://www.eventcatalog.dev/tools/streamview/docs), its [event format](https://www.eventcatalog.dev/tools/streamview/docs/reference/event-format), its [limits](https://www.eventcatalog.dev/tools/streamview/docs/reference/limits) and how it [flags events](https://www.eventcatalog.dev/tools/streamview/docs/explanation/flagged-events). The same pages are in the program as `streamview docs`.
- [streamview on GitHub](https://github.com/event-catalog/streamview), with Kafka, NATS and RabbitMQ example systems.
- [EventCatalog](https://www.eventcatalog.dev), the documentation tool for event-driven systems from the same team.
- The [AWS Emulator](https://github.com/aws/aws-emulator) repo and its [user guide](https://docs.aws.amazon.com/emulator/latest/userguide/).
- [Amazon EventBridge event patterns](https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-event-patterns.html), for rules narrower than a catch-all.
- [learn.streamview](https://github.com/hungovercoders/learn.streamview), with the [do-it-by-hand tutorial](https://github.com/hungovercoders/learn.streamview/blob/main/docs/1.eventbridge_streamview.md).
