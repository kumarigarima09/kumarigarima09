function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function isoDateDaysAgo(daysAgo) {
  const d = new Date(Date.UTC(2026, 11, 15));
  d.setUTCDate(d.getUTCDate() - daysAgo);
  return d.toISOString().slice(0, 10);
}

export function buildSampleData(username) {
  const rand = seededRandom(42);
  const weeks = [];
  const totalDays = 52 * 7;

  // Deterministic sample year with a clear 14-day longest streak and 5-day current streak
  const longestStart = 210;
  const longestEnd = 223;
  const currentStart = totalDays - 5;

  let totalContributions = 0;
  let longestInfo = { count: 14, start: isoDateDaysAgo(totalDays - 1 - longestStart), end: isoDateDaysAgo(totalDays - 1 - longestEnd) };
  let currentInfo = { count: 5, start: isoDateDaysAgo(totalDays - 1 - currentStart), end: isoDateDaysAgo(0) };

  for (let w = 0; w < 52; w += 1) {
    const week = [];
    for (let d = 0; d < 7; d += 1) {
      const idx = w * 7 + d;
      const date = isoDateDaysAgo(totalDays - 1 - idx);
      let count = 0;
      if (idx >= longestStart && idx <= longestEnd) {
        count = 4 + Math.floor(rand() * 5);
      } else if (idx >= currentStart) {
        count = 2 + Math.floor(rand() * 4);
      } else if (rand() > 0.58) {
        count = 1 + Math.floor(rand() * 5);
      }
      totalContributions += count;
      const level =
        count === 0
          ? "NONE"
          : count <= 2
            ? "FIRST_QUARTILE"
            : count <= 4
              ? "SECOND_QUARTILE"
              : count <= 6
                ? "THIRD_QUARTILE"
                : "FOURTH_QUARTILE";
      week.push({ date, count, level });
    }
    weeks.push(week);
  }

  return {
    sample: true,
    username,
    followers: 12,
    stats: {
      commits: 184,
      prs: 22,
      issues: 14,
      stars: 19,
      repos: 7,
    },
    languages: [
      { name: "Python", color: "#3572A5", size: 62000, percent: 62 },
      { name: "TypeScript", color: "#3178C6", size: 18000, percent: 18 },
      { name: "HTML", color: "#E34C26", size: 11000, percent: 11 },
      { name: "CSS", color: "#563D7C", size: 6000, percent: 6 },
      { name: "Shell", color: "#89E051", size: 3000, percent: 3 },
    ],
    streak: {
      totalContributions,
      current: currentInfo,
      longest: longestInfo,
      weeks,
    },
  };
}
