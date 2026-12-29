import { expect, type APIRequestContext, type Browser, type Page } from "@playwright/test";

export const PASSWORD = "ParkShare123";
export const unique = () => `${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`;

export async function login(page: Page, who: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(`${who}@parkshare.test`);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Log in" }).click();
  await page.waitForURL(/\/(driver|owner|admin)$/);
}
/** A signed-in API session in its own browser context. */
export async function session(browser: Browser, who: string): Promise<{ api: APIRequestContext; page: Page }> {
  const context = await browser.newContext();
  const res = await context.request.post("/api/auth/login", { data: { email: `${who}@parkshare.test`, password: PASSWORD } });
  expect(res.ok()).toBe(true);
  return { api: context.request, page: await context.newPage() };
}
/** YYYY-MM-DD in India, some days ahead, moved forward to a weekday. */
export function weekday(daysAhead: number) {
  const d = new Date(Date.now() + 5.5 * 3600e3 + daysAhead * 86400e3);
  while ([0, 6].includes(d.getUTCDay())) d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}
export const KORAMANGALA = { lat: 12.9345, lng: 77.6197, vehicle: "car", maxDistance: 5 };
export async function findSpace(api: APIRequestContext, title: string, date: string, start = "10:00", end = "12:00", near = KORAMANGALA) {
  const res = await api.post("/api/search", { data: { ...near, maxDistance: 25, date, start, end } });
  expect(res.status(), await res.text()).toBe(200);
  const space = (await res.json()).spaces.find((s: { title: string }) => s.title === title);
  expect(space, `${title} should be in the results`).toBeTruthy();
  return space as { id: string; price_hourly: number; lat: number; lng: number; is_available: boolean };
}
/** A brand-new driver, with no earlier bookings that would unlock addresses. */
export async function newDriver(browser: Browser) {
  const context = await browser.newContext();
  const email = `driver-${unique()}@parkshare.test`;
  const res = await context.request.post("/api/auth/register", { data: { fullName: "Fresh Driver", email, password: PASSWORD, role: "driver" } });
  expect(res.ok()).toBe(true);
  return { api: context.request, page: await context.newPage(), email };
}
