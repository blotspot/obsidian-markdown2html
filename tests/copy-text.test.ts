import { Notice } from "obsidian";
import { beforeEach, describe, expect, it, vi } from "vitest";
import CopyPlainText from "../src/commands/copy-text";
import type Markdown2Html from "../src/plugin";
import { createDefaultSettings } from "../src/settings";

vi.mock("ui/copy-modal", () => ({
  default: class {
    open() { }
    close() { }
  },
}));

function makePlugin(removeFrontmatter = true): Markdown2Html {
  return {
    settings: { ...createDefaultSettings(), removeFrontmatter },
    app: {},
  } as unknown as Markdown2Html;
}

function mockClipboard(writeText: (text: string) => Promise<void>) {
  const clipboardWriteText = vi.fn(writeText);
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText: clipboardWriteText },
  });
  return clipboardWriteText;
}

beforeEach(() => {
  const noticeMock = Notice as typeof Notice & { messages: Array<{ message: string; timeout: number }> };
  noticeMock.messages.length = 0;
});

describe("CopyPlainText", () => {
  it("strips frontmatter, trims the text, and reports success", async () => {
    const writeText = mockClipboard(async () => undefined);
    const command = new CopyPlainText(makePlugin());

    await command.startCopy(Promise.resolve("---\ntitle: Note\n---\n\n body text  "));
    await vi.waitFor(() => expect(command.inProgress).toBe(false));

    expect(writeText).toHaveBeenCalledWith("body text");
    const noticeMock = Notice as typeof Notice & { messages: Array<{ message: string; timeout: number }> };
    expect(noticeMock.messages).toContainEqual({ message: "Text copied to the clipboard", timeout: 3500 });
  });

  it("preserves frontmatter when removal is disabled", async () => {
    const writeText = mockClipboard(async () => undefined);
    const command = new CopyPlainText(makePlugin(false));
    const content = "---\ntitle: Note\n---\nbody text";

    await command.startCopy(Promise.resolve(content));
    await vi.waitFor(() => expect(command.inProgress).toBe(false));

    expect(writeText).toHaveBeenCalledWith(content);
  });

  it("reports empty content without writing to the clipboard", async () => {
    const writeText = mockClipboard(async () => undefined);
    const command = new CopyPlainText(makePlugin());

    await command.startCopy(Promise.resolve("   \n  "));

    expect(writeText).not.toHaveBeenCalled();
    expect(command.inProgress).toBe(false);
    const noticeMock = Notice as typeof Notice & { messages: Array<{ message: string; timeout: number }> };
    expect(noticeMock.messages).toContainEqual({ message: "No text to copy to the clipboard", timeout: 3500 });
  });

  it("reports clipboard write failures and finishes the copy", async () => {
    const writeText = mockClipboard(() => Promise.reject(new Error("clipboard denied")));
    const command = new CopyPlainText(makePlugin());

    await command.startCopy(Promise.resolve("plain text"));
    await vi.waitFor(() => expect(command.inProgress).toBe(false));

    expect(writeText).toHaveBeenCalledWith("plain text");
    const noticeMock = Notice as typeof Notice & { messages: Array<{ message: string; timeout: number }> };
    expect(noticeMock.messages).toContainEqual({ message: "Couldn't copy text to the clipboard", timeout: 3500 });
  });

  it("reports content retrieval failures and does not write to the clipboard", async () => {
    const writeText = mockClipboard(async () => undefined);
    const command = new CopyPlainText(makePlugin());

    await command.startCopy(Promise.reject(new Error("read failed")));

    expect(writeText).not.toHaveBeenCalled();
    expect(command.inProgress).toBe(false);
    const noticeMock = Notice as typeof Notice & { messages: Array<{ message: string; timeout: number }> };
    expect(noticeMock.messages).toContainEqual({ message: "Error while fetching text", timeout: 3500 });
  });
});