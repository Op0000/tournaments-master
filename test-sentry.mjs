import "dotenv/config";
import * as Sentry from "@sentry/node";

// Initialize Sentry
Sentry.init({
  dsn: "https://3Hrk6tensCHYpfxfjsStkukN@s1733551.eu-fsn-3.betterstackdata.com/1733551",
  environment: process.env.NODE_ENV || "production",
  tracesSampleRate: 1.0,
});

console.log("Testing Better Stack integration via Sentry SDK...");

// Send a test message
Sentry.captureMessage("✅ Hello Better Stack! This is a test message from Tournaments Master Bot", "info");

// Send a test error
try {
  throw new Error("Test error for Better Stack integration");
} catch (err) {
  Sentry.captureException(err);
}

console.log("Test events sent! Waiting for Sentry to flush...");

// Wait for Sentry to flush before exiting
await Sentry.close(5000);
console.log("Done! Check your Better Stack dashboard.");
