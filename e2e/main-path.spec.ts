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

async function pickFile(page: Page, button: string, name: string, text: string) {
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: button, exact: true }).click();
  await (await chooser).setFiles({ name, mimeType: "text/plain", buffer: Buffer.from(text) });
}

test("import into a draft and attach a file a shared user can see", async ({ page }) => {
  await signInAs(page, "Ana");
  await page.getByRole("button", { name: "New document", exact: true }).click();
  const editor = page.getByLabel("Document text");
  await editor.click();
  await page.keyboard.type("Already here");

  await pickFile(page, "Import file", "extra.txt", "Added from a file");
  await expect(page.getByText("File content added")).toBeVisible();
  await expect(editor).toContainText("Already here");
  await expect(editor).toContainText("Added from a file");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status").getByText("Saved", { exact: true })).toBeVisible();
  const url = page.url();
  await page.reload();
  await expect(editor).toContainText("Already here");
  await expect(editor).toContainText("Added from a file");

  const attachments = page.getByRole("region", { name: "Attachments" });
  await expect(attachments.getByText("No files attached yet.")).toBeVisible();
  await pickFile(page, "Attach file", "brief.txt", "brief");
  await expect(page.getByText("File attached")).toBeVisible();
  await expect(attachments.getByRole("link", { name: "Download brief.txt" })).toBeVisible();

  await page.getByRole("button", { name: "Share", exact: true }).click();
  await page.getByRole("button", { name: "Give access" }).first().click(); // Bruno
  await expect(page.getByRole("button", { name: "Remove access" })).toBeVisible();

  await signInAs(page, "Bruno");
  await page.goto(url);
  const download = page.waitForEvent("download");
  await attachments.getByRole("link", { name: "Download brief.txt" }).click();
  expect((await download).suggestedFilename()).toBe("brief.txt");
  await expect(attachments.getByRole("button", { name: "Remove brief.txt" })).toHaveCount(0); // not his upload

  await signInAs(page, "Ana");
  await page.goto(url);
  await attachments.getByRole("button", { name: "Remove brief.txt" }).click();
  await expect(page.getByText("Attachment removed")).toBeVisible();
  await expect(attachments.getByText("No files attached yet.")).toBeVisible();
});
