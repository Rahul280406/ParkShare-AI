import { expect, test } from "@playwright/test";
import sharp from "sharp";
import { findSpace, login, session, unique, weekday } from "./helpers";

test("an owner creates, edits, hides and deletes a listing with a photo", async ({ page, browser }) => {
  const title = `Test bay ${unique()}`;
  await login(page, "owner");
  await page.goto("/owner/spaces/new");
  await page.getByRole("button", { name: "Publish space" }).click();
  await expect(page.getByText("The title needs at least 5 characters.")).toBeVisible();

  await page.getByLabel("Title").fill(title);
  await page.getByLabel("Description").fill("A tidy covered bay used by the automated tests.");
  await page.getByText("Covered parking", { exact: true }).click();
  await page.getByLabel("Full address").fill("77 Hidden Street, Domlur, Bengaluru 560071");
  await page.getByLabel("Locality").fill("Domlur");
  await page.getByLabel("Find it on the map").fill("Domlur");
  await page.getByRole("option", { name: /Domlur/ }).first().click();
  await expect(page.getByLabel("Latitude")).toHaveValue("12.961");
  // Tapping the map moves the marker to an exact point.
  const map = page.getByRole("region", { name: "Tap to place your parking space" });
  await expect(page.locator(".dest")).toBeVisible();
  await page.waitForTimeout(800);
  await map.click({ position: { x: 300, y: 120 } });
  await expect(page.getByLabel("Latitude")).not.toHaveValue("12.961");
  const exactLat = await page.getByLabel("Latitude").inputValue();

  // A photo that carries a GPS position, as phone photos do.
  const photo = await sharp({ create: { width: 900, height: 600, channels: 3, background: "#7aa38c" } })
    .withExif({ IFD0: { Copyright: "secret-owner" }, IFD3: { GPSLatitudeRef: "N", GPSLatitude: "12/1 57/1 0/1" } }).jpeg().toBuffer();
  expect((await sharp(photo).metadata()).exif).toBeTruthy();
  await page.locator("input[type=file]").setInputFiles([{ name: "bay.jpg", mimeType: "image/jpeg", buffer: photo }]);
  await page.getByLabel("Price per hour").fill("45");
  await page.getByLabel("Price per day").fill("30");
  await page.getByRole("button", { name: "Publish space" }).click();
  await expect(page.getByText("The daily price cannot be lower than the hourly price.")).toBeVisible();
  await page.getByLabel("Price per day").fill("300");
  await page.getByRole("button", { name: "Publish space" }).click();
  await page.waitForURL("/owner/spaces");
  const card = page.locator("div", { has: page.getByRole("heading", { name: title }) }).filter({ has: page.getByRole("switch") }).last();
  await expect(page.getByRole("heading", { name: title })).toBeVisible();

  // Drivers find it, see a rounded position and no address, and the photo has no hidden data.
  const driver = await session(browser, "driver");
  const found = await findSpace(driver.api, title, weekday(8));
  expect(found.is_available).toBe(true);
  expect(String(found.lat).length).toBeLessThanOrEqual(6);
  expect(found.lat).not.toBe(Number(exactLat));
  const details = await driver.api.get(`/api/spaces/${found.id}`);
  const text = await details.text();
  expect(text).not.toContain("Hidden Street");
  const path = JSON.parse(text).photos[0].path;
  const image = await driver.api.get(`/api/uploads/${path}`);
  expect(image.headers()["content-type"]).toBe("image/webp");
  expect((await sharp(await image.body()).metadata()).exif).toBeUndefined();
  expect((await driver.api.get("/api/uploads/..%2f..%2fpackage.json")).status()).toBe(404);

  // A text file that pretends to be a photo is refused.
  const fake = await page.request.post(`/api/spaces/${found.id}/photos`, { multipart: { photo: { name: "x.png", mimeType: "image/png", buffer: Buffer.from("<script>alert(1)</script>") } } });
  expect(fake.status()).toBe(400);
  // Another owner cannot touch it.
  const other = await session(browser, "owner3");
  expect((await other.api.patch(`/api/spaces/${found.id}/status`, { data: { status: "inactive" } })).status()).toBe(404);
  expect((await other.api.delete(`/api/spaces/${found.id}`)).status()).toBe(404);

  // Edit
  await page.goto(`/owner/spaces/${found.id}`);
  await expect(page.getByLabel("Full address")).toHaveValue(/Hidden Street/);
  await page.getByLabel("Price per hour").fill("50");
  await page.getByRole("button", { name: "Save changes" }).click();
  await page.waitForURL("/owner/spaces");
  expect((await findSpace(driver.api, title, weekday(8))).price_hourly).toBe(50);

  // Hide, then delete
  await card.getByRole("switch").click();
  await expect(page.getByText("Hidden from search")).toBeVisible();
  expect((await driver.api.get(`/api/spaces/${found.id}`)).status()).toBe(404);
  await card.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("button", { name: "Delete space" }).click();
  await expect(page.getByRole("heading", { name: title })).toHaveCount(0);
});

test("opening hours can be changed for one space", async ({ page }) => {
  await login(page, "owner");
  await page.goto("/owner/availability");
  await page.getByRole("checkbox", { name: "Sunday" }).setChecked(false);
  await page.getByRole("button", { name: "Save hours" }).click();
  await expect(page.getByText("Opening hours saved")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("checkbox", { name: "Sunday" })).not.toBeChecked();
});
