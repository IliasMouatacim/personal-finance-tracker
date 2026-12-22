import { readFile } from "node:fs/promises";
import {
  addEntry,
  expect,
  expectAccessible,
  PASSWORD,
  signUp,
  test,
} from "./fixtures";

test("signing up, in and out", async ({ page }) => {
  await page.goto("/account");
  await expect(page).toHaveURL("/login?next=%2Faccount");

  await page.goto("/register");
  await page.getByLabel("Email Address").fill("someone@example.com");
  await page.getByLabel(/^Password/).fill(PASSWORD);
  await page.getByLabel("Confirm Password").fill("mismatch");
  await page.getByRole("button", { name: "Create Account" }).click();
  await expect(page.getByText("Passwords don't match.")).toBeVisible();

  const email = await signUp(page);
  await page.reload();
  await expect(page.getByText("No transactions to show.")).toBeVisible();
  // The session is out of reach of scripts.
  expect(await page.evaluate(() => document.cookie + localStorage.token)).toBe(
    "undefined",
  );

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL("/login");
  await page.goto("/account");
  await page.getByLabel("Email Address").fill(email);
  await page.getByLabel("Password").fill("not the password");
  await page.getByRole("button", { name: "Sign In" }).click();
  await expect(
    page.getByText("That email and password do not match."),
  ).toBeVisible();
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign In" }).click();
  await expect(page).toHaveURL("/account");
});

test("a session that ended elsewhere leads back to sign-in, without a loop", async ({
  page,
  context,
}) => {
  await context.addCookies([
    {
      name: "__Host-session",
      value: "stale",
      domain: "localhost",
      path: "/",
      secure: true,
    },
  ]);
  await page.goto("/dashboard");
  await expect(page).toHaveURL("/login?next=%2Fdashboard");
  await expect(
    page.getByRole("heading", { name: "Welcome back." }),
  ).toBeVisible();
});

test("entries can be added, edited and deleted, and the totals follow", async ({
  page,
}) => {
  await signUp(page);
  await addEntry(page, {
    amount: "1000",
    description: "Pay",
    category: "Salary",
    income: true,
  });
  await addEntry(page, {
    amount: "0.10",
    description: "Mint",
    category: "Food",
  });
  await addEntry(page, {
    amount: "0.20",
    description: "Gum",
    category: "Food",
  });
  const balance = page.locator(".stat-value").first();
  await expect(balance).toHaveText("$999.70");
  await expect(page.getByText("Food · $0.30")).toBeVisible();

  await page.getByRole("button", { name: "Edit Gum" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel("Amount ($)")).toHaveValue("0.20");
  await dialog.getByLabel("Amount ($)").fill("1500.20");
  await dialog.getByRole("button", { name: "Save changes" }).click();
  await expect(dialog).toBeHidden();
  await expect(balance).toHaveText("-$500.30");

  await page.getByRole("button", { name: "Delete Gum" }).click();
  await page.getByRole("button", { name: "Cancel" }).click();
  await page.getByRole("button", { name: "Delete Gum" }).click();
  await page.getByRole("button", { name: "Confirm delete" }).click();
  await expect(balance).toHaveText("$999.90");
});

test("entries can be searched, filtered, paged and downloaded", async ({
  page,
}) => {
  await signUp(page);
  await addEntry(page, {
    amount: "12",
    description: "=Lunch",
    category: "Food",
  });
  await page.evaluate(async () => {
    for (let i = 1; i <= 26; i++) {
      const res = await fetch("/api/v1/transactions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "t",
        },
        body: JSON.stringify({
          description: `Ride ${i}`,
          amountCents: 100,
          type: "expense",
          category: "Transport",
          date: "2025-02-01",
        }),
      });
      if (!res.ok) throw new Error(String(res.status));
    }
  });
  await page.reload();
  const rows = page.locator(".transaction-row");
  await expect(page.getByText("27 records")).toBeVisible();
  await expect(rows).toHaveCount(10);
  await page.getByRole("button", { name: "Older" }).click();
  await expect(page.getByText("Page 2 of 3")).toBeVisible();
  await page.getByRole("button", { name: "Older" }).click();
  await expect(rows).toHaveCount(7);
  await expect(page.getByText("Page 3 of 3")).toBeVisible();

  // Search covers every entry and both fields, not just the page on screen.
  const search = page.getByRole("searchbox");
  await search.fill("food");
  await expect(page.getByText("1 record", { exact: true })).toBeVisible();
  await expect(rows).toHaveText(/=Lunch/);
  await search.fill("");
  await page.getByLabel("Filter transactions by type").selectOption("income");
  await expect(page.getByText("0 records")).toBeVisible();
  await page.getByLabel("Filter transactions by type").selectOption("all");

  await page.getByLabel("Dashboard month").selectOption("2025-02");
  await expect(page.locator(".stat-value").first()).toHaveText("-$26.00");
  await expect(page.getByText("Period net", { exact: true })).toBeVisible();

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export CSV" }).click();
  const csv = await readFile(await (await download).path(), "utf8");
  expect(csv).toContain(`"'=Lunch","Food",expense,12.00`);
  expect(csv.trim().split("\r\n")).toHaveLength(28);
});

test("budgets and goals follow what is spent and saved", async ({ page }) => {
  await signUp(page);
  await addEntry(page, { amount: "90", description: "Shop", category: "Food" });
  const plans = page.locator("#planning");
  const setLimit = async (amount: string) => {
    await plans.getByLabel("Budget limit").fill(amount);
    await plans.getByRole("button", { name: "Save budget" }).click();
  };
  await setLimit("100");
  await expect(plans.getByText("$10.00 left to spend")).toBeVisible();
  await setLimit("80");
  await expect(plans.getByText("$10.00 over budget")).toBeVisible();
  // A new entry moves the budget without a reload.
  await addEntry(page, {
    amount: "5.50",
    description: "Tea",
    category: "Food",
  });
  await expect(plans.getByText("$15.50 over budget")).toBeVisible();
  await plans.getByLabel("Budget month").fill("2025-01");
  await expect(plans.getByText("Set your first budget")).toBeVisible();

  await plans.getByLabel("Goal name").fill("Dream trip");
  await plans.getByLabel("Goal target").fill("1000");
  await plans.getByRole("button", { name: "Create goal" }).click();
  await plans.getByLabel("Contribution to Dream trip").fill("100.10");
  await plans.getByRole("button", { name: "Add savings" }).click();
  await expect(plans.getByText("$899.90 to go")).toBeVisible();
  await page.reload();
  await expect(plans.getByText("$899.90 to go")).toBeVisible();
  await plans.getByRole("button", { name: "Remove Dream trip goal" }).click();
  await plans.getByRole("button", { name: "Confirm remove" }).click();
  await expect(plans.getByText("What are you working toward?")).toBeVisible();
  await plans.getByRole("button", { name: "Remove Food budget" }).click();
  await plans.getByRole("button", { name: "Confirm remove" }).click();
  await expect(plans.getByText("Set your first budget")).toBeVisible();
});

test("a failed load keeps you signed in and can be retried", async ({
  page,
}) => {
  await signUp(page);
  await page.route("**/api/v1/summary", (route) =>
    route.fulfill({ status: 400, contentType: "text/html", body: "<h1>" }),
  );
  await page.reload();
  await expect(page.getByText("We couldn’t load your")).toBeVisible();
  await expect(page).toHaveURL("/dashboard");
  await page.unroute("**/api/v1/summary");
  await page.getByRole("button", { name: "Retry loading" }).click();
  await expect(page.getByText("We couldn’t load your")).toBeHidden();
});

test("the password can be changed and the account deleted", async ({
  page,
}) => {
  await signUp(page);
  await page.getByRole("link", { name: "Account" }).click();
  await page.getByLabel("Current password").fill(PASSWORD);
  await page.getByLabel(/^New password/).fill("another good password");
  await page.getByRole("button", { name: "Change password" }).click();
  await expect(page.getByText("Password changed.")).toBeVisible();

  await page.getByRole("link", { name: "Plans" }).click();
  await expect(page.locator("#planning")).toBeInViewport();
  await page.getByRole("link", { name: "Account" }).click();

  await page.getByRole("button", { name: "Delete account" }).click();
  await page.getByLabel("Enter your password to confirm").fill(PASSWORD);
  await page.getByRole("button", { name: "Delete everything" }).click();
  await expect(page.getByText("That password is not correct.")).toBeVisible();
  await page
    .getByLabel("Enter your password to confirm")
    .fill("another good password");
  await page.getByRole("button", { name: "Delete everything" }).click();
  await expect(page).toHaveURL("/");
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login/);
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`every page meets WCAG AA and fits its screen, ${colorScheme}`, async ({
    page,
  }) => {
    test.slow();
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    const check = async () => {
      await expectAccessible(page);
      const overflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      );
      expect.soft(overflow, page.url()).toBeLessThanOrEqual(0);
    };
    for (const path of ["/", "/login", "/register"]) {
      await page.goto(path);
      await check();
    }
    await signUp(page);
    await addEntry(page, {
      amount: "900",
      description: "Pay",
      category: "Salary",
      income: true,
    });
    await addEntry(page, {
      amount: "1234.56",
      description: "Rent",
      category: "Housing",
    });
    const plans = page.locator("#planning");
    await plans.getByLabel("Budget category").selectOption("Housing");
    await plans.getByLabel("Budget limit").fill("1000");
    await plans.getByRole("button", { name: "Save budget" }).click();
    await plans.getByLabel("Goal name").fill("Dream trip");
    await plans.getByLabel("Goal target").fill("1000");
    await plans.getByRole("button", { name: "Create goal" }).click();
    await expect(plans.getByText("$1,000.00 to go")).toBeVisible();
    await expect(plans.getByText("over budget")).toBeVisible();
    await check();
    await page.getByRole("button", { name: "Edit Rent" }).click();
    await check();
    await page.goto("/account");
    await page.getByRole("button", { name: "Delete account" }).click();
    await check();
  });
}

test("the content security policy is strict and the theme choice survives a reload", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
  const response = await page.goto("/");
  const csp = response!.headers()["content-security-policy"];
  expect(csp).toMatch(/script-src 'self' 'nonce-[^']+' 'strict-dynamic';/);
  await page.getByRole("button", { name: "Switch to dark theme" }).click();
  await page.reload();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await expect(
    page.getByRole("button", { name: "Switch to light theme" }),
  ).toBeVisible();
});
