import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { findSpace, session, weekday } from "./helpers";

const PAGES = {
  anon: ["/", "/about", "/how-it-works", "/explore", "/contact", "/login", "/register"],
  driver: ["/driver", "/driver/find", "/driver/map", "/driver/recommended", "/driver/bookings", "/driver/history", "/driver/saved", "/driver/profile"],
  owner: ["/owner", "/owner/spaces", "/owner/spaces/new", "/owner/availability", "/owner/requests", "/owner/bookings", "/owner/earnings", "/owner/reviews", "/owner/profile"],
  admin: ["/admin", "/admin/users", "/admin/spaces", "/admin/bookings", "/admin/verification", "/admin/reports"],
};
for (const [role, paths] of Object.entries(PAGES)) {
  test(`${role} pages: one heading, no errors, no sideways scrolling, accessible`, async ({ browser, page: anon }) => {
    test.setTimeout(120_000);
    const page = role === "anon" ? anon : (await session(browser, role)).page;
    const errors: string[] = [], problems: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const all = role === "anon" ? [...paths, `/spaces/${(await findSpace(page.request, "MG Road basement bay", weekday(9))).id}`] : paths;
    for (const path of all) {
      for (const width of [1360, 820, 375]) {
        await page.setViewportSize({ width, height: 860 });
        if (width === 1360) { expect((await page.goto(path))?.status(), path).toBe(200); await page.waitForTimeout(700); }
        await expect(page.locator("h1"), path).toHaveCount(1);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        if (overflow > 0) problems.push(`${path} scrolls sideways by ${overflow}px at ${width}px`);
      }
      await page.addStyleTag({ content: "*{animation:none!important;transition:none!important}" });
      await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 600) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 30)); } scrollTo(0, 0); });
      await page.waitForTimeout(500);
      const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).exclude(".maplibregl-map").analyze();
      problems.push(...violations.map((v) => `${path}: ${v.id} ${v.nodes.slice(0, 3).map((n) => n.target + " " + (n.any[0]?.message ?? "")).join(" | ")}`));
    }
    expect(errors).toEqual([]);
    expect(problems).toEqual([]);
  });
}
