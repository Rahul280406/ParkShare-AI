import { expect, test } from "@playwright/test";
import { findSpace, login, newDriver, session, weekday } from "./helpers";

test("visitors can search, filter and use the map without an account", async ({ page }) => {
  await page.goto("/explore");
  await expect(page.getByText(/\d+ spaces? free near Koramangala 5th Block/)).toBeVisible();
  const cards = page.getByRole("region", { name: "Results" }).getByRole("article");
  const before = await cards.count();
  expect(before).toBeGreaterThan(3);
  await expect(page.locator(".pin, .cluster").first()).toBeVisible();
  await page.getByRole("button", { name: "Filters" }).click();
  await page.getByText("Covered parking only").click();
  await page.getByText("CCTV", { exact: true }).click();
  await page.getByRole("button", { name: "Show results" }).click();
  await expect.poll(() => cards.count()).toBeLessThan(before);
  // Choosing a pin opens its popup and highlights the card.
  await page.locator(".pin").first().click();
  await expect(page.locator(".maplibregl-popup")).toBeVisible();
  // Destination search with the keyboard
  await page.getByRole("combobox", { name: "Destination" }).click();
  await page.keyboard.type("whitefield");
  await page.keyboard.press("Enter");
  await expect(page.getByText(/free near Whitefield, ITPL/)).toBeVisible();
});

test("a denied location request explains what to do instead", async ({ page }) => {
  await page.goto("/explore");
  await page.getByRole("combobox", { name: "Destination" }).click();
  await page.getByRole("option", { name: "Use my current location" }).click();
  await expect(page.getByText(/Choose a place from the list|could not be found/)).toBeVisible();
});

test("recommendations explain themselves and follow the preference", async ({ page }) => {
  await login(page, "driver");
  await page.goto("/driver/recommended");
  await expect(page.getByText("Top recommendation")).toBeVisible();
  await expect(page.getByText("How the score adds up").first()).toBeVisible();
  const best = await page.getByRole("heading", { level: 2 }).first().innerText();
  await page.getByText("Lowest price", { exact: true }).click();
  await expect(page.getByText(/× 70% =/).first()).toBeVisible();
  await expect.poll(() => page.getByRole("heading", { level: 2 }).first().innerText()).not.toBe(best);
  await page.getByRole("button", { name: "Compare" }).nth(0).click();
  await page.getByRole("button", { name: "Compare", exact: true }).nth(0).click();
  await expect(page.getByRole("heading", { name: "Side by side" })).toBeVisible();
});

test("book, block a second driver, see the address, cancel, and free the slot", async ({ browser }) => {
  const date = weekday(15), title = "Covered bay near 5th Block";
  const { page } = await newDriver(browser);
  const { id } = await findSpace(page.request, title, date);
  await page.goto(`/spaces/${id}?date=${date}&start=10:00&end=12:30&vehicle=car`);
  await expect(page.getByText("₹100", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Continue to booking" }).click();
  await page.getByRole("button", { name: "Confirm booking" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "simulated" })).toBeVisible();
  await page.getByLabel("Number plate").fill("ka 05 mn 4321");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Confirm booking" }).click();
  await expect(page.getByText("Your parking is confirmed")).toBeVisible();
  await expect(page.getByText(/Demo address \d+, Koramangala/)).toBeVisible();
  const url = page.url().split("?")[0], bookingId = url.split("/").pop()!;

  // The second driver sees the time as booked, and the server refuses it too.
  const rival = await session(browser, "driver2");
  await rival.page.goto(`/spaces/${id}?date=${date}&start=12:00&end=13:00&vehicle=car`);
  await expect(rival.page.getByText(/already booked/)).toBeVisible();
  await expect(rival.page.getByRole("button", { name: "Continue to booking" })).toBeDisabled();
  const attempt = () => rival.api.post("/api/bookings", { data: { space_id: id, date, start: "12:00", end: "13:00", vehicle: "car", vehicle_number: "KA01ZZ0001", expected_total: 40 } });
  const refused = await attempt();
  expect(refused.status()).toBe(409);
  expect((await refused.json()).error.code).toBe("SLOT_TAKEN");
  expect((await rival.api.get(`/api/bookings/${bookingId}`)).status()).toBe(404);
  expect((await rival.api.post(`/api/bookings/${bookingId}/cancel`, { data: {} })).status()).toBe(404);

  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("dialog")).toContainText("₹100");
  await page.getByRole("button", { name: "Cancel booking" }).click();
  await expect(page.getByText("Refunded in full (simulated)")).toBeVisible();
  await expect(page.getByText("The exact address is shown only for a confirmed booking.")).toBeVisible();
  const retry = await attempt();
  expect(retry.status()).toBe(201);
  await rival.api.post(`/api/bookings/${(await retry.json()).id}/cancel`, { data: {} });
});

test("an owner approves a request and the driver is notified", async ({ page, browser }) => {
  const date = weekday(18);
  const driver = await session(browser, "driver3");
  const space = await findSpace(driver.api, "Quiet garage on 12th Main", date);
  const res = await driver.api.post("/api/bookings", { data: { space_id: space.id, date, start: "10:00", end: "12:00", vehicle: "car", vehicle_number: "KA03AP7777", expected_total: space.price_hourly * 2 } });
  expect(res.status(), await res.text()).toBe(201);
  const { id } = await res.json();
  expect((await (await driver.api.get(`/api/bookings/${id}`)).json()).status).toBe("pending");
  await login(page, "owner");
  await page.goto("/owner/requests");
  const row = page.locator("div.rounded-card", { hasText: "KA03AP7777" });
  await row.getByRole("button", { name: "Approve" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Approve" }).click();
  await expect(page.getByText("Booking confirmed")).toBeVisible();
  await driver.page.goto("/driver");
  await driver.page.getByRole("button", { name: /Notifications/ }).click();
  await expect(driver.page.getByText("Parking confirmed").first()).toBeVisible();
  await driver.page.goto(`/driver/bookings/${id}`);
  await expect(driver.page.getByRole("heading", { name: "Exact address" })).toBeVisible();
});

test("save a space, review a completed booking, change preferences", async ({ page }) => {
  await login(page, "driver");
  const { id } = await findSpace(page.request, "MG Road basement bay", weekday(9));
  await page.goto(`/spaces/${id}`);
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Saved to your list")).toBeVisible();
  await page.goto("/driver/saved");
  await expect(page.getByRole("heading", { name: "MG Road basement bay" })).toBeVisible();

  await page.goto("/driver/history?status=completed");
  const waiting = page.getByRole("button", { name: "Write a review" });
  const count = await waiting.count();
  expect(count).toBeGreaterThan(0);
  await waiting.first().click();
  await page.getByRole("button", { name: "Post review" }).click();
  await expect(page.getByText("Choose a rating from 1 to 5.")).toBeVisible();
  await page.getByText("5 out of 5").click({ force: true });
  await page.getByLabel("Comment").fill("Reviewed by the automated test.");
  await page.getByRole("button", { name: "Post review" }).click();
  await expect(page.getByText("Thank you for your review")).toBeVisible();
  await expect.poll(() => waiting.count()).toBe(count - 1);

  await page.goto("/driver/profile");
  await page.getByText("Nearest", { exact: true }).click();
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Profile saved")).toBeVisible();
  await page.goto("/driver/recommended");
  await expect(page.getByText(/× 60% =/).first()).toBeVisible();
});
