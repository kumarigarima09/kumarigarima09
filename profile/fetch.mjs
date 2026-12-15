import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");
const CONFIG_PATH = path.join(__dirname, "config.json");
const DATA_DIR = path.join(__dirname, "data");
const OUTPUT_PATH = path.join(DATA_DIR, "github.json");

const GRAPHQL_QUERY = `
query ProfileStats($login: String!) {
  user(login: $login) {
    login
    name
    followers {
      totalCount
    }
    contributionsCollection {
      totalCommitContributions
      totalPullRequestContributions
      totalIssueContributions
      restrictedContributionsCount
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            date
            contributionCount
            contributionLevel
          }
        }
      }
    }
    repositories(
      first: 100
      ownerAffiliations: OWNER
      isFork: false
      privacy: PUBLIC
      orderBy: { field: UPDATED_AT, direction: DESC }
    ) {
      totalCount
      nodes {
        name
        stargazerCount
        languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
          edges {
            size
            node {
              name
              color
            }
          }
        }
      }
    }
  }
}
`;

function computeStreaks(days) {
  let longest = { count: 0, start: null, end: null };
  let running = { count: 0, start: null, end: null };

  for (const day of days) {
    if (day.count > 0) {
      if (running.count === 0) running.start = day.date;
      running.count += 1;
      running.end = day.date;
      if (running.count > longest.count) {
        longest = { ...running };
      }
    } else {
      running = { count: 0, start: null, end: null };
    }
  }

  // Current streak: walk backwards from most recent day (allowing today to be 0 if yesterday > 0)
  let current = { count: 0, start: null, end: null };
  let idx = days.length - 1;
  if (idx >= 0 && days[idx].count === 0) {
    idx -= 1;
  }
  while (idx >= 0 && days[idx].count > 0) {
    if (current.count === 0) current.end = days[idx].date;
    current.start = days[idx].date;
    current.count += 1;
    idx -= 1;
  }

  return { current, longest };
}

async function main() {
  const token = process.env.GITHUB_TOKEN?.trim();
  if (!token) {
    console.log("GITHUB_TOKEN is not set. Skipping GitHub GraphQL fetch (render will use sample data if no cached data exists).");
    return;
  }

  const config = JSON.parse(await readFile(CONFIG_PATH, "utf8"));
  const username = config.username;

  const response = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "User-Agent": `${username}-profile-cards`,
    },
    body: JSON.stringify({
      query: GRAPHQL_QUERY,
      variables: { login: username },
    }),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`GitHub GraphQL API error (${response.status}): ${text}`);
  }

  const payload = await response.json();
  if (payload.errors?.length) {
    throw new Error(`GitHub GraphQL returned errors: ${JSON.stringify(payload.errors)}`);
  }

  const user = payload.data?.user;
  if (!user) {
    throw new Error(`GitHub user '${username}' not found.`);
  }

  const contrib = user.contributionsCollection;
  const calendar = contrib.contributionCalendar;
  const days = [];
  const weeks = calendar.weeks.map((week) =>
    week.contributionDays.map((day) => {
      const entry = {
        date: day.date,
        count: day.contributionCount,
        level: day.contributionLevel,
      };
      days.push(entry);
      return entry;
    }),
  );

  const repoNodes = user.repositories.nodes ?? [];
  const stars = repoNodes.reduce((sum, repo) => sum + (repo.stargazerCount ?? 0), 0);

  const languageMap = new Map();
  for (const repo of repoNodes) {
    for (const edge of repo.languages?.edges ?? []) {
      const name = edge.node?.name;
      if (!name) continue;
      const prev = languageMap.get(name) ?? { name, color: edge.node.color || "#8B949E", size: 0 };
      prev.size += edge.size ?? 0;
      languageMap.set(name, prev);
    }
  }

  const totalLangBytes = Array.from(languageMap.values()).reduce((sum, l) => sum + l.size, 0);
  const languages = Array.from(languageMap.values())
    .sort((a, b) => b.size - a.size)
    .map((l) => ({
      ...l,
      percent: totalLangBytes > 0 ? Number(((l.size / totalLangBytes) * 100).toFixed(2)) : 0,
    }));

  const streaks = computeStreaks(days);

  const result = {
    fetchedAt: new Date().toISOString(),
    sample: false,
    username: user.login,
    followers: user.followers.totalCount,
    stats: {
      commits: (contrib.totalCommitContributions ?? 0) + (contrib.restrictedContributionsCount ?? 0),
      prs: contrib.totalPullRequestContributions ?? 0,
      issues: contrib.totalIssueContributions ?? 0,
      stars,
      repos: user.repositories.totalCount ?? repoNodes.length,
    },
    languages,
    streak: {
      totalContributions: calendar.totalContributions ?? 0,
      current: streaks.current,
      longest: streaks.longest,
      weeks,
    },
  };

  await mkdir(DATA_DIR, { recursive: true });
  await writeFile(OUTPUT_PATH, JSON.stringify(result, null, 2) + "\n", "utf8");
  console.log(`Saved GitHub stats for ${username} to ${path.relative(ROOT_DIR, OUTPUT_PATH)}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
