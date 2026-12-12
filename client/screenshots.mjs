// Refreshes docs/screenshots. Needs the API (seeded) and the SPA running:
//   BASE_URL     where the SPA is served   (default http://localhost:5173)
//   CHROME_PATH  a Chrome/Chromium binary  (default: the usual path for this OS)
// e.g. CHROME_PATH="C:/Program Files/Google/Chrome/Application/chrome.exe" node screenshots.mjs
import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";

const OUT = "../docs/screenshots";
mkdirSync(OUT, { recursive: true });

const BASE = process.env.BASE_URL ?? "http://localhost:5173";
const DEFAULT_CHROME = {
  win32: "C:/Program Files/Google/Chrome/Application/chrome.exe",
  darwin: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
}[process.platform] ?? "/usr/bin/google-chrome";

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH ?? DEFAULT_CHROME,
  args: ["--no-sandbox"]
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const shot = (name) => page.screenshot({ path: `${OUT}/${name}.png` });

page.on("console", (m) => m.type() === "error" && console.log("CONSOLE ERROR:", m.text()));
page.on("pageerror", (e) => console.log("PAGE ERROR:", e.message));

// 1. Login page
await page.goto(`${BASE}/login`);
await page.waitForTimeout(1200);
await shot("01-login");

// 2. Login as demo user → events dashboard
await page.fill("#email", "demo@example.com");
await page.fill("#password", "Demo@12345");
await page.click("button[type=submit]");
await page.waitForURL(/\/events/, { timeout: 8000 });
await page.waitForTimeout(1500);
await shot("02-events-dashboard");

// 3. Search + category filter
await page.fill("#search", "neon");
await page.waitForTimeout(900);
await shot("03-search");
await page.fill("#search", "");
await page.getByRole("button", { name: /conference/i }).click();
await page.waitForTimeout(900);
await shot("04-category-filter");
await page.getByRole("button", { name: /^all/i }).click();
await page.waitForTimeout(700);

// 4. Booking modal
await page.click("article:has-text('Neon Nights') button:has-text('Book tickets')");
await page.waitForSelector("[data-testid=total-price]");
await page.click("button[aria-label='Increase tickets']");
await page.click("button[aria-label='Increase tickets']");
await page.waitForTimeout(400);
await shot("05-booking-modal");
await page.click("button:has-text('Confirm booking')");
await page.waitForTimeout(1200);
await shot("06-booking-confirmed");

// 5. My bookings
await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "My Bookings" }).click();
await page.waitForTimeout(1200);
await shot("07-my-bookings");

// 6. Admin console
await page.getByRole("button", { name: "Log out" }).click();
await page.waitForURL(/\/login/);
await page.waitForTimeout(600);
await page.fill("#email", "admin@example.com");
await page.fill("#password", "Admin@12345");
await page.click("button[type=submit]");
// Signing in returns to the page we logged out from (My Bookings), so just wait to leave /login.
await page.waitForURL((url) => !url.pathname.startsWith("/login"), { timeout: 8000 });
await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Admin" }).click();
await page.waitForTimeout(1200);
await shot("08-admin-console");

// 7. Admin add-event form
await page.click("button:has-text('+ Add event')");
await page.waitForTimeout(500);
await shot("09-admin-add-event");

// 8. Mobile view
await page.keyboard.press("Escape");
await page.setViewportSize({ width: 390, height: 844 });
await page.goto(`${BASE}/events`);
await page.waitForTimeout(1200);
await shot("10-mobile-events");

await browser.close();
console.log("Screenshots done.");
