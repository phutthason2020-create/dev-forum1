// Seeded sample data for DevForum
(function (global) {
  const now = Date.now();
  const hoursAgo = (h) => now - h * 3600 * 1000;
  const daysAgo = (d) => now - d * 86400 * 1000;

  const CATEGORIES = [
    { id: "all", name: "All Categories", color: "#3b82f6" },
    { id: "javascript", name: "JavaScript / TS", color: "#f59e0b" },
    { id: "python", name: "Python", color: "#10b981" },
    { id: "rust", name: "Rust & Systems", color: "#f97316" },
    { id: "architecture", name: "System Design", color: "#8b5cf6" },
    { id: "devops", name: "DevOps & Cloud", color: "#06b6d4" },
    { id: "ai-ml", name: "AI & ML", color: "#ec4899" },
    { id: "showcase", name: "Show & Tell", color: "#14b8a6" }
  ];

  const USERS = [
    {
      id: "u_alex",
      name: "Alex Rivera",
      handle: "alexdev",
      role: "Staff Frontend Engineer",
      color: "#3b82f6",
      reputation: 1420
    },
    {
      id: "u_maya",
      name: "Maya Lin",
      handle: "mayalin",
      role: "Distributed Systems Engineer",
      color: "#8b5cf6",
      reputation: 2180
    },
    {
      id: "u_devon",
      name: "Devon Brooks",
      handle: "dbrooks",
      role: "Rust & WebAssembly Dev",
      color: "#f97316",
      reputation: 1645
    },
    {
      id: "u_priya",
      name: "Priya Nair",
      handle: "priyanair",
      role: "ML Infrastructure Lead",
      color: "#ec4899",
      reputation: 1910
    },
    {
      id: "u_sam",
      name: "Sam Okafor",
      handle: "samokafor",
      role: "SRE / Platform Engineer",
      color: "#06b6d4",
      reputation: 980
    }
  ];

  const THREADS = [
    {
      id: "t_101",
      title: "What's the cleanest pattern for retry with exponential backoff + jitter in TypeScript?",
      category: "javascript",
      tags: ["typescript", "async", "reliability", "fetch"],
      authorId: "u_alex",
      createdAt: hoursAgo(5),
      views: 342,
      votes: 38,
      pinned: true,
      acceptedReplyId: "r_101_2",
      body:
`We're calling several flaky third-party webhooks from a Node 22 worker and want a small, dependency-free helper.

Right now we have something like:

\`\`\`ts
async function retry<T>(fn: () => Promise<T>, retries = 4): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    if (retries === 0) throw err;
    return retry(fn, retries - 1);
  }
}
\`\`\`

How are you adding **full jitter**, \`AbortSignal\` cancellation, and selective retries (only 429 / 5xx, not 400s) without turning this into a huge abstraction?`,
      replies: [
        {
          id: "r_101_1",
          authorId: "u_sam",
          createdAt: hoursAgo(4),
          votes: 12,
          body:
`Definitely avoid retrying 4xx errors other than \`429\` (and occasionally \`408\`). Also respect the \`Retry-After\` header when APIs send it—otherwise you're just burning your rate-limit budget faster.`
        },
        {
          id: "r_101_2",
          authorId: "u_maya",
          createdAt: hoursAgo(3),
          votes: 29,
          body:
`Here's the exact 20-line helper we ship in production. It uses **full jitter** (AWS architecture blog style) and supports \`AbortSignal\`:

\`\`\`ts
type RetryOpts = { retries?: number; baseMs?: number; maxMs?: number; signal?: AbortSignal };

export async function withRetry<T>(fn: () => Promise<T>, opts: RetryOpts = {}): Promise<T> {
  const { retries = 4, baseMs = 200, maxMs = 5000, signal } = opts;
  for (let attempt = 0; ; attempt++) {
    signal?.throwIfAborted();
    try {
      return await fn();
    } catch (err: any) {
      const retryable = err?.status === 429 || err?.status >= 500;
      if (!retryable || attempt >= retries) throw err;
      const cap = Math.min(maxMs, baseMs * 2 ** attempt);
      const delay = Math.random() * cap;
      await new Promise((r) => setTimeout(r, delay));
    }
  }
}
\`\`\`

Simple, iterative (no stack growth), and easy to unit test if you inject a sleep function.`
        }
      ]
    },
    {
      id: "t_102",
      title: "Show & Tell: Zero-dependency SQLite FTS5 search service in 180 lines of Rust",
      category: "showcase",
      tags: ["rust", "sqlite", "search", "showcase"],
      authorId: "u_devon",
      createdAt: hoursAgo(14),
      views: 518,
      votes: 64,
      pinned: false,
      acceptedReplyId: null,
      body:
`Got tired of spinning up a separate search cluster for internal docs (< 200k pages), so I built a tiny sidecar using **SQLite FTS5** with BM25 ranking and WAL mode.

### Numbers on a single 2-vCPU box
- Index size: **48 MB** for 120,000 markdown docs
- p95 query latency: **3.2 ms**
- Memory footprint: **19 MB RSS**

> Don't sleep on SQLite before reaching for Elasticsearch. For most apps under a few million rows, it's dramatically simpler to operate.

Happy to share the tokenizer config if anyone wants prefix matching for code identifiers like \`useEffect\` or \`snake_case\`.` ,
      replies: [
        {
          id: "r_102_1",
          authorId: "u_priya",
          createdAt: hoursAgo(11),
          votes: 17,
          body:
`Would love to see your tokenizer config! Did you use \`unicode61 tokenchars '_'\` so snake_case stays intact, or a trigram tokenizer?`
        },
        {
          id: "r_102_2",
          authorId: "u_devon",
          createdAt: hoursAgo(9),
          votes: 21,
          body:
`Yep, \`tokenize = 'unicode61 tokenchars \"_\"'\`! It hits the sweet spot for code symbols without bloating the index the way trigram does.`
        }
      ]
    },
    {
      id: "t_103",
      title: "PostgreSQL vs Redis for short-lived rate limiting at 25k req/s?",
      category: "architecture",
      tags: ["redis", "postgres", "rate-limiting", "scaling"],
      authorId: "u_maya",
      createdAt: daysAgo(1),
      views: 689,
      votes: 52,
      pinned: false,
      acceptedReplyId: "r_103_1",
      body:
`We're reviewing our API gateway stack. Currently we already run Postgres 16 (primary + 2 replicas) and want to avoid adding Redis **unless** it genuinely pays for itself.

Traffic profile:
- Peak ~25k requests/sec across 12 stateless edge pods
- Sliding window or token bucket per API key (approx. 40k active keys)
- Acceptable drift: ~1–2% over-limit during bursts

Anyone running Postgres \`UNLOGGED\` tables for this, or is Redis still the obvious call?`,
      replies: [
        {
          id: "r_103_1",
          authorId: "u_sam",
          createdAt: hoursAgo(19),
          votes: 31,
          body:
`At 25k req/s, putting write-heavy counters on your primary Postgres is risky even with \`UNLOGGED\` tables—you'll burn connections and fight hot-row lock contention on popular API keys.

Two practical options:
1. **In-memory local bucket + async Redis sync** every 200ms (adds < 0.1ms per request and survives Redis blips).
2. **Redis Lua script** if you need strict global limits.`
        }
      ]
    },
    {
      id: "t_104",
      title: "Fastest way to evaluate RAG chunk sizes without burning API credits?",
      category: "ai-ml",
      tags: ["rag", "llm", "python", "evals"],
      authorId: "u_priya",
      createdAt: daysAgo(2),
      views: 412,
      votes: 41,
      pinned: false,
      acceptedReplyId: null,
      body:
`Whenever teams tweak chunk size or overlap in a RAG pipeline, they jump straight to expensive LLM-as-a-judge evals.

My workflow now separates **retrieval evals** from **generation evals**:

\`\`\`python
def recall_at_k(retrieved_ids, expected_ids, k=5):
    return len(set(retrieved_ids[:k]) & set(expected_ids)) / len(expected_ids)
\`\`\`

Once Recall@5 and MRR look strong on 100 golden queries, *then* run the LLM judge once. Cuts our iteration loop from 20 minutes to 15 seconds.

What metrics or golden-dataset tricks are you all using?`,
      replies: [
        {
          id: "r_104_1",
          authorId: "u_alex",
          createdAt: daysAgo(1),
          votes: 9,
          body:
`Separating retrieval from generation saved us a ton of wasted prompt tuning. We also track **chunk boundary breaks** (e.g. code blocks split mid-function) automatically in CI.`
        }
      ]
    },
    {
      id: "t_105",
      title: "Docker multi-stage builds still copying node_modules into final image — why?",
      category: "devops",
      tags: ["docker", "ci-cd", "containers", "linux"],
      authorId: "u_sam",
      createdAt: daysAgo(3),
      views: 274,
      votes: 19,
      pinned: false,
      acceptedReplyId: null,
      body:
`Our production container image jumped from 140 MB to 610 MB after adding a build step. We have a \`builder\` stage and a \`runner\` stage, and a \`.dockerignore\` with \`node_modules\`.

What are the most common gotchas that cause dev dependencies or build caches to leak into the final stage?`,
      replies: []
    },
    {
      id: "t_106",
      title: "Python 3.13 free-threaded mode: any real-world benchmarks yet?",
      category: "python",
      tags: ["python", "concurrency", "performance", "gil"],
      authorId: "u_devon",
      createdAt: daysAgo(4),
      views: 603,
      votes: 47,
      pinned: false,
      acceptedReplyId: null,
      body:
`Has anyone tested \`python3.13t\` on CPU-bound workloads like JSON parsing, image thumbnails, or pure-Python numerical loops? Curious how single-threaded overhead compares to standard CPython with the GIL enabled.`,
      replies: [
        {
          id: "r_106_1",
          authorId: "u_priya",
          createdAt: daysAgo(3),
          votes: 14,
          body:
`On our ETL tokenizer benchmark (8 cores), throughput scaled ~4.8x with threads, while single-threaded runs were about 12–18% slower. Definitely promising once more C extensions declare GIL-free safety.`
        }
      ]
    }
  ];

  global.DEV_FORUM_SEED = {
    categories: CATEGORIES,
    users: USERS,
    threads: THREADS
  };
})(window);
