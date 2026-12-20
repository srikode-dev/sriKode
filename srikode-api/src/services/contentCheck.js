// Content checker: originality against our own posts, writing quality, value
// signals and search basics. Everything runs locally on the post's blocks —
// no outside service sees the text. The aim is useful, original posts for
// readers (and Google's helpful-content / AdSense review), not gaming detectors.

const STOP = new Set(
  "a an and are as at be but by for from has have how i in into is it its of on or our so that the their this to was we what when which why will with you your vs using use".split(" ")
);

// Stock phrases that add no information. Swapping them for specifics makes a
// post more useful; the list is about clarity, not hiding who wrote it.
const FILLER = [
  "in today's fast-paced world", "in today's digital age", "in the ever-evolving", "ever-changing landscape",
  "it's important to note", "it is important to note", "it's worth noting", "it is worth noting",
  "delve into", "dive deep into", "let's dive in", "without further ado", "look no further",
  "game-changer", "game changer", "unlock the power", "unleash the power", "harness the power",
  "a testament to", "navigate the complexities", "plays a crucial role", "plays a vital role",
  "whether you're a beginner or", "whether you are a beginner or", "take your skills to the next level",
  "elevate your", "seamlessly integrate", "in conclusion,", "at the end of the day",
  "the world of web development", "embark on a journey", "a comprehensive guide", "rest assured",
  "stands out as", "when it comes to", "is a powerful tool", "revolutionize the way"
];

const EXPERIENCE = [
  /\b(i|we)\s+(tested|tried|built|ran|measured|found|noticed|learned|learnt|deployed|benchmarked|shipped|debugged|switched|migrated|hit|broke|fixed)\b/i,
  /\bin\s+(my|our)\s+(project|projects|experience|testing|tests|setup|app|codebase|production)\b/i,
  /\b(i|we)('ve| have)\s+(used|seen|run|built|found)\b/i,
  /\bwhen\s+i\s+(first|tried|ran|built|started)\b/i,
  /\b(my|our)\s+(benchmark|results?|numbers|measurements)\b/i,
  /\bi\s+(prefer|usually|always|recommend|started|worked|moved|spent|struggled|realised|realized|wanted|chose|picked)\b/i,
  /\b(my|our)\s+(preferred|go-to|setup|workflow|approach|team|client)\b/i
];

// ── text helpers ────────────────────────────────────────────────────────────
const stripInline = (s = "") =>
  String(s)
    .replace(/<[^>]+>/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/`[^`]*`/g, " ")
    .replace(/[*_~#>]+/g, " ")
    .replace(/&[a-z]+;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();

const words = (s) => (s.toLowerCase().match(/[a-z0-9][a-z0-9'+.#-]*/g) || []).map((w) => w.replace(/[.'-]+$/, ""));

const splitSentences = (s) =>
  s
    .split(/(?<=[.!?])\s+(?=[A-Z0-9"'(])/)
    .map((x) => x.trim())
    .filter((x) => words(x).length >= 3);

const syllables = (w) => {
  w = w.toLowerCase().replace(/[^a-z]/g, "");
  if (!w) return 0;
  if (w.length <= 3) return 1;
  w = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "").replace(/^y/, "");
  const m = w.match(/[aeiouy]{1,2}/g);
  return Math.max(1, m ? m.length : 1);
};

const LINK_RE = /\[[^\]]+\]\((https?:\/\/[^)\s]+)\)|<a\s[^>]*href=["'](https?:\/\/[^"']+)/gi;

/** Pulls the readable parts out of a post's blocks. */
export function extractPost(post = {}) {
  const prose = []; // { kind, text } — paragraphs, list items, quotes, callouts
  const headings = [];
  const links = [];
  let codeBlocks = 0, images = 0, imagesNoAlt = 0, tables = 0, videos = 0;

  const grabLinks = (raw) => {
    for (const m of String(raw || "").matchAll(LINK_RE)) links.push(m[1] || m[2]);
  };

  for (const b of post.content || []) {
    switch (b.type) {
      case "heading":
        headings.push({ level: b.level || 2, text: stripInline(b.text) });
        break;
      case "paragraph": case "callout": case "tip": case "warning": case "quote":
        grabLinks(b.text);
        if (stripInline(b.text)) prose.push({ kind: b.type, text: stripInline(b.text) });
        break;
      case "list":
        for (const it of b.items || []) {
          grabLinks(it);
          if (stripInline(it)) prose.push({ kind: "item", text: stripInline(it) });
        }
        break;
      case "table":
        tables++;
        break;
      case "code":
        if ((b.code || "").trim()) codeBlocks++;
        break;
      case "image":
        images++;
        if (!(b.alt || "").trim()) imagesNoAlt++;
        break;
      case "video":
        videos++;
        break;
    }
  }
  for (const f of post.faq || []) {
    if (f.question) prose.push({ kind: "faq", text: stripInline(f.question) });
    if (f.answer) { grabLinks(f.answer); prose.push({ kind: "faq", text: stripInline(f.answer) }); }
  }

  const fullText = prose.map((p) => p.text).join("\n");
  return { prose, headings, links, codeBlocks, images, imagesNoAlt, tables, videos, fullText };
}

export function shingles(text, size = 5) {
  const w = words(text);
  const set = new Set();
  for (let i = 0; i + size <= w.length; i++) set.add(w.slice(i, i + size).join(" "));
  return set;
}

const titleTokens = (t = "") =>
  new Set(
    (String(t).toLowerCase().match(/[a-z0-9]+/g) || [])
      .map((w) => (w.length > 3 ? w.replace(/ies$/, "y").replace(/(?<![su])s$/, "") : w))
      .filter((w) => !STOP.has(w) && w.length > 1 && w !== "js")
  );
const jaccard = (a, b) => {
  if (!a.size || !b.size) return 0;
  let n = 0;
  for (const x of a) if (b.has(x)) n++;
  return n / (a.size + b.size - n);
};

/** Pre-computes what comparisons need for one post. */
export function fingerprint(post) {
  const ex = extractPost(post);
  return {
    id: String(post._id || ""),
    title: post.title || "",
    slug: post.slug || "",
    isPublished: !!post.isPublished,
    seoTitle: (post.seo?.title || "").trim().toLowerCase(),
    seoDescription: (post.seo?.description || "").trim().toLowerCase(),
    titleSet: titleTokens(post.title),
    ex,
    sh: shingles(ex.fullText)
  };
}

// ── originality against our own posts ──────────────────────────────────────
function compareOwn(fp, others) {
  const matches = [];
  for (const o of others) {
    if (!o || (fp.id && o.id === fp.id)) continue;
    let shared = 0;
    for (const s of fp.sh) if (o.sh.has(s)) shared++;
    const overlap = fp.sh.size ? shared / fp.sh.size : 0;
    const titleSim = jaccard(fp.titleSet, o.titleSet);
    if (overlap >= 0.03 || titleSim >= 0.5) {
      matches.push({ id: o.id, title: o.title, slug: o.slug, isPublished: o.isPublished, overlap, titleSim, other: o });
    }
  }
  matches.sort((a, b) => b.overlap - a.overlap || b.titleSim - a.titleSim);
  return matches;
}

function sharedPassages(fp, other, limit = 3) {
  const out = [];
  for (const p of fp.ex.prose) {
    for (const sentence of splitSentences(p.text)) {
      const sh = shingles(sentence);
      if (sh.size < 3) continue;
      let hit = 0;
      for (const s of sh) if (other.sh.has(s)) hit++;
      if (hit / sh.size >= 0.6) out.push(sentence.length > 220 ? `${sentence.slice(0, 217)}…` : sentence);
      if (out.length >= limit) return out;
    }
  }
  return out;
}

// ── the checks ─────────────────────────────────────────────────────────────
const item = (group, id, status, label, detail, extra) => ({ group, id, status, label, detail, ...(extra || {}) });

/**
 * @param post   the post (saved or a draft from the editor)
 * @param others fingerprints of every other post (from fingerprint())
 * @param opts   { detail: true } adds passages and web-check phrases
 */
export function checkPost(post, others = [], { detail = true } = {}) {
  const fp = fingerprint(post);
  const { ex } = fp;
  const checks = [];

  // Stats
  const proseWords = words(ex.fullText);
  const wordCount = proseWords.length;
  const sentences = ex.prose.flatMap((p) => (p.kind === "item" ? [] : splitSentences(p.text)));
  const sentWords = sentences.map((s) => words(s).length);
  const avgSentence = sentWords.length ? sentWords.reduce((a, b) => a + b, 0) / sentWords.length : 0;
  const longSentences = sentWords.filter((n) => n > 30).length;
  const syl = proseWords.reduce((a, w) => a + syllables(w), 0);
  const flesch = wordCount && sentWords.length
    ? Math.round(206.835 - 1.015 * avgSentence - 84.6 * (syl / wordCount))
    : null;
  const paragraphs = ex.prose.filter((p) => p.kind === "paragraph");
  const longParas = paragraphs.filter((p) => words(p.text).length > 120).length;

  // ── Originality (own posts)
  const matches = compareOwn(fp, others);
  const top = matches[0];
  const topOverlap = top ? top.overlap : 0;
  if (fp.sh.size < 20) {
    checks.push(item("originality", "own-overlap", "info", "Too little text to compare", "Add more content, then check again."));
  } else if (topOverlap >= 0.3) {
    checks.push(item("originality", "own-overlap", "fail", `${Math.round(topOverlap * 100)}% matches “${top.title}”`,
      "Large parts repeat one of your own posts. Search engines may treat one of them as a duplicate. Rewrite the shared parts, or merge the two posts and redirect one."));
  } else if (topOverlap >= 0.12) {
    checks.push(item("originality", "own-overlap", "warn", `${Math.round(topOverlap * 100)}% matches “${top.title}”`,
      "Some passages repeat one of your own posts. Fine for a short shared setup step; otherwise reword it or link to the other post instead."));
  } else {
    checks.push(item("originality", "own-overlap", "pass", "Original against your other posts",
      top ? `Closest: “${top.title}” at ${Math.round(topOverlap * 100)}%.` : "No overlap with any other post."));
  }

  const sameTitle = matches.find((m) => m.titleSim >= 0.7);
  if (sameTitle) {
    checks.push(item("originality", "title-clash", "warn", `Title is very close to “${sameTitle.title}”`,
      "Two posts chasing the same search phrase compete with each other. Make the angle of each title distinct."));
  }
  const seoClash = others.find((o) => o.id !== fp.id && ((fp.seoTitle && o.seoTitle === fp.seoTitle) || (fp.seoDescription && o.seoDescription === fp.seoDescription)));
  if (seoClash) {
    checks.push(item("seo", "seo-duplicate", "warn", `Same SEO title or description as “${seoClash.title}”`,
      "Every page needs its own search title and description."));
  }

  // Repeated sentences inside this post
  const seen = new Map();
  for (const s of sentences) {
    if (words(s).length < 8) continue;
    const k = words(s).join(" ");
    seen.set(k, (seen.get(k) || 0) + 1);
  }
  const repeats = [...seen.values()].filter((n) => n > 1).length;
  if (repeats) {
    checks.push(item("quality", "self-repeat", "warn", `${repeats} sentence${repeats > 1 ? "s" : ""} repeated in this post`,
      "Say each thing once; repeats read as padding."));
  }

  // ── Quality
  if (wordCount < 300) {
    checks.push(item("quality", "length", "fail", `Thin content: ${wordCount} words`,
      "Under 300 words of explanation rarely answers a question fully. Thin pages are a common reason AdSense rejects a site."));
  } else if (wordCount < 700) {
    checks.push(item("quality", "length", "warn", `Short: ${wordCount} words`,
      "Fine for a quick tip. For a tutorial, explain the why, a working example and common mistakes."));
  } else {
    checks.push(item("quality", "length", "pass", `${wordCount.toLocaleString("en-IN")} words of explanation`, "Code is not counted."));
  }

  if (flesch !== null) {
    if (flesch < 30) checks.push(item("quality", "readability", "warn", `Hard to read (score ${flesch})`, "Shorter sentences and plainer words help. 40–70 is comfortable for technical writing."));
    else checks.push(item("quality", "readability", "pass", `Readable (score ${flesch})`, `Average sentence: ${Math.round(avgSentence)} words.`));
  }
  if (sentWords.length && longSentences / sentWords.length > 0.15) {
    checks.push(item("quality", "long-sentences", "warn", `${longSentences} sentences over 30 words`, "Split them; one idea per sentence."));
  }
  if (longParas) {
    checks.push(item("quality", "long-paragraphs", "warn", `${longParas} paragraph${longParas > 1 ? "s" : ""} over 120 words`, "Break long paragraphs up so they scan on a phone."));
  }

  const lower = ` ${ex.fullText.toLowerCase().replace(/[’‘]/g, "'")} `;
  const fillerFound = FILLER.filter((f) => lower.includes(f));
  if (fillerFound.length >= 3) {
    checks.push(item("quality", "filler", "warn", `${fillerFound.length} stock phrases`,
      "These phrases say nothing specific. Replace each with a concrete fact, number or example.", { phrases: fillerFound }));
  } else if (fillerFound.length) {
    checks.push(item("quality", "filler", "info", `${fillerFound.length} stock phrase${fillerFound.length > 1 ? "s" : ""}`,
      "Consider swapping for something specific.", { phrases: fillerFound }));
  } else {
    checks.push(item("quality", "filler", "pass", "No stock filler phrases", ""));
  }

  // Structure
  const h2 = ex.headings.filter((h) => h.level === 2).length;
  if (wordCount >= 600 && h2 < 2) {
    checks.push(item("quality", "headings", "warn", "Few section headings", "Add H2 headings so readers (and search engines) can see the structure."));
  } else if (ex.headings.length) {
    checks.push(item("quality", "headings", "pass", `${ex.headings.length} headings`, ""));
  }
  let skipped = false;
  for (let i = 1; i < ex.headings.length; i++) if (ex.headings[i].level - ex.headings[i - 1].level > 1) skipped = true;
  if (skipped) checks.push(item("quality", "heading-levels", "warn", "Heading levels skip (e.g. H2 → H4)", "Go one level at a time."));

  // ── Value signals
  const experienceHits = EXPERIENCE.filter((re) => re.test(ex.fullText)).length;
  checks.push(experienceHits
    ? item("value", "experience", "pass", "Shows first-hand experience", "Readers trust what you actually tried.")
    : item("value", "experience", "warn", "No first-hand experience found",
        "Add what you tried, measured or ran into (an error you hit, a benchmark, a decision you made). Google calls this “Experience” in E-E-A-T."));

  const specifics = (ex.fullText.match(/\b\d+(\.\d+)*(%|ms|s|kb|mb|gb|px|x)?\b/gi) || []).length;
  checks.push(specifics >= 3
    ? item("value", "specifics", "pass", `${specifics} concrete numbers or versions`, "")
    : item("value", "specifics", "info", "Few concrete numbers", "Versions, timings, sizes and limits make advice checkable."));

  const techy = /react|next|node|javascript|css|html|api|express|mongo|typescript|python|code|git|vite|tailwind/i.test(`${post.category} ${(post.tags || []).join(" ")} ${post.title}`);
  if (techy) {
    checks.push(ex.codeBlocks
      ? item("value", "code", "pass", `${ex.codeBlocks} code example${ex.codeBlocks > 1 ? "s" : ""}`, "")
      : item("value", "code", "warn", "No code examples", "A technical post without a working example is hard to act on."));
  }
  const externalLinks = ex.links.filter((l) => !/srikode/i.test(l)).length;
  checks.push(externalLinks
    ? item("value", "sources", "pass", `${externalLinks} link${externalLinks > 1 ? "s" : ""} to sources`, "")
    : item("value", "sources", "info", "No links to sources", "Linking official docs for key claims builds trust."));
  if (ex.images || ex.videos || ex.tables) {
    checks.push(item("value", "visuals", "pass", "Has images, tables or video", ""));
  } else if (wordCount >= 700) {
    checks.push(item("value", "visuals", "info", "Text only", "A diagram, screenshot of your own result or a table helps long posts."));
  }

  // ── Search basics
  const title = (post.title || "").trim();
  if (title.length < 25 || title.length > 70) {
    checks.push(item("seo", "title-length", "warn", `Title is ${title.length} characters`, "Aim for about 30–65 so it isn’t cut off in search results."));
  } else checks.push(item("seo", "title-length", "pass", "Title length is good", ""));

  const desc = (post.seo?.description || post.description || post.excerpt || "").trim();
  if (!desc) checks.push(item("seo", "description", "fail", "No meta description", "Write a 1–2 sentence summary (70–160 characters)."));
  else if (desc.length < 70 || desc.length > 160) checks.push(item("seo", "description", "warn", `Description is ${desc.length} characters`, "Aim for 70–160."));
  else checks.push(item("seo", "description", "pass", "Description length is good", ""));

  const keyword = (post.seo?.keywords || [])[0];
  if (keyword) {
    const kw = keyword.toLowerCase();
    const inTitle = title.toLowerCase().includes(kw);
    const firstWords = proseWords.slice(0, 120).join(" ");
    const inIntro = firstWords.includes(words(kw).join(" "));
    if (!inTitle || !inIntro) {
      checks.push(item("seo", "keyword", "info", `Main keyword “${keyword}” ${!inTitle ? "isn’t in the title" : "isn’t in the opening"}`,
        "Use it naturally where it fits; never stuff it."));
    } else checks.push(item("seo", "keyword", "pass", `Main keyword “${keyword}” in title and opening`, ""));
  }
  if (ex.imagesNoAlt) {
    checks.push(item("seo", "alt", "warn", `${ex.imagesNoAlt} image${ex.imagesNoAlt > 1 ? "s" : ""} without alt text`, "Describe each image for screen readers and image search."));
  }
  if (!post.coverImage) checks.push(item("seo", "cover", "info", "No cover image", "Used for social cards and search previews."));

  // ── Score
  let score = 100;
  for (const c of checks) score -= c.status === "fail" ? 15 : c.status === "warn" ? 5 : 0;
  score = Math.max(0, score);
  const grade = score >= 85 ? "ready" : score >= 65 ? "polish" : "work";

  const report = {
    score,
    grade,
    originality: fp.sh.size >= 20 ? Math.max(0, Math.round((1 - topOverlap) * 100)) : null,
    stats: {
      words: wordCount, sentences: sentWords.length, avgSentence: Math.round(avgSentence), flesch,
      headings: ex.headings.length, codeBlocks: ex.codeBlocks, images: ex.images, links: ex.links.length
    },
    checks,
    counts: {
      fail: checks.filter((c) => c.status === "fail").length,
      warn: checks.filter((c) => c.status === "warn").length
    },
    matches: matches.slice(0, 5).map((m) => ({
      id: m.id, title: m.title, slug: m.slug, isPublished: m.isPublished,
      overlap: Math.round(m.overlap * 100), titleSimilarity: Math.round(m.titleSim * 100),
      ...(detail && m.overlap >= 0.03 ? { passages: sharedPassages(fp, m.other) } : {})
    }))
  };

  if (detail) report.webPhrases = webPhrases(ex);
  return report;
}

/**
 * Picks distinctive sentences to search on the web in quotes. The admin opens
 * the searches in their own browser; the server never sends the text anywhere.
 */
function webPhrases(ex, count = 4) {
  const candidates = [];
  ex.prose.forEach((p, idx) => {
    if (p.kind === "faq") return;
    for (const s of splitSentences(p.text)) {
      const w = words(s);
      if (w.length < 10 || w.length > 40) continue;
      const distinct = w.filter((x) => !STOP.has(x) && x.length > 3).length / w.length;
      candidates.push({ s, idx, distinct });
    }
  });
  if (!candidates.length) return [];
  // Spread picks across the post: beginning, middle and end
  const buckets = Array.from({ length: count }, () => []);
  const maxIdx = Math.max(...candidates.map((c) => c.idx)) + 1;
  for (const c of candidates) buckets[Math.min(count - 1, Math.floor((c.idx / maxIdx) * count))].push(c);
  return buckets
    .map((b) => b.sort((a, z) => z.distinct - a.distinct)[0])
    .filter(Boolean)
    .map(({ s }) => {
      const phrase = s.replace(/["“”]/g, "").split(/\s+/).slice(0, 18).join(" ").replace(/[.,;:!?]+$/, "");
      return { phrase, url: `https://www.google.com/search?q=${encodeURIComponent(`"${phrase}"`)}` };
    });
}
