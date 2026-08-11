const fs = require("fs").promises;
const { google } = require("googleapis");
const getCount = require("./volunteerCount");

const CALENDAR_ID = process.env.CALENDAR_ID;
const NUM_DAYS = 8;
const TIME_ZONE = "America/Los_Angeles";

async function authorize() {
  const creds = JSON.parse(await fs.readFile("credentials.json"));
  const token = JSON.parse(await fs.readFile("token.json"));

  const { client_secret, client_id, redirect_uris } = creds.installed;

  const oAuth2 = new google.auth.OAuth2(
    client_id,
    client_secret,
    redirect_uris[0]
  );

  oAuth2.setCredentials(token);
  return oAuth2;
}

// Get YYYY-MM-DD specifically in Los Angeles time
function getLADate(date) {
  return date.toLocaleDateString("en-CA", {
    timeZone: TIME_ZONE,
  });
}

// Get the hour specifically in Los Angeles time
function getLAHour(date) {
  return Number(
    date.toLocaleString("en-US", {
      timeZone: TIME_ZONE,
      hour: "2-digit",
      hour12: false,
    })
  );
}

// Add days to YYYY-MM-DD without depending on the machine's timezone
function addDays(dateString, days) {
  const [year, month, day] = dateString.split("-").map(Number);

  const date = new Date(Date.UTC(year, month - 1, day + days));

  return date.toISOString().slice(0, 10);
}

// Get weekday from YYYY-MM-DD without depending on machine timezone
function getWeekday(dateString) {
  const [year, month, day] = dateString.split("-").map(Number);

  const date = new Date(Date.UTC(year, month - 1, day));

  return date.toLocaleDateString("en-US", {
    weekday: "long",
    timeZone: "UTC",
  });
}

async function getVolunteerShifts(calendarId = CALENDAR_ID) {
  if (!calendarId) {
    throw new Error("CALENDAR_ID is missing");
  }

  const auth = await authorize();
  const calendar = google.calendar({ version: "v3", auth });

  const now = new Date();

  console.log("🕐 UTC:", now.toISOString());
  console.log(
    "🌴 Los Angeles:",
    now.toLocaleString("en-US", {
      timeZone: TIME_ZONE,
    })
  );

  /*
   * Determine the first day of the report.
   *
   * Before 5 PM LA time → today
   * At/after 5 PM LA time → tomorrow
   */
  let baseDateString = getLADate(now);

  if (getLAHour(now) >= 17) {
    baseDateString = addDays(baseDateString, 1);
  }

  const lastDateString = addDays(baseDateString, NUM_DAYS - 1);

  console.log(
    `📅 Report range: ${baseDateString} through ${lastDateString}`
  );

  /*
   * Google Calendar accepts explicit offsets.
   *
   * August is PDT (-07:00).
   * Using the calendar's timeZone parameter also tells Google
   * which timezone we're working in.
   *
   * We request slightly wider bounds, then strictly filter using
   * our buckets below.
   */
  const firstDate = new Date(`${baseDateString}T00:00:00-07:00`);
  const dayAfterLast = addDays(lastDateString, 1);
  const endDate = new Date(`${dayAfterLast}T00:00:00-07:00`);

  const res = await calendar.events.list({
    calendarId,
    timeMin: firstDate.toISOString(),
    timeMax: endDate.toISOString(),
    timeZone: TIME_ZONE,
    singleEvents: true,
    orderBy: "startTime",
  });

  const events = res.data.items ?? [];

  console.log(`📆 ${events.length} events pulled from calendar`);

  events.forEach((ev, i) => {
    const when = ev.start.dateTime || ev.start.date;

    console.log(`#${i + 1}: ${ev.summary}`);
    console.log(`#${i + 1}: ${when}`);
  });

  /*
   * Create EXACTLY 8 buckets.
   *
   * These are the only dates allowed into the report.
   */
  const bucketsMap = new Map();

  for (let i = 0; i < NUM_DAYS; i++) {
    const date = addDays(baseDateString, i);

    bucketsMap.set(date, {
      date,
      day: getWeekday(date),
      volunteers: 0,
    });
  }

  events.forEach((ev) => {
    const summary = ev.summary || "";

    // Ignore cancelled events
    if (/^canceled:/i.test(summary) || ev.status === "cancelled") {
      return;
    }

    // Only count volunteer shifts
    if (!/\bvolunteer\s+shift\b/i.test(summary)) {
      return;
    }

    const eventStart = ev.start.dateTime || ev.start.date;
    const when = new Date(eventStart);

    // ALWAYS determine event date using Los Angeles time
    const dateString = getLADate(when);

    // Do not allow events outside our 8-day window
    if (!bucketsMap.has(dateString)) {
      console.log(
        `⚠️ Ignoring event outside report range: ${summary} (${dateString})`
      );
      return;
    }

    const count = getCount(ev);

    console.log(
      `➕ ${dateString}: ${summary} → ${count} volunteer(s)`
    );

    bucketsMap.get(dateString).volunteers += count;
  });

  // Erik is always an additional volunteer on Tuesdays
  for (const bucket of bucketsMap.values()) {
    if (bucket.day === "Tuesday") {
      bucket.volunteers += 1;
      console.log(`➕ ${bucket.date}: Erik → +1`);
    }
  }

  const result = [...bucketsMap.values()];

  console.log("📊 FINAL COUNTS:");
  result.forEach((bucket) => {
    console.log(
      `${bucket.date} ${bucket.day}: ${bucket.volunteers}`
    );
  });

  return result;
}

module.exports = getVolunteerShifts;