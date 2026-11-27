import { setTimeout as delay } from "node:timers/promises";

const { CRON_SECRET, NEXT_PUBLIC_APP_URL } = process.env;
if (!CRON_SECRET || !NEXT_PUBLIC_APP_URL) {
  console.error("Set CRON_SECRET and NEXT_PUBLIC_APP_URL before starting the publishing worker.");
  process.exit(1);
}

const endpoint = new URL("/api/cron/publish", NEXT_PUBLIC_APP_URL);
console.log(`Checking the publishing queue at ${endpoint.origin} every minute.`);
while (true) {
  try {
    const response = await fetch(endpoint, {
      headers: { Authorization: `Bearer ${CRON_SECRET}` },
      redirect: "error",
      signal: AbortSignal.timeout(125_000),
    });
    if (response.status === 401) {
      console.error("The server rejected CRON_SECRET. Confirm both processes use the same value.");
      process.exit(1);
    }
    if (!response.ok) console.error(`Publishing worker returned HTTP ${response.status}.`);
  } catch {
    console.error("Could not reach the publishing worker. Check that Next.js is running.");
  }
  await delay(60_000);
}
