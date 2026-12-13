# Devpost draft

Paste the sections below into the submission form on [twilio.devpost.com](https://twilio.devpost.com/). The form must be in English. Replace every bracket before you submit. Deadline: **25 January 2027, 17:00 Pacific**.

Do this first, on the hackathon site: join the hackathon, agree to the official rules and the Twilio privacy policy, and request the free promo code from the resources page. The code form is [https://forms.gle/ovVrkQKSnznaJCSC8](https://forms.gle/ovVrkQKSnznaJCSC8). One code per person, by 22 January 2027, 12:00 Pacific.

## Project name

Allo Guichet

## Tagline

Call a neighborhood desk in French or Darija. Leave with the papers to bring and a time a clerk confirms.

## Track

Track 1: The Voice AI Agent

## Built with

Twilio Voice, Twilio Conversation Relay, Node.js, SQLite, Google Gemini (optional; a rehearsal mode runs with no key)

## Repository

[https://github.com/YOUR-USER/allo-guichet](https://github.com/YOUR-USER/allo-guichet)

The repository is public. `LICENSE` is MIT and is visible at the top of the repository page.

## Demo video

[https://www.youtube.com/watch?v=YOUR-VIDEO](https://www.youtube.com/watch?v=YOUR-VIDEO)

Public YouTube video, under three minutes.

## Phone number and how to test

Twilio number: [+1 XXX XXX XXXX]

Return-call page, if the server is up: [https://YOUR-HOST/try](https://YOUR-HOST/try)

Testing notes:

Allo Guichet answers this Twilio number. Say the paperwork in French, or say "darija" and continue in Moroccan Arabic. Press 1 for French and 2 for Arabic. You can interrupt Salma by speaking.

Try one of these:

- "I need a proof of address in Casablanca. My name is Sara." Then accept the morning time she offers.
- Ask, in Darija or Arabic, whether another paper is required.
- Ask whether the clerk has confirmed. Until someone confirms on the clerk desk, she will say the time is still waiting.
- Ask to speak to a person. A summary appears for the clerk. She does not pretend to be the municipality.

This is a demonstration. It is not a government service, and it cannot look up a real record. Please do not read a full national ID number or a password on the call. Salma is instructed to stop you and to tell you to bring the card instead.

A live call depends on the remaining hackathon promo balance. The credit expires on 25 January 2027 at 17:00 Pacific. No payment method is attached to the account. If the number does not connect during judging, the video shows the same path end to end: the live call, the language change, the booking, and the clerk confirming it.

Local rehearsal, with no Twilio number: clone the repository, run `npm install`, then `npm start`, and open `http://localhost:8787/simulate`. `npm run demo` prints the same conversation in the terminal. `npm test` checks the desk, the language switch, barge-in, and the Conversation Relay TwiML.

There is no login. The clerk desk on localhost is open so the recording can show a person confirming the time. It is not exposed on the public tunnel unless a pin is set.

## Description

Allo Guichet is a phone line for a problem people in Morocco hit every month. A proof of address, a short birth certificate, a national ID renewal, a university enrollment letter, or a first social-security registration. The useful version of that conversation is short: which papers, which desk, what time, and a person who actually agrees the time. The line does that in the language the caller used.

Salma answers in French. If the caller says "darija", speaks Arabic, or presses 2, Twilio Conversation Relay switches recognition toward Moroccan Arabic (`ar-MA`) and switches the voice to Modern Standard Arabic (`ar-XA`). Twilio does not offer a Darija voice, so Salma says that once, in clear standard Arabic, and keeps the reply in that register. She is prompted to understand Darija and Arabizi even when the transcript is imperfect. Press 1 and she returns to French. Deepgram's multilingual recognizer is on from the start, so the caller does not have to survive a keypad tree to change language. Turn detection and barge-in are on. If the caller talks over her, the history keeps only the part that was heard.

The work is not the small talk. Salma uses tools against a desk of synthetic neighborhood offices in Casablanca, Rabat, Fès, Marrakech, Tangier, and Agadir. She reads the document list from that desk, offers a real open slot, and books it only after the caller accepts the time. The booking is pending until a clerk confirms, moves, or cancels it on a small desk page. The next time the caller asks "is it confirmed?", Salma looks the file up again and reports what the person did. If the caller wants a human, or the model fails, she leaves a French summary on that desk instead of inventing a fee or a legal deadline. On a return call she speaks the status even if the person picks up and stays quiet.

She will not take a national ID number or a password over the phone. The offices are fictional and the guidance is a preparation list, not an official instruction. The line says so.

I built it alone, as a student in Morocco, during the hackathon. The repository contains the Node server, the Conversation Relay TwiML, a rehearsal mode that needs no API key and no phone number, and tests for the booking rules, the language switch, and barge-in.

## Optional architecture

A caller reaches a Twilio number, or the server places a return call to a verified number. Twilio Voice connects Conversation Relay. Conversation Relay sends a WebSocket to this Node server: setup, final transcripts, interruptions, and keypresses. The server streams text tokens back. Twilio speaks them and handles turn-taking.

The server calls Google Gemini when an API key is present, or a deterministic rehearsal brain when it is not. Both paths use the same tools: list the procedure, find the city, check open slots, book, look up the file, or leave a note for the clerk. SQLite holds the synthetic desk. The clerk page reads and updates the same rows. Nothing on the call is a live government database.

Speech path: French Google voice on `fr-FR`, multilingual Deepgram recognition, and, after a switch, Google recognition on `ar-MA` with a Google Modern Standard Arabic voice on `ar-XA`. The socket validates the Twilio signature when an auth token is configured. Secrets stay in environment variables.

## Checklist before you press submit

- [ ] Joined the hackathon and accepted the rules
- [ ] Promo code applied, and no credit card added
- [ ] Public repository URL, with the MIT license visible in the About section
- [ ] Public YouTube URL, under three minutes, live call in the opening seconds
- [ ] Twilio number filled in above
- [ ] Your name on the Devpost account (do not leave the brackets)
- [ ] Video and description are in English, or you added an English translation
