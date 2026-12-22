# Allo Guichet

Allo Guichet is a phone desk for everyday paperwork in Morocco. A caller speaks French or Moroccan Arabic (Darija). Salma, the voice agent, says which papers to bring, offers a time at a demonstration neighborhood desk, and holds that time until a person at the desk confirms it.

This is a Track 1 entry for the Twilio Voice AI Hackathon: a real-time voice agent on Conversation Relay. It is not a commune, not the DGSN, not a university, and not the CNSS. The offices, hours, and files are synthetic.

The license is MIT. `LICENSE` is kept at the repository root so the host shows it at the top of the repo page. Devpost requires that.

## ⚠️ Regional note (Morocco)

**Twilio free trials are currently unavailable in Morocco.** This means a live phone number could not be provisioned on this account, and a live Twilio call could not be completed during development.

**However, the Conversation Relay integration is complete and written against Twilio's official TwiML and WebSocket specification.** The code in `src/twiml.js`, `src/agent.js`, and `src/server.js` is theoretically ready to run on Twilio: it returns a valid `<ConversationRelay>` document, connects to the `/relay` WebSocket, handles text turns, barge-in, language switching, and tool calls. If a Twilio account with Conversation Relay enabled were available (in a supported region, or with a promo code/upgraded account where trials are permitted), the live phone path would work as documented below.

In the meantime, the entire project runs without any Twilio account:

- `npm run demo` prints a full French-then-Darija conversation in the terminal.
- `npm start` serves the same brain in the browser at `/simulate` and `/staff`.
- No credit card, no Twilio account, and no API key are required for rehearsal mode.

## Testing access for judges

**Live phone number is unavailable due to Twilio trial restrictions in Morocco.**

Judges can test the agent in any of the following ways:

**Option A — Hosted simulator** (active during judging, 4–16 February 2027):
- [Insert your cloudflared tunnel URL here, e.g. `https://xxxx.trycloudflare.com/simulate`]
- Open `/simulate` to interact with Salma and the clerk desk on one screen.
- Open `/staff` to see the clerk desk alone.

**Option B — Run locally** (no accounts needed):
```bash
npm install
npm run demo    # terminal conversation, no Twilio, no API key
npm start       # then open http://localhost:8787/simulate
```

**Option C — Inspect the Conversation Relay integration**:
- `src/twiml.js` — `<ConversationRelay>` TwiML generation
- `src/agent.js` — turns, barge-in, language changes, return-call silence handling
- `src/server.js` — `/relay` WebSocket handler, `/voice/inbound`, `/voice/outbound`, `/voice/action`
- `src/tools.js` and `src/store.js` — SQLite tool calls for procedures, slots, bookings, clerk notes

The test suite (`npm test`) covers the desk, language switching, barge-in, model failure fallback, Conversation Relay TwiML, Twilio signature checks, and the simulator HTTP API. It does not call Twilio or Gemini.

## What you do yourself (if Twilio trials are available in your region)

The code runs without your accounts. A live phone call needs accounts that only you can create. Do not enter a credit card at any step.

  1. Be at or above the age of majority where you live, and register on twilio.devpost.com. Read the rules and the Twilio privacy policy before you submit.
  2. Create a free Twilio trial at twilio.com/try-twilio (only if trials are available in your region). Verify your own mobile number when Twilio asks. A trial lasts 30 days and includes 75 voice minutes. Conversation Relay is **not** included on a trial.
  3. Request the hackathon promo code, one per person, from the credit request form. The deadline is **22 January 2027, 12:00 Pacific**. Twilio does not send codes from 23 December through 4 January, so send the form before 20 December 2026 if you can. Allow three business days. The code is worth 25 US dollars and expires **25 January 2027, 17:00 Pacific**.
  4. In the Twilio console, open Billing, choose **Add more funds** (or **Make payment**), open **Redeem promo code**, and apply the code. If that screen asks for a credit card, stop. Do not add one. You can still rehearse with `npm run demo` and the local simulator.
  5. Create a free key at Google AI Studio if you want open conversation. No card. The rehearsal mode needs no key.
  6. Record the video yourself. Upload it as a public YouTube video, under three minutes, with no copyrighted music.
  7. Put the project on a **public** GitHub, GitLab, or Bitbucket repository. Devpost does not accept a private link.
  8. Paste `SUBMISSION.md` into the Devpost form, then fill the phone number field as N/A (see Testing access above), the repository URL, and the YouTube URL before **25 January 2027, 17:00 Pacific**.

## Run it on your machine

You need Node.js 22 or newer.

```bash
npm install
cp .env.example .env
npm test
npm run demo
npm start
```

Then open `http://localhost:8787/simulate`.

`npm run demo` prints a full French-then-Darija conversation in the terminal. It does not use Twilio, a phone number, or an API key. `npm start` serves the same brain in the browser:

- `http://localhost:8787/simulate` is the caller and the clerk on one screen.
- `http://localhost:8787/staff` is the clerk desk alone.
- `http://localhost:8787/try` asks Twilio to call a verified number. It stays quiet until the Twilio variables below are set.

The chips on the simulator follow the demo conversation. After Salma gives a reference, press **Confirmer** on the right, then ask where the file stands. She should say the clerk confirmed it.

To talk freely instead of following the script, set `GEMINI_API_KEY` and `LLM_PROVIDER=gemini` in `.env`, then restart.

## Architecture

```mermaid
flowchart LR
  caller[Caller]
  twilio[Twilio Voice]
  relay[Conversation Relay]
  app[Allo Guichet]
  model[Gemini or rehearsal mode]
  desk[(SQLite desk)]
  clerk[Clerk page]

  caller --> twilio --> relay
  relay -->|WebSocket text| app
  app --> model
  app --> desk
  clerk --> desk
  app -->|optional return call| twilio
```

Twilio answers the call. Conversation Relay does speech recognition, speech synthesis, turn-taking, and barge-in. This server never sees the audio. It receives text, calls tools, and streams text back.

The tools read and write a local SQLite file of procedures, offices, open times, bookings, and notes for the clerk. A booking starts as `pending_clerk`. The clerk page confirms it, moves it, or cancels it. The next thing Salma says about that file comes from a fresh lookup, not from memory.

An inbound call hits `POST /voice/inbound`. That returns TwiML with `<ConversationRelay>`. The socket is `/relay`. When the caller hangs up, Twilio posts to `POST /voice/action`, which hangs up cleanly. A return call uses `POST /voice/outbound` with the file reference in the TwiML, so Salma knows why she is calling. If the person answers and stays quiet, she looks up the file and speaks the status.

Language:

- The call starts in French. Speech recognition uses Deepgram's multilingual model (`transcriptionLanguage="multi"`), so a caller can change language without a menu.
- French speech uses Google `fr-FR` and the voice in `FRENCH_TTS_VOICE` (default `fr-FR-Chirp3-HD-Aoede`).
- If the caller says "darija", speaks Arabic, or presses 2, the server sends a Conversation Relay `config` message. Recognition switches to Google `ar-MA` (Morocco). Speech switches to Google `ar-XA`, which is Modern Standard Arabic. The default voice is `ar-XA-Chirp3-HD-Aoede`.
- There is no Darija voice in Twilio's Google, Amazon, or default ElevenLabs catalogs. The first time Salma switches, she says so in one Modern Standard Arabic sentence, then keeps answering in that register. She is prompted to understand Darija and Arabizi anyway.
- If Conversation Relay rejects `ar-MA`, the server keeps multilingual recognition and still speaks `ar-XA`. Press 1 to return to French.
- Turn detection is on, interruption is on, and DTMF is on. A caller can talk over Salma. The heard fragment replaces the rest of her sentence in the history, so the next reply continues from what was actually heard.

If the model fails, Salma says she is leaving the request with the clerk, and the note appears on the desk. She does not invent a fee, a deadline, or a time. She will not store a national ID number if someone starts dictating one.

## Environment variables

Copy `.env.example` to `.env`. Never commit `.env`.

| Variable | Purpose |
|---|---|
| `LLM_PROVIDER` | `mock` for the scripted rehearsal. `gemini` when `GEMINI_API_KEY` is set. |
| `GEMINI_API_KEY` | Free Google AI Studio key. Leave empty to rehearse. |
| `GEMINI_MODEL` | Default `gemini-2.5-flash`. |
| `PORT` | Default `8787`. |
| `HOST` | Default `127.0.0.1`. Set `0.0.0.0` only on a machine you intend to expose. |
| `DATABASE_PATH` | Default `./data/guichet.sqlite`. Delete the file to reseed the desk. |
| `PUBLIC_BASE_URL` | Public `https` origin, no trailing slash. Required for a real call and for signature checks behind a tunnel. |
| `TWILIO_ACCOUNT_SID` | From the Twilio console dashboard. |
| `TWILIO_AUTH_TOKEN` | From the same dashboard. Signature checks turn on when this is set. |
| `TWILIO_PHONE_NUMBER` | Your Twilio number, in E.164, such as `+1...`. |
| `TWILIO_VALIDATE` | Default true when the auth token is set. |
| `OUTBOUND_ALLOWLIST` | Comma-separated numbers Twilio may call. Put your verified mobile here. |
| `DEMO_CALL_TOKEN` | Required to press "Call me" through a public URL. Localhost does not need it. |
| `STAFF_PIN` | Required to open the clerk desk through a public URL. Localhost does not need it. |
| `PUBLIC_SIMULATOR` | `true` only if judges should use `/simulate` on a public URL. |
| `FRENCH_TTS_VOICE` | Fallback if a call never connects: `fr-FR-Neural2-F`. |
| `ARABIC_TTS_VOICE` | Fallback: `ar-XA-Wavenet-A`. |
| `ARABIC_STT_LANGUAGE` | Default `ar-MA`. If calls fail at connect, try `ar-EG` or `ar-SA` and keep the spoken language on `ar-XA`. |
| `ARABIC_STT_MODEL` | Default `telephony`. |
| `TURN_DETECTION` | Set `false` only if the call fails before the socket opens. |

`GET /api/health` reports the mode and the speech profile. It does not report secrets.

## Twilio console (if trials are available in your region)

Do this after the promo code is on the account. Conversation Relay will not connect on an un-upgraded trial.

1. Console home: copy **Account SID** and **Auth Token** into `.env`.
2. Phone Numbers, Buy a number, or use the trial number. It must have Voice. Copy it into `TWILIO_PHONE_NUMBER`.
3. Start a tunnel from the same machine. cloudflared does not need an account:

```bash
cloudflared tunnel --url http://127.0.0.1:8787
```

Put the `https://....trycloudflare.com` URL in `PUBLIC_BASE_URL` with no trailing slash. Restart `npm start` after you change `.env`. The tunnel URL changes when cloudflared restarts, so update both the env variable and the console webhook.

4. On the phone number, under Voice configuration, **A call comes in**: Webhook, `POST`, `https://YOUR-TUNNEL/voice/inbound`. Save.
5. The server listens on `127.0.0.1` by default. The tunnel on the same machine can reach it. Do not open the clerk desk through the public URL unless `STAFF_PIN` is set. Use `http://localhost:8787/staff` while you record.
6. Call the Twilio number, or open `/try` and enter the verified number that is also in `OUTBOUND_ALLOWLIST`. A trial can only call verified numbers. A return call spends Twilio minutes, not an international call from your handset.
7. If Twilio returns error 64101 before the socket opens, the voice or language code was rejected. Switch to the fallback voices in the table, set `TURN_DETECTION=false`, or set `ARABIC_STT_LANGUAGE` to `ar-EG`. The French call should still connect, because Arabic recognition is added only when the caller switches.
8. If the webhook returns 403, `PUBLIC_BASE_URL` does not match the URL Twilio requested. It must be `https`, with no trailing slash, and the path Twilio posts to.
9. Watch Billing, Overview. The promo code is the whole budget. Set a usage trigger if the console offers one. Five return calls per number per hour are refused by this server so a public page cannot drain the credit.

## After the credit expires / regional restriction

Because Twilio trials are unavailable in Morocco, this submission does not include a dialable phone number. Judges should use the hosted simulator link or run locally as described in **Testing access for judges** above.

If a Twilio account with Conversation Relay were available in a supported region, the live path would work as follows: judging runs from 4 February 2027 through 16 February 2027. The promo credit expires when submissions close, on 25 January 2027 at 17:00 Pacific. Do not add a card to keep the number alive in February. Judges are allowed to score from the written description and the video alone. Record the live call while the credit is still on the account.

## Tests

```bash
npm test
```

The tests cover the desk (no double booking, no ID number stored, weekend hours), language switching, barge-in, a model failure that still leaves a clerk note, Conversation Relay TwiML, Twilio signature checks, and the simulator from the HTTP API. They do not call Twilio or Gemini.

## Layout

- `src/server.js` HTTP, the simulator, the clerk API, and the Conversation Relay socket
- `src/twiml.js` the `<ConversationRelay>` document
- `src/agent.js` turns, barge-in, language changes, silence on a return call
- `src/llm.js` Gemini streaming, used only when a key is set
- `src/mock-llm.js` the rehearsal brain used without a key
- `src/tools.js` and `src/store.js` procedures, slots, bookings, clerk notes
- `src/catalog.js` the five synthetic procedures and six fictional desks
- `src/config.js` environment variable parsing and defaults
- `src/languages.js` French/Arabic speech and recognition profile switching
- `src/prompts.js` system prompts for French and Arabic turns
- `src/scrub.js` strips national ID numbers and sensitive dictation from transcripts
- `src/signature.js` Twilio webhook signature validation
- `src/time.js` timezone and opening-hours helpers
- `src/calls.js` outbound call allowlist and rate limiting
- `src/cli.js` terminal demo and simulator entry point
- `public/` the local caller, the clerk desk, and the return-call page
- `SUBMISSION.md` submission notes
