import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";

const OUT = "../docs/screenshots";
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox"]
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const shot = (name) => page.screenshot({ path: `${OUT}/${name}.png` });

page.on("console", (m) => m.type() === "error" && console.log("CONSOLE ERROR:", m.text()));
page.on("pageerror", (e) => console.log("PAGE ERROR:", e.message));

// 1. Login page
await page.goto("http://localhost:5173/login");
await page.waitForTimeout(1200);
await shot("01-login");

// 2. Login as demo user → events dashboard
await page.fill("#email", "demo@example.com");
await page.fill("#password", "Demo@12345");
await page.click("button[type=submit]");
await page.waitForSelector("text=What's", { timeout: 8000 });
await page.waitForTimeout(1200);
await shot("02-events-dashboard");

// 3. Search + category filter
await page.fill("#search", "neon");
await page.waitForTimeout(900);
await shot("03-search");
await page.fill("#search", "");
await page.click("text=conference");
await page.waitForTimeout(900);
await shot("04-category-filter");
await page.click("text=All");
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
await page.click("text=My Bookings");
await page.waitForTimeout(1200);
await shot("07-my-bookings");

// 6. Admin console
await page.click("text=Log out");
await page.waitForTimeout(600);
await page.goto("http://localhost:5173/login");
await page.fill("#email", "admin@example.com");
await page.fill("#password", "Admin@12345");
await page.click("button[type=submit]");
await page.waitForSelector("text=What's", { timeout: 8000 });
await page.click("text=Admin");
await page.waitForTimeout(1200);
await shot("08-admin-console");

// 7. Admin add-event form
await page.click("button:has-text('+ Add event')");
await page.waitForTimeout(500);
await shot("09-admin-add-event");

// 8. Mobile view
await page.keyboard.press("Escape");
await page.setViewportSize({ width: 390, height: 844 });
await page.goto("http://localhost:5173/events");
await page.waitForTimeout(1200);
await shot("10-mobile-events");

await browser.close();
console.log("Screenshots done.");
