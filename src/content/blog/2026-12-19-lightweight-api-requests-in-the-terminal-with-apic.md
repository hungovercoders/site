---
title: Lightweight API Requests in the Terminal with apic
date: 2026-12-19
author: dataGriff
description: apic is a small Go CLI I built to run plain .http files from the terminal, CI or an AI agent, inspired by Harlequin
tags:
  - apic
  - API
  - CLI
image:
  path: /assets/2026-12-19-lightweight-api-requests-in-the-terminal-with-apic/link.png
---

I enjoyed using [Harlequin](https://harlequin.sh) so much that I wanted a tool like it for APIs, one that was CLI and agent first. So I built [apic](https://apic.sh), one static binary that runs API requests from plain `.http` files in the terminal, in CI or from an AI agent.

I'm writing this with a cold that makes me feel like I've been punched in the eye. Luckily the glorious CLI interface of apic means I don't need that good a vision to see it in epic action.

I probably should have been building the API for one of my own apps, like dog adopt or whiskey review, instead of a tool to query it. But I'd enjoyed making [Terminal of Terror](https://terminalofterror.com) and [Terminal of Tinsel](https://terminaloftinsel.com) so much that I wanted to make a real one. Its first proper outing was Claude calling a fake API on my own machine.

Harlequin, from [the DuckDB post](/blog/2026-09-13-delightful-local-data-engineering-with-duckdb-and-harlequin), pairs a terminal UI for people with [hsql](/blog/2026-09-13-delightful-local-data-engineering-with-duckdb-and-harlequin/#hsql) for scripts and agents, and apic does the same for APIs. I got excited when I first saw a terminal UI for API calls, but it's the CLI for agents that will make the real difference. CLI tools for agents are the future, I believe.

This post is a quick tour on the fake API that ships inside the binary, then the same steps on an API of your own. For the detail, go to the [apic docs](https://apic.sh) or [the course](https://apic.sh/learn/).

Read on fellow hungovercoder.

## Pre-Requisites

- A terminal
- [jq](https://github.com/jqlang/jq), for two of the commands
- An API of your own for the last section, with its OpenAPI document if it has one

## Where It Sits

![A flow from left to right. On the left is one box, your .http files, plain text requests kept in git. Four arrows leave it to a column of four boxes in the middle. The top box is your editor, VS Code or JetBrains, which sends a request with one click. The other three sit on a band labelled apic, one static binary. They are apic ui, a terminal UI for people, apic run and apic test, for scripts and CI with JSON output and exit codes, and apic mcp, which gives an AI agent the requests as tools. An arrow leaves each of the four middle boxes to a single box on the right, your API, which gets the same request whoever sends it](/assets/2026-12-19-lightweight-api-requests-in-the-terminal-with-apic/where-apic-sits.svg)

A `.http` file is a text file with the request written out as it goes over the wire. [VS Code REST Client](https://marketplace.visualstudio.com/items?itemName=humao.rest-client) and the [JetBrains HTTP Client](https://www.jetbrains.com/help/idea/http-client-in-product-code-editor.html) send one with a click. apic runs the same files from a terminal, a pipeline and an agent, so the requests are written once.

## Install

Pick whichever suits your machine:

```bash
brew install hungovercoders/tap/apic
go install github.com/hungovercoders/apic/cmd/apic@latest
curl -fsSL https://raw.githubusercontent.com/hungovercoders/apic/main/install.sh | sh
```

Windows, packages, the Docker image and the GitHub Action are on the [getting started](https://apic.sh/getting-started/) page.

## The Thirty Second Look

Before any setup, run this:

```bash
apic ui --demo
```

It serves a fake API inside the same process and opens the UI on it. Quitting shuts the server down and removes the temporary project.

![The apic terminal UI on the demo project: a list of 24 requests grouped by file on the left, each with a tick, its method, name, status code and timing, with file names in amber. On the right is the response tab showing the request sent to localhost and the JSON that came back, and the status line at the bottom reads 1 failed, 23 passed](/assets/2026-12-19-lightweight-api-requests-in-the-terminal-with-apic/apic_ui.svg)

Requests are on the left, grouped by file. The response, the checks, the session and the history are on the right. Press enter to send a request.

## A Project to Poke At

The remaining commands need the files on disk. In one terminal run:

```bash
apic demo
```

That writes a project to `./apic-demo` and serves the fake API on `http://localhost:8089`. Leave it running, and in a second terminal:

```bash
cd apic-demo
```

The project is a handful of text files:

```text
apic-demo/
├── .gitignore
├── apic.yaml
├── auth.http
├── explore.http
├── jobs.http
├── todos.http
├── features/todos.feature
├── http-client.env.json
└── http-client.private.env.json
```

`http-client.env.json` holds the environments and `http-client.private.env.json` holds the secrets. JetBrains uses the same two files. The `.gitignore` keeps the private one out of git.

## A Request Is a Text File

These are the first two of the five requests in `auth.http`:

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

Everything apic adds lives in `# @directive` comments above the request line. The request itself is unchanged, so the file still works in VS Code and JetBrains. `@assert` is a check, `@capture` keeps a value for later requests, and `@ref` names the request to run first if that value is missing.

## Run One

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

apic keeps the captured token in `.apic/session.json`, so the next request finds it:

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

No token was copied and pasted between the two.

## A File Is a Flow

Give `run` a file instead of a name and it sends every request in order. With `--json` you get one JSON object per request:

```bash
apic run auth.http --json | jq -c '{name: .request.name, ok, status: .response.status}'
```

```text
{"name":"login","ok":true,"status":200}
{"name":"whoami","ok":true,"status":200}
{"name":"basic-auth","ok":true,"status":200}
{"name":"oauth2-token","ok":true,"status":200}
{"name":"api-key","ok":true,"status":200}
```

A pipeline reads the exit code. It is `0` for ok, `1` when an assertion or capture failed, `2` for a usage or parse problem and `3` for a network error. `apic validate` parses every file without sending anything, so it makes a cheap first step in CI.

When someone asks for the curl, apic writes it:

```bash
apic curl whoami
```

```text
curl -sS \
  -H 'Authorization: Bearer mock-token' \
  'http://localhost:8089/me'
```

## Tests in Plain English

apic can also run the requests as tests written in [Gherkin](https://cucumber.io/docs/gherkin/), the Given, When, Then format. A test is a `.feature` file, and each line in it is either a request to send or a check on the response.

A request becomes a line you can use by giving it a phrase with `# @step`. This is the first request in `todos.http`:

```http
### List todos
# @name list-todos
# @step I list the todos
# @assert status == 200
# @assert body.$.# >= 1
GET {{baseUrl}}/todos
Authorization: Bearer {{token}}
```

The phrase is `I list the todos`. The `login` request from earlier has one too, `I am logged in`. This is the top of `features/todos.feature`, which uses both:

```gherkin
Feature: Todos
  The requests live in todos.http and auth.http; the phrases used here are
  declared on them with "# @step". Run me with: apic test

  Background:
    Given I am logged in

  Scenario: The list always has something in it
    When I list the todos
    Then the response status is 200
    And the response body "$.#" is not "0"
```

Reading the scenario line by line:

- `Given I am logged in` sends the `login` request
- `When I list the todos` sends the `list-todos` request
- `Then the response status is 200` is a check that comes with apic
- `And the response body "$.#" is not "0"` is another, on the number of todos that came back

Run every feature in the project with:

```bash
apic test
```

The run ends with:

```text
8 scenarios (8 passed)
47 steps (47 passed)
```

You wrote no test code for that. The lines that send something are your own requests, and `apic test --steps` lists the checks apic provides. The feature files in [the testing trophy post](/blog/2026-11-22-testing-trophy-for-ai-agents-from-bdd-and-contract-specs) are the same idea.

## An Agent Can Drive It Too

`apic ui` is the only interactive command. The others take `--json`, so any agent that can run a shell command can list the requests and send one:

```bash
apic list --json | jq -r '.requests[].id'
```

For Claude Code there is also an MCP server:

```bash
claude mcp add api -- apic mcp
```

The agent then gets the project's requests as tools, such as `list_requests`, `describe_request` and `run_request`. `apic skill install` writes a briefing into the project for the agent to read first. Request headers that carry credentials come back as `***` in the JSON, as the `Authorization` header did in the flow above.

When you are done with the demo, press Ctrl+C in the first terminal to stop the fake API and delete the `apic-demo` folder.

## Now Do It on Your Own API

In the repo of an API you own, make a folder for the requests and scaffold a project:

```bash
mkdir api && cd api
apic init
```

That writes a small project to edit:

```text
api/
├── .agents/skills/apic/
├── .claude/skills/apic/
├── .gitignore
├── .mcp.json
├── apic.yaml
├── api.http
├── features/smoke.feature
├── http-client.env.json
└── http-client.private.env.json
```

The two skills folders and `.mcp.json` are for an agent working in the repo.

### 1. Say Where the API Lives

Open `http-client.env.json` and swap the example URL for yours:

```json
{
  "$shared": {},
  "dev": {
    "baseUrl": "http://localhost:3000"
  }
}
```

`dev` is the default because `apic.yaml` says so. Add a `staging` block beside it when you have one, and pick it with `--env staging`.

### 2. Put the Secrets in the Private File

Keys and passwords go in `http-client.private.env.json`, which the generated `.gitignore` already keeps out of git:

```json
{
  "dev": {
    "apiKey": "change-me"
  }
}
```

Run `apic env` to see which variables resolve and which file each came from. It prints the key as `***`.

### 3. Send the First Request

`api.http` comes with two requests. This is the first:

```http
### Is the API up?
# A request apic can run right away: apic run ping
# @name ping
# @step the API is up
# @assert status == 200
GET {{baseUrl}}/health
Accept: application/json
```

Change `/health` to a path your API has, then run it:

```bash
apic run ping
```

A green tick means the URL, the environment and the network are all good. The second request, `get-thing`, is a placeholder that needs an `id`. Point it at a real endpoint or delete it.

### 4. Bring In the Requests You Already Have

If the API has an OpenAPI document, apic writes a request for every operation. Here is a small one for a beers API:

<details>
<summary>openapi.yaml</summary>

```yaml
openapi: 3.0.3
info:
  title: Beers API
  version: 1.0.0
servers:
  - url: http://localhost:3000
paths:
  /beers:
    get:
      tags: [beers]
      operationId: listBeers
      summary: List the beers
      responses:
        "200":
          description: The beers
          content:
            application/json:
              schema:
                type: array
                items:
                  $ref: "#/components/schemas/Beer"
    post:
      tags: [beers]
      operationId: addBeer
      summary: Add a beer
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: "#/components/schemas/Beer"
      responses:
        "201":
          description: The beer was added
  /beers/{id}:
    get:
      tags: [beers]
      operationId: getBeer
      summary: Get one beer
      parameters:
        - name: id
          in: path
          required: true
          schema:
            type: integer
      responses:
        "200":
          description: The beer
          content:
            application/json:
              schema:
                $ref: "#/components/schemas/Beer"
        "404":
          description: No beer with that id
components:
  schemas:
    Beer:
      type: object
      required: [name, abv]
      properties:
        id:
          type: integer
          example: 1
        name:
          type: string
          example: Hazy Morning
        abv:
          type: number
          example: 5.4
```

</details>

Import it:

```bash
apic import openapi.yaml
```

apic writes one `.http` file per tag, so this one lands in `beers.http`:

```http
# Tag "beers" — generated by `apic import` from "openapi.yaml". Edit freely.

### List the beers
# @name list-beers
# @assert status == 200
GET {{baseUrl}}/beers
Accept: application/json

### Add a beer
# @name add-beer
# @assert status == 201
POST {{baseUrl}}/beers
Content-Type: application/json

{
  "id": 1,
  "name": "Hazy Morning",
  "abv": 5.4
}

### Get one beer
# @name get-beer
# @assert status == 200
GET {{baseUrl}}/beers/{{id}}
Accept: application/json
```

Give every operation a tag. Untagged ones go to `api.http`, and apic leaves the one `apic init` wrote alone unless you pass `--force`. The same goes for `http-client.env.json`, so set `baseUrl` there yourself if the document's server is different.

The same document will stand in for the API before it exists. `apic mock openapi.yaml` serves it on `http://localhost:8090`, with the examples from the schemas as the responses:

```bash
apic run list-beers --var baseUrl=http://localhost:8090
```

```text
GET http://localhost:8090/beers
200 OK · 0 ms · 68 B

[
  {
    "id": 1,
    "name": "Hazy Morning",
    "abv": 5.4
  }
]

✓ status == 200
```

A Postman collection goes through the same `import` command. A curl command from a wiki becomes a named request like this:

```bash
apic import --curl 'curl http://localhost:3000/beers?style=stout' --into beers.http --name list-stouts
```

When the URL starts with your `baseUrl`, the new request uses the variable instead.

### 5. Put It in the Pipeline

Give each request an `# @assert` or two, and a `# @capture` wherever a later request needs a value such as a token or an id. Then the file is a smoke test:

```bash
apic validate
apic run api.http
```

Those two lines are the CI job. The first fails on a file that doesn't parse and the second fails when an assertion does. The [getting started](https://apic.sh/getting-started/) page has the GitHub Action that installs the binary.

## Cheat Sheet

The full list is in the [CLI reference](https://apic.sh/cli/).

| Command | What it does |
| --- | --- |
| `apic ui --demo` | The UI on a fake API |
| `apic init` | Scaffold a project |
| `apic list` | Every request in the project |
| `apic run <name>` | Send one request |
| `apic run <file>.http` | Run a file as a flow |
| `apic describe <name>` | The variables a request needs |
| `apic curl <name>` | The same request as curl |
| `apic test` | Run the Gherkin features |
| `apic validate` | Parse every file |
| `apic mock openapi.yaml` | Mock an OpenAPI document |
| `apic mcp` | Serve the requests to an agent |

## Sources and Further Reading

- [apic docs](https://apic.sh), with [the `.http` format](https://apic.sh/format/) and [using apic from an AI agent](https://apic.sh/agents/)
- [How apic compares](https://apic.sh/comparison/) with httpyac, Hurl, Bruno and Postman, and where each is the better pick
- [Harlequin](https://harlequin.sh) and [hsql](https://harlequin.sh/docs/hsql)
- [VS Code REST Client](https://marketplace.visualstudio.com/items?itemName=humao.rest-client) and the [JetBrains HTTP Client](https://www.jetbrains.com/help/idea/http-client-in-product-code-editor.html), where the format comes from

## Wrap Up

apic is at version 0.4 and still moving, and I like it as it is. I'm going to start using it myself, and when I asked Claude whether I should use it in my AWS template API, it said apic would bring significant advantages, not least being a single binary. To see the most up to date version of the code go to [github.com/hungovercoders/apic](https://github.com/hungovercoders/apic). Crack open a can, run `apic ui --demo`, then `apic init` in a repo of your own. Well done on your first requests fellow hungovercoder!
