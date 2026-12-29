import { expect, test } from "@playwright/test";
import { findSpace, login, newDriver, weekday } from "./helpers";

test("verify an owner", async ({ page }) => {
  await login(page, "admin");
  await page.goto("/admin/verification");
  await expect(page.getByText("property tax receipt")).toBeVisible();
  await page.getByRole("button", { name: "Approve" }).click();
  await page.getByRole("button", { name: "Verify owner" }).click();
  await expect(page.getByText("No requests waiting")).toBeVisible();
});

test("a visitor's message reaches the administrator, who resolves it", async ({ page, browser }) => {
  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto("/contact");
  await visitor.getByLabel("Subject").fill("Question from a test");
  await visitor.getByLabel("Message").fill("Can I share two bays with one account?");
  await visitor.getByRole("button", { name: "Send message" }).click();
  await expect(visitor.getByText("Add your email so we can reply.").first()).toBeVisible();
  await visitor.getByLabel("Email").fill("visitor2@parkshare.test");
  await visitor.getByRole("button", { name: "Send message" }).click();
  await expect(visitor.getByText("Message sent")).toBeVisible();
  await login(page, "admin");
  await page.goto("/admin/reports");
  const card = page.locator("div.rounded-card", { hasText: "Question from a test" });
  await card.getByRole("button", { name: "Resolve" }).click();
  await page.getByLabel(/Note/).fill("Yes, add each bay as its own space.");
  await page.getByRole("dialog").getByRole("button", { name: "Resolve" }).click();
  await expect(page.getByText("Report resolved")).toBeVisible();
});

test("suspend and restore a listing, then a member", async ({ page, browser }) => {
  const driver = await newDriver(browser);
  const title = "Domlur flyover bay", space = await findSpace(driver.api, title, weekday(10));
  await login(page, "admin");
  await page.goto("/admin/spaces");
  await page.getByRole("searchbox").fill(title);
  await page.getByRole("button", { name: "Suspend" }).click();
  await page.getByRole("button", { name: "Suspend listing" }).click();
  await expect(page.getByText("Write a short reason")).toBeVisible();
  await page.getByLabel("Reason").fill("Checking a report");
  await page.getByRole("button", { name: "Suspend listing" }).click();
  await expect(page.getByRole("button", { name: "Restore" })).toBeVisible();
  expect((await driver.api.get(`/api/spaces/${space.id}`)).status()).toBe(404);
  await page.getByRole("button", { name: "Restore" }).click();
  await page.getByRole("button", { name: "Restore listing" }).click();
  await expect(page.getByRole("button", { name: "Suspend" })).toBeVisible();

  await page.goto("/admin/users");
  await page.getByRole("searchbox").fill(driver.email);
  await page.getByRole("button", { name: "Suspend" }).click();
  await page.getByLabel("Reason").fill("Suspicious bookings");
  await page.getByRole("button", { name: "Suspend account" }).click();
  await expect(page.getByRole("button", { name: "Reactivate" })).toBeVisible();
  expect((await driver.api.get("/api/bookings")).status()).toBe(401); // the open session stops working at once
  expect((await driver.api.post("/api/auth/login", { data: { email: driver.email, password: "ParkShare123" } })).status()).toBe(403);
  await page.getByRole("button", { name: "Reactivate" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Reactivate" }).click();
  await expect(page.getByRole("button", { name: "Suspend" })).toBeVisible();
});
