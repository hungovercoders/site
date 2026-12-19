---
title: Lightweight API Requests in the Terminal with apic
date: 2026-12-19
author: dataGriff
description: apic is a small Go CLI I built to run plain .http files from the terminal, CI or an AI agent, inspired by how good Harlequin feels to use
tags:
  - apic
  - API
  - CLI
  - hungovercoders
image:
  path: /assets/2026-12-19-lightweight-api-requests-in-the-terminal-with-apic/link.png
---

Lightweight CLI tools are my favourite kind of software, and [apic](https://apic.sh) is the one I ended up building myself. It runs API requests from plain `.http` files, in the terminal, in CI or from an AI agent, and it ships as one static binary. The nudge came from [Harlequin](https://harlequin.sh), the terminal SQL IDE I gushed about in [the DuckDB post](/blog/2026-09-13-delightful-local-data-engineering-with-duckdb-and-harlequin). Harlequin made querying data a joy without leaving the terminal, and I wanted the same feeling for calling an API.

This post is a quick tour using the fake API that comes inside the binary, so there is nothing to sign up for and nothing to deploy. For the detail, go to the [apic docs](https://apic.sh) or [the course](https://apic.sh/learn/).

Read on fellow hungovercoder.

## Pre-Requisites

- A terminal
- Two minutes

## Why another API tool?

I like the `.http` format. It is a text file with the request written out as it goes over the wire, [VS Code REST Client](https://marketplace.visualstudio.com/items?itemName=humao.rest-client) and JetBrains can both send it with one click, and it sits in git next to the code it calls. The trouble starts when you leave the editor. The same file can't run in a pipeline, and an agent can't run it either, so the requests get written out a second time as curl in a shell script and the two copies drift apart.

Harlequin showed me what I wanted instead. It is one small tool with a lovely terminal UI for humans, and it has `hsql` beside it for scripts and agents, both on the same engine. apic is my go at that shape for APIs:

- `apic ui` is a terminal UI for mooching about
- `apic run` is the headless half, with `--json` output and exit codes that mean something
- `apic test` runs Gherkin features over the same requests
- `apic mcp` hands the requests to an AI agent as tools

All of them read the same `.http` files, and your editor still sends them with one click.

## Install

Pick whichever suits your machine:

```bash
brew install hungovercoders/tap/apic
go install github.com/hungovercoders/apic/cmd/apic@latest
curl -fsSL https://raw.githubusercontent.com/hungovercoders/apic/main/install.sh | sh
```

Windows, packages, the Docker image and the GitHub Action are on the [getting started](https://apic.sh/getting-started/) page.

## The thirty second look

Before any setup, run this:

```bash
apic ui --demo
```

It serves a fake API inside the same process and opens the UI on it. Quitting shuts the server down and cleans up after itself.

![The apic terminal UI on the demo project: a list of 24 requests grouped by file on the left, each with a green tick, its method, name, status code and timing, and on the right the response tab showing the request sent to localhost and what came back](/assets/2026-12-19-lightweight-api-requests-in-the-terminal-with-apic/apic_ui.svg)

Requests are on the left, grouped by file. The response, the checks, the session and the history are on the right. Press enter to send a request.

## A project to poke at

For the rest of the post we want the files on disk. In one terminal run:

```bash
apic demo
```

That writes a project to `./apic-demo` and serves the fake API on `http://localhost:8089`. In a second terminal:

```bash
cd apic-demo
```

The project is a handful of text files:

```text
apic-demo/
├── apic.yaml
├── auth.http
├── explore.http
├── jobs.http
├── todos.http
├── features/todos.feature
├── http-client.env.json
└── http-client.private.env.json
```

`http-client.env.json` holds the environments and `http-client.private.env.json` holds the secrets, which is the same split JetBrains uses. The demo writes a `.gitignore` that keeps the private one out of git.

## A request is a text file

Here are the first two requests in `auth.http`:

```http
### Log in and keep the token
# @name login
# @step I am logged in
# @assert status == 200
# @capture token = body.$.access_token
POST {{baseUrl}}/auth/login
Content-Type: application/json

{"user": "{{user}}", "password": "{{password}}"}

### Who am I, using the token captured by login (which runs first if needed)
# @name whoami
# @step I ask who I am
# @ref login
# @assert status == 200
# @assert body.$.email endsWith @example.com
GET {{baseUrl}}/me
Authorization: Bearer {{token}}
```

Everything apic adds lives in `# @directive` comments above the request line. The request itself is untouched, so the file still works in VS Code and JetBrains. `@assert` is a check, `@capture` keeps a value for later requests, and `@ref` says which request to run first if that value is missing.

## Run one

```bash
apic run login
```

```text
POST http://localhost:8089/auth/login
200 OK · 1 ms · 30 B

{
  "access_token": "mock-token"
}

✓ status == 200
↳ token = mock-token
```

The token is captured and kept in `.apic/session.json`, so the next request finds it:

```bash
apic run whoami
```

```text
GET http://localhost:8089/me
200 OK · 0 ms · 30 B

{
  "email": "alice@example.com"
}

✓ status == 200
✓ body.$.email endsWith @example.com
```

That is login once, then carry on. There was no token to copy and paste between requests.

## A file is a flow

Give `run` a file instead of a name and it sends every request in order. With `--json` you get one JSON object per request:

```bash
apic run auth.http --json | jq '{name: .request.name, ok, status: .response.status}'
```

The exit code is the contract. It is `0` for ok, `1` when an assertion or capture failed, `2` for a usage or parse problem and `3` for a network error. That makes it a smoke test for a pipeline with no test framework in sight. `apic validate` parses every file without sending anything, which is a cheap first gate in CI.

When someone asks for "just the curl", you don't need to write it by hand:

```bash
apic curl whoami
```

```text
curl -sS \
  -H 'Authorization: Bearer mock-token' \
  'http://localhost:8089/me'
```

## Features over the same requests

Those `# @step` lines give a request a plain English phrase. A Gherkin feature can then use the phrase, and this one is from `features/todos.feature`:

```gherkin
Feature: Todos

  Background:
    Given I am logged in

  Scenario: The list always has something in it
    When I list the todos
    Then the response status is 200
    And the response body "$.#" is not "0"
```

```bash
apic test
```

```text
8 scenarios (8 passed)
47 steps (47 passed)
```

There is no step code to write. The steps are the requests you already have, plus a built-in vocabulary for checking the response. This fits the [spec driven testing](/blog/2026-11-22-testing-trophy-for-ai-agents-from-bdd-and-contract-specs) I have been banging on about lately.

## An agent can drive it too

This is the `hsql` half of the idea. Every command except `apic ui` is non-interactive and takes `--json`, so any agent that can run a shell command can use apic. For a tighter fit there is an MCP server:

```bash
claude mcp add api -- apic mcp
```

The agent then gets the project's requests as tools, such as `list_requests`, `describe_request` and `run_request`. `apic skill install` writes a briefing into the project that the agent reads before it starts. Request headers that carry credentials come back as `***` in the JSON, and the MCP server only sends to hosts the project's own files name unless you tell it otherwise.

## Mock before the backend exists

If you have an OpenAPI document and no API yet, apic will serve the document as a mock:

```bash
apic mock openapi.yaml
```

Write the requests and the features against the mock, then point the environment at the real API once it exists.

## Now do it on your own API

The demo is a fake API, so here is the same thing against a real one. In the repo of an API you own, make a folder for the requests and scaffold a project:

```bash
mkdir api && cd api
apic init
```

That writes a small project to edit:

```text
api/
├── apic.yaml
├── api.http
├── features/smoke.feature
├── http-client.env.json
├── http-client.private.env.json
└── .gitignore
```

It also writes the agent skill and an `.mcp.json`, so an agent working in the repo already knows how to call the API.

### 1. Say where the API lives

Open `http-client.env.json` and swap the example URL for yours. Add an environment for each place the API runs:

```json
{
  "$shared": {},
  "dev": {
    "baseUrl": "http://localhost:3000"
  },
  "staging": {
    "baseUrl": "https://staging.example.com"
  }
}
```

`dev` is the default because `apic.yaml` says so. Anything else is `--env staging` away.

### 2. Put the secrets in the private file

Keys and passwords go in `http-client.private.env.json`, which the generated `.gitignore` already keeps out of git:

```json
{
  "dev": {
    "apiKey": "change-me"
  }
}
```

Run `apic env` to see which variables resolve and which file each came from. Secrets are masked in the output.

### 3. Write the first request

`api.http` comes with a `ping` request. Change the path to one your API really has:

```http
### Is the API up?
# @name ping
# @assert status == 200
GET {{baseUrl}}/health
Accept: application/json
```

```bash
apic run ping
```

A green tick here means the URL, the environment and the network are all good, and everything after this is adding requests.

### 4. Bring in the requests you already have

You probably don't need to type the rest by hand. If the API has an OpenAPI document, apic writes a request for every operation:

```bash
apic import openapi.yaml
```

A Postman collection goes through the same command. A curl command you have been pasting from a wiki becomes a named request like this:

```bash
apic import --curl 'curl https://api.example.com/todos' --into todos.http --name list-todos
```

### 5. Add checks, then put it in the pipeline

Give each request an `# @assert` or two, and a `# @capture` wherever a later request needs a value such as a token or an id. Then the file is a smoke test:

```bash
apic validate
apic run api.http --env staging
```

Those two lines are the CI job. The first fails on a file that doesn't parse and the second fails when an assertion does. There is a [GitHub Action](https://apic.sh/getting-started/) that installs the binary for you.

From there, `apic ui` is for exploring, `apic test` is for features and `apic mcp` is for your agent, all on the files you just wrote.

## apic Cheat Sheet

The full list is in the [CLI reference](https://apic.sh/cli/). This is what gets you going:

| Command | What it does |
| --- | --- |
| `apic ui --demo` | The UI on a fake API, nothing to set up |
| `apic init` | Scaffold a project in the current directory |
| `apic list` | Every request in the project |
| `apic run <name>` | Send one request and keep what it captures |
| `apic run <file>.http --json` | Run a file as a flow, one JSON line per request |
| `apic run <name> --env staging` | Pick an environment |
| `apic describe <name>` | The variables a request needs and where each comes from |
| `apic curl <name>` | The equivalent curl command |
| `apic test` | Run the Gherkin features |
| `apic validate` | Parse every file and report problems |
| `apic mock openapi.yaml` | Serve an OpenAPI document as a mock |
| `apic mcp` | Serve the requests to an AI agent |

## Shortcomings and Next Steps

apic is at 0.3, so it is young and things will still move. It is not trying to be Postman. There are no workspaces, no cloud sync and no account, and that is on purpose. The honest [comparison page](https://apic.sh/comparison/) says where other tools are the better pick.

The code is at [github.com/hungovercoders/apic](https://github.com/hungovercoders/apic) and the docs are at [apic.sh](https://apic.sh). Crack open a can, run `apic ui --demo`, then `apic init` in a repo of your own, and tell me what you think.
