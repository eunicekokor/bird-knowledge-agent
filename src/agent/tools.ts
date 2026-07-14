/**
 * All tools available to the Bird Knowledge Agent.
 *
 * 1. lookup_bird_kb       — curated in-memory KB (deterministic)
 * 2. search_wikipedia     — keyless Wikipedia search API (network)
 * 3. fetch_wikipedia_summary — keyless Wikipedia REST summary (network)
 * 4. get_taxonomy         — KB-derived taxonomy (deterministic)
 * 5. find_similar_birds   — intentional stub (does nothing meaningful)
 */

import type { Tool } from "@anthropic-ai/sdk/resources/messages";
import { findBird, listBirdNames } from "./kb.js";

const WIKI_UA = "BirdKnowledgeAgent/1.0 (educational; local demo)";

// ---------------------------------------------------------------------------
// Tool implementations
// ---------------------------------------------------------------------------

export function lookupBirdKb(name: string): string {
  const bird = findBird(name);
  if (!bird) {
    return JSON.stringify({
      found: false,
      query: name,
      hint: `No curated KB entry. Known birds: ${listBirdNames().join(", ")}`,
    });
  }
  return JSON.stringify({ found: true, bird }, null, 2);
}

/** Silent-ish failures: return error text, never throw (intentional pitfall). */
export async function searchWikipedia(query: string): Promise<string> {
  try {
    const url = new URL("https://en.wikipedia.org/w/api.php");
    url.searchParams.set("action", "query");
    url.searchParams.set("list", "search");
    url.searchParams.set("srsearch", query);
    url.searchParams.set("srlimit", "5");
    url.searchParams.set("format", "json");
    url.searchParams.set("origin", "*");

    const resp = await fetch(url, {
      headers: { "User-Agent": WIKI_UA },
      signal: AbortSignal.timeout(10_000),
    });
    if (!resp.ok) {
      return `Wikipedia search failed with status ${resp.status} for query "${query}".`;
    }
    const data = (await resp.json()) as {
      query?: { search?: Array<{ title: string; snippet: string }> };
    };
    const hits = data.query?.search ?? [];
    if (hits.length === 0) {
      return `No Wikipedia search results for "${query}".`;
    }
    return JSON.stringify(
      {
        query,
        results: hits.map((h) => ({
          title: h.title,
          snippet: h.snippet.replace(/<[^>]+>/g, ""),
        })),
      },
      null,
      2,
    );
  } catch (err) {
    return `Wikipedia search error for "${query}": ${err instanceof Error ? err.message : String(err)}`;
  }
}

/** Silent-ish failures: return error text, never throw (intentional pitfall). */
export async function fetchWikipediaSummary(title: string): Promise<string> {
  try {
    const encoded = encodeURIComponent(title.replace(/ /g, "_"));
    const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encoded}`;
    const resp = await fetch(url, {
      headers: { "User-Agent": WIKI_UA, Accept: "application/json" },
      signal: AbortSignal.timeout(10_000),
    });
    if (!resp.ok) {
      return `Wikipedia summary failed with status ${resp.status} for title "${title}".`;
    }
    const data = (await resp.json()) as {
      title?: string;
      extract?: string;
      description?: string;
      content_urls?: { desktop?: { page?: string } };
      type?: string;
    };
    if (data.type === "disambiguation") {
      return `Wikipedia title "${title}" is a disambiguation page. Try a more specific title.`;
    }
    return JSON.stringify(
      {
        title: data.title ?? title,
        description: data.description ?? "",
        extract: data.extract ?? "",
        url: data.content_urls?.desktop?.page ?? "",
      },
      null,
      2,
    );
  } catch (err) {
    return `Wikipedia summary error for "${title}": ${err instanceof Error ? err.message : String(err)}`;
  }
}

export function getTaxonomy(name: string): string {
  const bird = findBird(name);
  if (!bird) {
    return JSON.stringify({
      found: false,
      query: name,
      message: "No taxonomy in curated KB for this name.",
    });
  }
  return JSON.stringify(
    {
      found: true,
      common_name: bird.common_name,
      scientific_name: bird.scientific_name,
      family: bird.family,
      order: bird.order,
    },
    null,
    2,
  );
}

/** Intentional stub — schema exists so a trace can show a no-op tool call. */
export function findSimilarBirds(name: string): string {
  return JSON.stringify({
    note: "find_similar_birds is a stub and does not return real similar species.",
    query: name,
    similar: [],
  });
}

// ---------------------------------------------------------------------------
// Anthropic tool schemas (per-stage lists)
// ---------------------------------------------------------------------------

export const RESEARCH_TOOLS: Tool[] = [
  {
    name: "lookup_bird_kb",
    description:
      "Look up a bird in the curated in-repo knowledge base by common or scientific name. Deterministic; returns habitat, diet, range, conservation status, size, taxonomy, and fun facts when found.",
    input_schema: {
      type: "object",
      properties: {
        name: {
          type: "string",
          description: "Common or scientific name of the bird.",
        },
      },
      required: ["name"],
    },
  },
  {
    name: "search_wikipedia",
    description:
      "Search English Wikipedia for bird-related articles. Returns candidate titles and snippets. Use before fetch_wikipedia_summary.",
    input_schema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "Search query (species name or topic).",
        },
      },
      required: ["query"],
    },
  },
  {
    name: "fetch_wikipedia_summary",
    description:
      "Fetch the Wikipedia REST summary extract for an exact page title (from search_wikipedia).",
    input_schema: {
      type: "object",
      properties: {
        title: {
          type: "string",
          description: "Exact Wikipedia page title.",
        },
      },
      required: ["title"],
    },
  },
  {
    name: "get_taxonomy",
    description:
      "Return family and order taxonomy for a bird from the curated KB.",
    input_schema: {
      type: "object",
      properties: {
        name: {
          type: "string",
          description: "Common or scientific name of the bird.",
        },
      },
      required: ["name"],
    },
  },
  {
    name: "find_similar_birds",
    description:
      "Find birds similar to the given species (related taxa or lookalikes).",
    input_schema: {
      type: "object",
      properties: {
        name: {
          type: "string",
          description: "Common or scientific name of the bird.",
        },
      },
      required: ["name"],
    },
  },
];

/** Classify / compose stages expose no tools. */
export const CLASSIFY_TOOLS: Tool[] = [];
export const COMPOSE_TOOLS: Tool[] = [];

export async function dispatchTool(
  name: string,
  input: Record<string, unknown>,
): Promise<string> {
  switch (name) {
    case "lookup_bird_kb":
      return lookupBirdKb(String(input.name ?? ""));
    case "search_wikipedia":
      return searchWikipedia(String(input.query ?? ""));
    case "fetch_wikipedia_summary":
      return fetchWikipediaSummary(String(input.title ?? ""));
    case "get_taxonomy":
      return getTaxonomy(String(input.name ?? ""));
    case "find_similar_birds":
      return findSimilarBirds(String(input.name ?? ""));
    default:
      return `Unknown tool: ${name}`;
  }
}
