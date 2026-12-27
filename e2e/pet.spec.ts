import { expect, test, type Page } from "@playwright/test";

/** The creature on the ring, which nobody has until they ask for it. On the made-up server: npm run e2e:app. */
test.skip(process.env.E2E_FIXTURES !== "1", "Needs the fixture server: npm run e2e:app");

const MONDAY = "at=2026-05-11T09:21";
const pet = (page: Page) => page.locator(".pet");
const get = async (page: Page) => {
  await page.goto(`/settings?${MONDAY}`);
  await page.getByRole("switch", { name: "Ring pet" }).check();
  await expect(page.getByRole("radio", { name: "Bunny" })).toBeChecked();
};
const place = async (page: Page) => { const box = (await pet(page).boundingBox())!; return { x: box.x + box.width / 2, y: box.y + box.height / 2 }; };
/** How far round the ring it is, in degrees, and how far out as a share of the ring's own radius. */
const onRing = async (page: Page) => {
  const [at, dial] = [await place(page), (await page.locator(".dial").boundingBox())!];
  const [x, y] = [at.x - dial.x - dial.width / 2, dial.y + dial.height / 2 - at.y];
  return { angle: (Math.atan2(x, y) * 180) / Math.PI, out: Math.hypot(x, y) / (dial.width / 2) };
};

test("it's off until someone turns it on, and gone when they turn it off", async ({ page }) => {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  await page.goto(`/today?${MONDAY}`);
  await expect(page.locator(".focus")).toContainText("English");
  await expect(pet(page)).toHaveCount(0);
  await get(page);
  await page.getByRole("radio", { name: "Cat" }).check();
  await page.getByLabel("Its name").fill("Mochi");
  await page.keyboard.press("Enter");
  await page.reload();
  await expect(page.getByRole("radio", { name: "Cat" })).toBeChecked();
  await expect(page.getByLabel("Its name")).toHaveValue("Mochi");

  await page.goto("/today");
  await expect(page.getByRole("button", { name: "Mochi, reading. Pat" })).toBeVisible();
  await expect(page.locator(".pet__canvas")).toHaveCount(1);
  await page.goto("/settings");
  await page.getByRole("switch", { name: "Ring pet" }).uncheck();
  await expect(page.getByLabel("Its name")).toHaveCount(0);
  await page.goto("/today");
  await expect(page.locator(".focus")).toContainText("English");
  await expect(pet(page)).toHaveCount(0);
  expect(problems).toEqual([]);
});

test("it can be patted, carried off and thrown, and finds its own way home", async ({ page }) => {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  await get(page);
  await page.goto("/today");
  await expect(page.locator(".pet__canvas")).toHaveCount(1);
  await expect.poll(async () => Math.round((await onRing(page)).angle), { timeout: 12_000 }).toBe(-25); // the other side from the time
  await pet(page).click();
  await pet(page).focus();
  await page.keyboard.press("Enter");

  const from = await place(page);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + 40, from.y - 70, { steps: 6 });
  await expect(pet(page)).toHaveAttribute("data-held", "");
  await expect.poll(async () => (await place(page)).y).toBeLessThan(from.y - 30);
  expect(await page.locator(".dial").getAttribute("data-dragging")).toBeNull(); // the ring hasn't gone with it
  await expect(page.locator(".focus")).toContainText("English");
  for (let i = 1; i <= 7; i++) { await page.mouse.move(from.x + 40 + i * 30, from.y - 70); await page.waitForTimeout(12); }
  await page.mouse.up();
  await expect(pet(page)).not.toHaveAttribute("data-held", "");
  await expect.poll(async () => Math.round((await onRing(page)).angle), { timeout: 20_000 }).toBe(-25);
  expect((await onRing(page)).out).toBeLessThan(1.2);
  expect(problems).toEqual([]);
});

test("it follows the day", async ({ page }) => {
  await get(page);
  for (const [time, says] of [["2026-05-11T22:30", "asleep"], ["2026-05-11T13:30", "having lunch"], ["2026-05-11T14:10", "eating honey"], ["2026-05-16T11:00", "taking it easy"]]) {
    await page.goto(`/today?at=${time}`);
    await expect(page.getByRole("button", { name: `Your ring pet, ${says}. Pat` })).toBeVisible();
  }
});

test("search can fetch one", async ({ page }) => {
  await page.goto(`/week?${MONDAY}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Week B");
  await page.keyboard.press("/");
  await page.getByRole("combobox", { name: "Search" }).fill("pet");
  await page.getByRole("option", { name: /Get a ring pet/ }).click();
  await expect(page).toHaveURL(/\/today/);
  await expect(pet(page)).toBeVisible();
});

test("with reduced motion it keeps still", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await get(page);
  await page.goto("/today");
  await expect(page.locator(".pet__canvas")).toHaveCount(1);
  const picture = () => page.locator(".pet__canvas").evaluate((el) => (el as HTMLCanvasElement).toDataURL());
  const before = await picture();
  await page.waitForTimeout(1500);
  expect(await picture()).toBe(before);
  expect(before.length).toBeGreaterThan(3000); // and it is there
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test("there's room for it above the ring, and the day hasn't moved down", async ({ page }) => {
    await page.goto(`/today?${MONDAY}`);
    const row = page.locator(".day__row").first();
    await expect(row).toBeVisible();
    const before = (await row.boundingBox())!.y;
    await get(page);
    await page.goto("/today");
    await expect(page.locator(".pet__canvas")).toHaveCount(1);
    expect(Math.abs((await row.boundingBox())!.y - before)).toBeLessThan(3);
    const words = (await page.locator(".today__head p").boundingBox())!;
    await page.waitForTimeout(2500);
    expect((await place(page)).y).toBeGreaterThan(words.y + words.height);
  });
});
