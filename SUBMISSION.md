# Allo Guichet — Submission Notes

Allo Guichet is a Track 1 entry for the Twilio Voice AI Hackathon (The Voice AI Agent).

## What it is

A phone desk for everyday paperwork in Morocco. A caller speaks French or Moroccan Arabic (Darija). Salma, the voice agent, says which papers to bring, offers a time at a demonstration neighborhood desk, and holds that time until a person at the desk confirms it.

The offices, hours, and files are synthetic. This is not a commune, not the DGSN, not a university, and not the CNSS.

## Regional limitation (Morocco)

Twilio free trials are currently unavailable in Morocco. As a result, a live phone number could not be provisioned on this account, and a live Twilio call could not be completed during development.

**The Conversation Relay integration is complete and written against Twilio's official TwiML and WebSocket specification.** The code returns a valid `<ConversationRelay>` document, connects to the `/relay` WebSocket, handles text turns, barge-in, language switching, and tool calls. If a Twilio account with Conversation Relay were available (in a supported region, or with a promo code/upgraded account where trials are permitted), the live phone path would work as documented in the README.

## How to test (no Twilio account required)

### Option A — Hosted simulator

A public simulator link is provided in the Devpost submission form during the judging period (4–16 February 2027). Open `/simulate` to interact with Salma and the clerk desk on one screen.

### Option B — Run locally

```bash
npm install
npm run demo    # terminal conversation, no Twilio, no API key
npm start       # then open http://localhost:8787/simulate
```

### Option C — Inspect the Twilio integration

- `src/twiml.js` — `<ConversationRelay>` TwiML generation
- `src/agent.js` — turns, barge-in, language changes, return-call silence handling
- `src/server.js` — `/relay` WebSocket handler, `/voice/inbound`, `/voice/outbound`, `/voice/action`
- `src/tools.js` and `src/store.js` — SQLite tool calls for procedures, slots, bookings, clerk notes

The test suite (`npm test`) covers the desk, language switching, barge-in, model failure fallback, Conversation Relay TwiML, Twilio signature checks, and the simulator HTTP API. It does not call Twilio or Gemini.

## Try these interactions

- "I need a proof of address in Casablanca. My name is Sara." Then accept the morning time she offers.
- Ask, in Darija or Arabic, whether another paper is required.
- Ask whether the clerk has confirmed. Until someone confirms on the clerk desk, she will say the time is still waiting.
- Ask to speak to a person. A summary appears for the clerk.

This is a demonstration. It cannot look up a real record. Do not read a full national ID number or a password on the call. Salma is instructed to stop you and to tell you to bring the card instead.

## Track

Track 1: The Voice AI Agent

## Built with

Twilio Voice, Twilio Conversation Relay, Node.js, SQLite, Google Gemini (optional; rehearsal mode runs with no key)

## Repository

[https://github.com/I1EA/allo-guichet](https://github.com/I1EA/allo-guichet)

MIT License. `LICENSE` is at the repository root.
