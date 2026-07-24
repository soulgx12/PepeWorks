// ticker-data.js
// Placeholder Live Feed headlines — deadpan/absurd, in-universe.
// Replace/extend this array with your real 200+ line bank whenever you're ready;
// app.js just reads from TICKER_LINES, so dropping a bigger array in here is a swap, not a rebuild.

const TICKER_LINES = [
  "CALL ARCHIVE LOST TRACK OF WHAT IT REMEMBERED",
  "FRAGON REFUSES TO APPEAR IN DOCUMENTATION",
  "CALL ARCHIVE SUCCESS",
  "OPERATOR PERFORMANCE REMAINS HUMAN",
  "BACKGROUND SYSTEMS REMAIN SUSPICIOUSLY STABLE",
  "CLEARANCE CHIP ACCOUNTED FOR AGAIN",
  "THE VAULT HUMS AT A NORMAL FREQUENCY",
  "PEPE NOTES GENERATED, NEVER READ, STILL PROUD",
  "THE LATER REPORTS NOTHING LATE",
  "CEO PEPE APPROVES OF TODAY, PROBABLY",
  "SYSTEM UPTIME EXCEEDS RECOMMENDED VIBES",
  "BUILDER CONFIGURATION HOLDING, BARELY WATCHED",
];

// Utility so app.js can just call this and get a shuffled, deduped copy.
function getTickerLines(){
  return [...TICKER_LINES];
}
