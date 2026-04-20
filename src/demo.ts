/**
 * Stagehand v3 Demo — browser automation powered by Claude AI.
 *
 * Pattern: use page.goto() for reliable navigation, then use Stagehand's
 * AI methods for interactions you'd normally need fragile selectors for.
 *
 *  act("instruction")            – AI performs a UI action (click, scroll, etc.)
 *  extract("instruction", schema) – AI extracts structured data from the page
 *  observe("instruction")        – AI lists available interactions on the page
 */

import { Stagehand } from "@browserbasehq/stagehand";
import { z } from "zod";
import dotenv from "dotenv";

dotenv.config();

// ── Schemas ───────────────────────────────────────────────────────────────────

const ArticleSchema = z.object({
  title: z.string().describe("The article heading"),
  introduction: z.string().describe("Opening paragraph of the article"),
  relatedTopics: z
    .array(z.string())
    .describe("Up to 5 notable topics mentioned in the intro"),
});

const SectionSchema = z.object({
  sectionHeading: z.string().describe("Heading of the currently visible section"),
  keyPoints: z
    .array(z.string())
    .max(5)
    .describe("Key points or items described in the section"),
});

// ── Main demo ─────────────────────────────────────────────────────────────────

async function main() {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new Error("ANTHROPIC_API_KEY is not set. Copy .env.example to .env and fill it in.");
  }

  const MODEL = "anthropic/claude-haiku-4-5-20251001";
  const headless = process.env.HEADLESS === "true";

  console.log("=".repeat(60));
  console.log("  Stagehand v3 Demo");
  console.log(`  model=${MODEL}  headless=${headless}`);
  console.log("=".repeat(60), "\n");

  const stagehand = new Stagehand({
    env: "LOCAL",
    model: MODEL,
    verbose: 0,     // suppress per-call logs; set to 1 for debug
    localBrowserLaunchOptions: {
      headless,
      viewport: { width: 1280, height: 800 },
    },
  });

  try {
    await stagehand.init();

    // In v3, the Playwright page is accessed via the CDP context
    const page = stagehand.context.pages()[0];

    // ── Task 1 ─ Navigate with Playwright ────────────────────────────
    // page.goto() is reliable for getting to a known URL. Save act()
    // for in-page interactions where you'd normally need selectors.
    console.log("── Task 1: Navigate to the Web scraping article ──\n");
    await page.goto("https://en.wikipedia.org/wiki/Web_scraping");
    await page.waitForLoadState("domcontentloaded");
    console.log("Loaded:", page.url(), "\n");

    // ── Task 2 ─ extract() ───────────────────────────────────────────
    // extract() takes an instruction string + Zod schema. The AI reads
    // the rendered DOM and returns structured JSON — no XPath needed.
    console.log("── Task 2: extract() — article title and intro ──\n");
    const article = await stagehand.extract(
      "Extract the article title, the first paragraph, and up to 5 notable topics mentioned in the intro",
      ArticleSchema,
    );
    console.log("Title:", article.title);
    console.log("Intro:", article.introduction.slice(0, 250) + "...");
    console.log("Related topics:", article.relatedTopics.join(", "), "\n");

    // ── Task 3 ─ observe() ───────────────────────────────────────────
    // observe() asks the AI what interactions are available on the page.
    // Returned items can be passed directly to act().
    console.log("── Task 3: observe() — discover table-of-contents links ──\n");
    const tocActions = await stagehand.observe(
      "List the clickable links in the table of contents",
    );
    console.log(`Found ${tocActions.length} TOC links. First 5:`);
    tocActions.slice(0, 5).forEach((a, i) => {
      console.log(`  ${i + 1}. ${a.description}`);
    });
    console.log();

    // ── Task 4 ─ act() on an observed result ─────────────────────────
    // Passing an observe result to act() is the most reliable approach —
    // Stagehand already has the selector cached from the observe step.
    if (tocActions.length > 0) {
      const target = tocActions[0];
      console.log(`── Task 4: act() — click '${target.description}' ──\n`);
      await stagehand.act(target);
      await page.waitForTimeout(800); // brief wait for scroll to settle
    }

    // ── Task 5 ─ extract() on the scrolled-to section ────────────────
    console.log("── Task 5: extract() — section now in view ──\n");
    const section = await stagehand.extract(
      "Extract the heading and up to 5 key points of the section currently visible on screen",
      SectionSchema,
    );
    console.log("Section:", section.sectionHeading);
    section.keyPoints.forEach((p, i) => console.log(`  ${i + 1}. ${p}`));
    console.log();

    // ── Task 6 ─ observe() before navigating ─────────────────────────
    // Always observe before act — this is more reliable than a plain
    // string because Stagehand caches the selector from the observe step.
    console.log("── Task 6: observe() — find internal article links ──\n");
    const articleLinks = await stagehand.observe(
      "List the blue hyperlinks inside the main article body (not in the table of contents or sidebar)",
    );
    console.log(`Found ${articleLinks.length} article links. First 5:`);
    articleLinks.slice(0, 5).forEach((a, i) => {
      console.log(`  ${i + 1}. ${a.description}`);
    });
    console.log();

    // ── Task 7 ─ act() on an observed link ───────────────────────────
    if (articleLinks.length > 0) {
      const link = articleLinks[0];
      console.log(`── Task 7: act() — navigate to '${link.description}' ──\n`);
      await stagehand.act(link);
      await page.waitForLoadState("domcontentloaded", 30000);
      console.log("Now at:", page.url(), "\n");
    }

    // ── Task 8 ─ extract() on the new page ───────────────────────────
    console.log("── Task 8: extract() — intro of linked article ──\n");
    const linkedArticle = await stagehand.extract(
      "Extract the article title and opening paragraph",
      ArticleSchema.pick({ title: true, introduction: true }),
    );
    console.log("Title:", linkedArticle.title);
    console.log("Intro:", linkedArticle.introduction.slice(0, 200) + "...\n");

    // ── Task 9 ─ observe() on new page ───────────────────────────────
    console.log("── Task 9: observe() — discover actions on new page ──\n");
    const newPageActions = await stagehand.observe(
      "List the clickable links in the table of contents",
    );
    console.log(`Found ${newPageActions.length} TOC links. First 3:`);
    newPageActions.slice(0, 3).forEach((a, i) => {
      console.log(`  ${i + 1}. ${a.description}`);
    });
    console.log();

    console.log("=".repeat(60));
    console.log("  Demo complete!");
    console.log("=".repeat(60));
  } finally {
    await stagehand.close();
  }
}

main().catch((err) => {
  console.error("Demo failed:", err);
  process.exit(1);
});
