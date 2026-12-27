import { expect, test, type Page } from "@playwright/test";

/** The small surprises, and playing them from Admin. On the made-up server: npm run e2e:app. */
test.skip(process.env.E2E_FIXTURES !== "1", "Needs the fixture server: npm run e2e:app");

const watch = (page: Page) => {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") problems.push(message.text()); });
  return problems;
};
const admin = async (page: Page) => {
  await page.goto("/admin/surprises?fixture=admin");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Surprises");
};
const play = (page: Page, name: string) => page.getByRole("button", { name: `Play ${name}`, exact: true }).click();
const bar = (page: Page) => page.getByRole("region", { name: "Playing a surprise" });

test("an admin can play every one of them, and nothing goes wrong", async ({ page }) => {
  test.setTimeout(90_000);
  const problems = watch(page);
  await admin(page);
  const names = await page.locator(".scenes__row .font-medium").allTextContents();
  const scenes = names.filter((n) => n !== "Play");
  expect(scenes.length).toBeGreaterThanOrEqual(19);
  await play(page, scenes[0]);
  for (const [i, name] of scenes.entries()) {
    await expect(bar(page).locator("p").first()).toHaveText(name);
    await expect(page.locator("h1").first()).toBeVisible();
    await page.waitForTimeout(1300);
    if (i < scenes.length - 1) await bar(page).getByRole("button", { name: /^Next/ }).click();
  }
  await bar(page).getByRole("button", { name: "Stop" }).click();
  await expect(page).toHaveURL(/\/admin\/surprises$/);
  await expect(bar(page)).toHaveCount(0);
  expect(problems).toEqual([]);
});

test("playing one changes nothing that's real", async ({ page }) => {
  await page.goto("/tasks?fixture=admin");
  await expect(page.locator(".task").first()).toBeVisible();
  const mine = await page.locator(".task__title").allTextContents();
  const saved = () => page.evaluate(() => localStorage.getItem("synchron:1"));
  await admin(page);
  const before = JSON.parse((await saved())!).base;

  await play(page, "Finishing a task");
  await expect(page.getByText("Read chapters 4 and 5")).toBeVisible();
  await expect(page.getByText("Task done")).toBeVisible();
  await page.getByRole("checkbox", { name: "Done: Excursion form" }).check();
  // Every page the scene covers is pretend, and the rest ends it.
  await page.locator('.side a[href="/today"]').first().click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Monday");
  await page.locator('.side a[href="/settings"]').click();
  await expect(bar(page)).toHaveCount(0);

  await page.locator('.side a[href="/tasks"]').click();
  await expect(page.locator(".task__title")).toHaveText(mine);
  const after = JSON.parse((await saved())!);
  expect(after.base.tasks).toEqual(before.tasks);
  expect(after.base.user).toEqual(before.user);
  expect(after.outbox).toEqual([]);
  expect(await page.evaluate(() => ["synchron:first-day", "synchron:bee"].map((k) => localStorage.getItem(k)))).toEqual([null, null]);
});

test("only admins can get to them", async ({ page }) => {
  await page.goto("/admin/surprises");
  await expect(page.getByText("This part isn’t for you")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Play/ })).toHaveCount(0);
});

test("pi, at 3:14 and fifteen seconds in Maths", async ({ page }) => {
  // Friday of a week B, period 5.
  await page.goto("/today?at=2026-05-15T15:14:10");
  await expect(page.locator(".focus__above")).toHaveText("Mathematics");
  await expect(page.locator(".pi")).toHaveText("3.14159", { timeout: 9000 });
  await expect(page.locator(".focus .sr-only")).toContainText("left"); // still says how long to a screen reader
  await expect(page.locator(".pi")).toHaveCount(0, { timeout: 6000 });
  await expect(page.locator("[data-countdown]")).toHaveText(/^5:4\d$/);
});

test("the colour runs from one class to the next at the bell", async ({ page }) => {
  await page.goto("/today?at=2026-05-11T09:54:56");
  const [english, maths] = ["English", "Mathematics"].map((t) => page.locator(".day__row", { hasText: t }).first());
  await expect(english).toHaveAttribute("data-state", "now");
  await expect(maths).toHaveAttribute("data-state", "next", { timeout: 9000 });
  await expect(maths.locator('.day__fill[data-flow="in"]')).toHaveCount(1);
  await expect(english.locator(".day__fill")).toHaveCount(0);
  await expect(page.locator('[aria-current="time"]')).toHaveCount(0);
});

test("changing week turns over what's different and leaves the rest alone", async ({ page }) => {
  await page.goto("/week?at=2026-05-11T09:21");
  const sport = page.locator(".week__block", { hasText: "Sport" });
  await expect(sport).toHaveCount(1);
  await sport.evaluate((el) => { (el as HTMLElement & { same?: boolean }).same = true; });
  await page.getByRole("radio", { name: "Week A" }).check();
  await expect(page.locator('[data-flip="in"]').first()).toBeAttached();
  await expect(sport).toHaveCount(1);
  expect(await sport.evaluate((el) => (el as HTMLElement & { same?: boolean }).same)).toBe(true);
  await expect(page.locator('[data-flip="out"]')).toHaveCount(0);
  await expect(page.locator(".week__block")).toHaveCount(25);
});

test("typing the word doesn't set off the shortcuts in it", async ({ page }) => {
  await page.goto("/week?at=2026-05-11T09:21");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Week B");
  await page.keyboard.type("synchron", { delay: 60 });
  await page.waitForTimeout(500);
  await expect(page).toHaveURL(/\/week/);
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await page.keyboard.press("s");
  await expect(page).toHaveURL(/\/settings/);
});

test("the theme changes from Settings, with or without the spread", async ({ page }) => {
  const problems = watch(page);
  await page.goto("/settings");
  await page.getByRole("radio", { name: "Light" }).check();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.locator("html")).not.toHaveAttribute("data-spreading", "");
  await page.getByRole("radio", { name: "Dark" }).check();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(problems).toEqual([]);
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  const pull = async (page: Page, from: { x: number; y: number }, by: number) => {
    const touch = await page.context().newCDPSession(page);
    const send = (type: string, y?: number) => touch.send("Input.dispatchTouchEvent", { type: type as "touchStart", touchPoints: y === undefined ? [] : [{ x: from.x, y }] });
    await send("touchStart", from.y);
    for (let i = 1; i <= 12; i++) { await send("touchMove", from.y + (by * i) / 12); await page.waitForTimeout(16); }
    return () => send("touchEnd");
  };

  test("pulling Today down refreshes it, and a small pull doesn't", async ({ page }) => {
    await page.goto("/today?at=2026-05-11T09:21");
    const title = page.getByRole("heading", { level: 1 });
    await expect(title).toHaveText("Monday");
    const words = page.locator(".today__pull");
    const rest = (await title.boundingBox())!.y;
    let letGo = await pull(page, { x: 90, y: 60 }, 60);
    await expect(words).toHaveText("Pull to refresh");
    await letGo();
    await expect.poll(async () => Math.round((await title.boundingBox())!.y)).toBe(Math.round(rest));
    letGo = await pull(page, { x: 90, y: 60 }, 170);
    await expect(words).toHaveText("Let go to refresh");
    await letGo();
    await expect(words).toHaveText("Up to date");
    await expect.poll(async () => Math.round((await title.boundingBox())!.y)).toBe(Math.round(rest));
  });

  test("the ring can still be dragged without pulling the page", async ({ page }) => {
    await page.goto("/today?at=2026-05-11T09:21");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Monday");
    const box = (await page.locator(".dial").boundingBox())!;
    const letGo = await pull(page, { x: box.x + box.width * 0.94, y: box.y + box.height * 0.45 }, 90);
    await expect(page.locator(".dial")).toHaveAttribute("data-dragging", "");
    expect(await page.locator(".today").evaluate((el) => (el as HTMLElement).style.transform)).toBe("");
    await letGo();
  });

  test("the bar is out of the way of the tabs", async ({ page }) => {
    await admin(page);
    await play(page, "The honeycomb");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Monday");
    const [b, tabs] = [(await bar(page).boundingBox())!, (await page.locator(".tabs").boundingBox())!];
    expect(b.y + b.height).toBeLessThan(tabs.y);
    expect(b.x).toBeGreaterThanOrEqual(0);
    expect(b.x + b.width).toBeLessThanOrEqual(390);
  });
});

test("with reduced motion nothing's thrown about", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/today?at=2026-05-15T15:14:12");
  await expect(page.locator(".focus__above")).toHaveText("Mathematics");
  await page.waitForTimeout(4500);
  await expect(page.locator(".pi")).toHaveCount(0);
  await expect(page.locator("[data-countdown]")).toBeVisible();
  await page.goto("/week");
  await page.getByRole("radio", { name: "Week A" }).check();
  await expect(page.locator("[data-flip]")).toHaveCount(0);
});
