import { expect, test, type Page } from "@playwright/test";

async function signInAs(page: Page, name: string) {
  await page.goto("/");
  const saved = page.waitForResponse((r) => r.url().endsWith("/api/session") && r.request().method() === "POST");
  await page.getByLabel("Current user").selectOption({ label: name });
  await saved;
}

test("write, reload, import, share and keep outsiders out", async ({ page }) => {
  const title = `E2E ${Date.now()}`;
  await signInAs(page, "Ana");

  await page.getByRole("button", { name: "New document", exact: true }).click();
  const editor = page.getByLabel("Document text");
  await editor.click();
  await page.getByRole("button", { name: "Bold" }).click();
  await page.keyboard.type("Kept after reload");
  await page.getByLabel("Document title").fill(title);
  await page.getByRole("button", { name: "Save", exact: true }).click(); // commits the title and sends at once
  await expect(page.getByText("Document saved")).toBeVisible();
  await expect(page.getByRole("status").getByText("Saved", { exact: true })).toBeVisible();
  const url = page.url();
  await page.reload();
  await expect(editor.locator("strong")).toHaveText("Kept after reload");

  await page.getByRole("button", { name: "Share", exact: true }).click();
  await page.getByRole("button", { name: "Give access" }).first().click(); // Bruno: listed first by name
  await expect(page.getByRole("button", { name: "Remove access" })).toBeVisible();
  const dialog = page.getByRole("dialog"); // the toast has to be usable while the modal dialog is open
  await expect(dialog.getByText("Access given to Bruno")).toBeVisible();
  await dialog.getByRole("button", { name: "Dismiss" }).click();
  await expect(page.getByText("Access given to Bruno")).toHaveCount(0);

  await page.goto("/");
  await page.locator('input[type="file"]').setInputFiles({
    name: "notes.md",
    mimeType: "text/markdown",
    buffer: Buffer.from("## Imported heading\n\n- one\n- two\n"),
  });
  await expect(page.getByText("File imported")).toBeVisible();
  await expect(page.getByLabel("Document text").locator("h2")).toHaveText("Imported heading");

  await signInAs(page, "Bruno");
  await expect(page.getByRole("region", { name: "Shared with me" }).getByRole("link", { name: title }).first()).toBeVisible();

  await signInAs(page, "Carla");
  await page.goto(url);
  await expect(page.getByText("Document not found")).toBeVisible();
});
