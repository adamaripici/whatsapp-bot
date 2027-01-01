function formatShifts(bucketsArray) {
  const lines = ["📢 *Weekly Volunteer Support Update* 🐰\n"];
  let fullyCovered = true;
  let includesHolidayCoverage = false;

  // Sort by actual date
  const sorted = bucketsArray.sort(
    (a, b) => new Date(a.date) - new Date(b.date)
  );

  for (const { date, volunteers } of sorted) {
    const [year, month, day] = date.split("-").map(Number);
    const dt = new Date(year, month - 1, day);
    const shortDay = dt.toLocaleDateString("en-US", { weekday: "short" });
    const mmdd = dt.toLocaleDateString("en-US", {
      month: "2-digit",
      day: "2-digit",
    });

    const total = volunteers;
    // The calendar supplies YYYY-MM-DD dates in Los Angeles time.
    const isHoliday = date >= "2026-12-20" && date <= "2027-01-08";
    const minimum = isHoliday ? 3 : 2;
    const needed = Math.max(0, minimum - total);
    includesHolidayCoverage ||= isHoliday;

    if (total === 0) {
      lines.push(
        `🔴 *${shortDay} ${mmdd}* — ❌ ${needed} volunteers needed (none scheduled)`
      );
      fullyCovered = false;
      continue;
    }

    if (needed === 0) {
      lines.push(
        `🟢 *${shortDay} ${mmdd}* — ✅ Minimum support covered (${total} volunteer${
          total !== 1 ? "s" : ""
        })`
      );
    } else {
      lines.push(
        `🟡 *${shortDay} ${mmdd}* — ⚠️ ${needed} more volunteer${needed === 1 ? "" : "s"} needed (${total} scheduled)`
      );
      fullyCovered = false;
    }
  }

  if (fullyCovered) {
    lines.push(
      "\n🎉 *Amazing!* Every day has minimum volunteer coverage!",
      "🐰 Feel free to still stop by for bunny & piggy playtime, enrichment, and socializing! 🥕"
    );
  }

  if (includesHolidayCoverage) {
    lines.push("\n🎄 *Holiday coverage: We need at least 3 volunteers per day through January 8.*");
  }

  lines.push(
    "\n📅 *Sign up here:* https://calendly.com/rabbitearsrescue",
    "\n🥕 *Extra volunteers are always welcome!* 🐇💕",
    "\n📣 *Need to cancel?*",
    "1️⃣ Message this chat so we can help find coverage.",
    "2️⃣ Cancel your shift on Calendly.",
    "\n🙏 Thank you for supporting the buns & piggies! 💕🐰🐹"
  );

  return lines.join("\n");
}

module.exports = formatShifts;