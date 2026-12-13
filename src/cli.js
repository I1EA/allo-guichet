import readline from "node:readline";
import { handlePrompt, SIM_PHONE, createSession } from "./agent.js";
import { loadConfig, loadDotEnv } from "./config.js";
import { createLlm } from "./llm.js";
import { confirmBooking, lookupBooking, openDatabase, seed } from "./store.js";

const DEMO_LINES = [
  "Bonjour, j'ai besoin d'un certificat de résidence à Casablanca. Je m'appelle Sara.",
  "Oui, le matin.",
  "darija, wach khassni chi wara9a okhra?",
  "Wash t2akkad l-guichetier?",
];

async function main() {
  loadDotEnv();
  const config = loadConfig();
  const db = openDatabase(config.dbPath === "./data/guichet.sqlite" ? ":memory:" : config.dbPath);
  seed(db);
  const runtime = { store: db, llm: createLlm(config), config };
  const session = createSession({
    callSid: "cli",
    from: SIM_PHONE,
    direction: "simulator",
    speech: {
      frenchVoice: config.frenchVoice,
      arabicVoice: config.arabicVoice,
      arabicStt: config.arabicStt,
      arabicSttModel: config.arabicSttModel,
    },
    send: (message) => printMessage(message),
  });

  if (process.argv.includes("--demo")) {
    for (let index = 0; index < DEMO_LINES.length; index += 1) {
      if (index === 2) {
        const current = lookupBooking(db, { phone: SIM_PHONE });
        if (current.found) confirmBooking(db, current.booking.ref, "Confirmé pendant la répétition.");
      }
      console.log(`\nVous : ${DEMO_LINES[index]}`);
      await handlePrompt(runtime, session, { voicePrompt: DEMO_LINES[index], last: true });
    }
    db.close();
    return;
  }

  console.log("Allo Guichet, mode texte. Ligne vide pour quitter. Aucun numéro Twilio n'est utilisé.");
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  for await (const line of rl) {
    if (!line.trim()) break;
    console.log("");
    await handlePrompt(runtime, session, { voicePrompt: line, last: true });
    process.stdout.write("\nVous : ");
  }
  rl.close();
  db.close();
}

function printMessage(message) {
  if (message.type === "text") process.stdout.write(message.token);
  if (message.type === "config") {
    const tts = message.session?.ttsLanguage || message.language?.[1]?.code || "";
    if (tts) console.log(`\n[voix ${tts}]`);
  }
  if (message.type === "end") console.log("\n[fin d'appel]");
}

main().catch((error) => {
  console.error(error?.name || "Error");
  process.exitCode = 1;
});
