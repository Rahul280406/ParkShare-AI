import { expect, test } from "@playwright/test";
import { login, unique } from "./helpers";

test("registration checks the form, creates the account and signs in", async ({ page }) => {
  await page.goto("/register");
  await page.getByRole("button", { name: "Create account" }).last().click();
  await expect(page.getByText("Enter a valid email address.")).toBeVisible();
  await expect(page.getByText("Use at least 8 characters.")).toBeVisible();
  const email = `new-${unique()}@parkshare.test`;
  await page.getByLabel("Full name").fill("Nisha Verma");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("Parking2026");
  await page.getByRole("button", { name: "Create account" }).last().click();
  await expect(page.getByRole("heading", { name: "Hello, Nisha" })).toBeVisible();
  await page.getByRole("button", { name: "Log out" }).first().click();
  await page.waitForURL("/");
  await page.goto("/driver");
  await expect(page).toHaveURL(/\/login\?next=/);
  const again = await page.request.post("/api/auth/register", { data: { fullName: "Copy", email, password: "Parking2026", role: "driver" } });
  expect(again.status()).toBe(409);
});

test("a wrong password is refused and guessing is slowed down", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill("driver2@parkshare.test");
  await page.getByLabel("Password").fill("wrong-password1");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "not correct" })).toBeVisible();
  const email = `guess-${unique()}@parkshare.test`;
  const codes: number[] = [];
  for (let i = 0; i < 12; i++) codes.push((await page.request.post("/api/auth/login", {
    // Another visitor's address, so these guesses do not use up the login allowance of the other tests.
    headers: { "X-Forwarded-For": "203.0.113.9" }, data: { email, password: "x" },
  })).status());
  expect(codes.slice(0, 10)).toEqual(Array(10).fill(401));
  expect(codes[11]).toBe(429);
});

test("each role stays in its own area, on pages and in the API", async ({ page, request }) => {
  for (const [method, url] of [["get", "/api/bookings"], ["post", "/api/spaces"], ["get", "/api/notifications"], ["put", "/api/saved/00000000-0000-4000-8000-000000000000"]] as const) expect((await request[method](url)).status(), url).toBe(401);
  await login(page, "driver");
  for (const url of ["/owner", "/admin", "/admin/users"]) { await page.goto(url); await expect(page).toHaveURL(/\/driver$/); }
  const api = page.request, id = "00000000-0000-4000-8000-000000000000";
  expect((await api.post("/api/spaces", { data: {} })).status()).toBe(403);
  expect((await api.patch(`/api/admin/users/${id}`, { data: { status: "suspended" } })).status()).toBe(403);
  expect((await api.patch(`/api/admin/spaces/${id}`, { data: { status: "suspended" } })).status()).toBe(403);
});

test("requests from another website are refused, and headers are set", async ({ page }) => {
  await login(page, "driver");
  const res = await page.request.patch("/api/profile", { data: { full_name: "Hacked" }, headers: { Origin: "https://evil.example" } });
  expect(res.status()).toBe(403);
  const cookie = (await page.context().cookies()).find((c) => c.name === "parkshare_session")!;
  expect(cookie).toMatchObject({ httpOnly: true, sameSite: "Lax", secure: true });
  const headers = (await page.request.get("/")).headers();
  expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(headers["x-content-type-options"]).toBe("nosniff");
});
