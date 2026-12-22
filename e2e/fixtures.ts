import { randomUUID } from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { expect, test as base, type Page } from "@playwright/test";

export const PASSWORD = "correct horse battery";

/** Fails any test whose page logs an error, which includes blocked scripts and hydration mismatches. */
export const test = base.extend<{ consoleGuard: void }>({
  consoleGuard: [
    async ({ page }, use) => {
      const problems: string[] = [];
      page.on("pageerror", (error) => problems.push(String(error)));
      page.on("console", (message) => {
        // The browser logs every 4xx answer; tests assert on those directly.
        if (
          message.type() === "error" &&
          !message.text().startsWith("Failed to load resource")
        ) {
          problems.push(message.text());
        }
      });
      await use();
      expect(problems).toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

export async function signUp(page: Page): Promise<string> {
  const email = `${randomUUID()}@example.com`;
  await page.goto("/register");
  await page.getByLabel("Email Address").fill(email);
  await page.getByLabel(/^Password/).fill(PASSWORD);
  await page.getByLabel("Confirm Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Create Account" }).click();
  await expect(page).toHaveURL("/dashboard");
  await expect(
    page.getByRole("heading", { name: "Your transactions" }),
  ).toBeVisible();
  return email;
}

export async function addEntry(
  page: Page,
  entry: {
    amount: string;
    description: string;
    category: string;
    income?: boolean;
  },
) {
  const form = page.locator("#new-transaction");
  await form.getByLabel("Description").fill(entry.description);
  await form.getByLabel("Amount ($)").fill(entry.amount);
  await form
    .getByLabel("Type")
    .selectOption(entry.income ? "income" : "expense");
  await form.getByLabel("Category").selectOption(entry.category);
  await form.getByRole("button", { name: "+ Add Transaction" }).click();
  await expect(
    page.getByRole("button", { name: `Edit ${entry.description}` }),
  ).toBeVisible();
  await expect(form.getByLabel("Description")).toHaveValue("");
}

export async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    // Tilted and cut off at the screen edge, which axe misreads as sitting on the page color.
    .exclude(".manifesto-strip")
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect
    .soft(
      violations.map(
        (v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`,
      ),
    )
    .toEqual([]);
}
