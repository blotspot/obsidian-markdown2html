import CopyHtml, {
  getMimeType,
  prettyPrint,
  removeAttributes,
  removeClasses,
  removeCopyCodeButton,
  removeEmptyContainer,
  toBase64,
} from "commands/copy-html";
import { Notice, Platform, TFile } from "obsidian";
import type Markdown2Html from "plugin";
import { createDefaultSettings } from "settings";
import { NOTICE_DURATION } from "utils/constants";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "./mocks/obsidian";

class ClipboardItemMock {
  constructor(public items: Record<string, Blob>) { }
}

function makePlugin(overrides: Record<string, unknown> = {}): Markdown2Html {
  return {
    settings: { ...createDefaultSettings(), ...overrides },
    app: {
      workspace: { activeEditor: { file: { path: "folder/note.md" } } },
      vault: {
        adapter: {},
        getFileByPath: vi.fn(),
      },
    },
  } as unknown as Markdown2Html;
}

beforeEach(() => {
  vi.useFakeTimers();
  const noticeMock = Notice as typeof Notice & { messages: Array<{ message: string; timeout: number }> };
  noticeMock.messages.length = 0;
  Platform.isDesktopApp = true;
  vi.stubGlobal("ClipboardItem", ClipboardItemMock);
});

describe("CopyHtml helpers", () => {
  it("pretty prints HTML with the configured indentation", () => {
    const result = prettyPrint("<div><p>Hello</p></div>", 2);
    expect(result).toContain("<div>");
    expect(result).toContain("<p>Hello</p>");
  });

  it("removes empty containers and copy-code buttons", () => {
    const root = document.createElement("div");
    const emptyContainer = document.createElement("div");
    const emptyParagraph = document.createElement("p");
    emptyParagraph.textContent = "   ";
    emptyContainer.append(emptyParagraph);
    const copyButton = document.createElement("button");
    copyButton.className = "copy-code-button";
    copyButton.textContent = "Copy";
    const textParagraph = document.createElement("p");
    textParagraph.textContent = "Text";
    root.append(emptyContainer, copyButton, textParagraph);

    removeEmptyContainer(root);
    removeCopyCodeButton(root);

    expect(root.querySelector(".copy-code-button")).toBeNull();
    expect(root.querySelector("p")?.textContent).toBe("Text");
  });

  it("keeps allowed attributes", () => {
    const root = document.createElement("div");
    const paragraph = document.createElement("p");
    paragraph.setAttribute("id", "one");
    paragraph.setAttribute("data-test", "remove");
    paragraph.className = "keep remove-me";
    paragraph.textContent = "Text";
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("id", "svg-id");
    svg.append(path);
    root.append(paragraph, svg);

    const settings = createDefaultSettings();
    settings.attributeList = ["id", "class"];

    removeAttributes(root, settings.attributeList);

    expect(paragraph.getAttribute("id")).toBe("one");
    expect(paragraph.getAttribute("data-test")).toBeNull();
    expect(paragraph.className).toBe("keep remove-me");
    expect(root.querySelector("path")?.getAttribute("id")).toBe("svg-id");
  });

  it("keeps configured classes", () => {
    const root = document.createElement("div");
    const paragraph = document.createElement("p");
    paragraph.className = "keep remove-me";
    paragraph.textContent = "Text";
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("id", "svg-id");
    svg.append(path);
    root.append(paragraph, svg);

    const settings = createDefaultSettings();
    settings.classList = ["keep"];

    removeClasses(root, settings.classList);

    expect(paragraph.className).toBe("keep");
    expect(root.querySelector("path")?.getAttribute("id")).toBe("svg-id");
  });

  it("maps file extensions to MIME types", () => {
    for (const [extension, mime] of [
      ["png", "image/png"],
      ["jpg", "image/jpeg"],
      ["jpeg", "image/jpeg"],
      ["gif", "image/gif"],
      ["webp", "image/webp"],
      ["svg", "image/svg+xml"],
      ["bmp", "image/bmp"],
      ["txt", "image/unknown"],
    ] as const) {
      const file = new TFile();
      file.extension = extension;
      expect(getMimeType(file)).toBe(mime);
    }
  });

  it("returns existing data URLs unchanged", async () => {
    const plugin = makePlugin();
    await expect(toBase64(plugin, "data:image/png;base64,AAAA", false)).resolves.toBe("data:image/png;base64,AAAA");
  });
});

describe("CopyHtml", () => {
  it("renders content and writes HTML to the desktop clipboard", async () => {
    const write = vi.fn<(items: unknown[]) => Promise<void>>().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { write },
    });

    const plugin = makePlugin({ cleanup: false });
    const command = new CopyHtml(plugin);
    (plugin.app as App)._testInstance = command;
    await command.startCopy(Promise.resolve("<p>Hello</p>"));
    await vi.advanceTimersByTimeAsync(275);

    expect(write).toHaveBeenCalledOnce();
    const item = write.mock.calls[0]?.[0]?.[0] as InstanceType<typeof ClipboardItemMock>;
    expect(item.items["text/plain"]!.type).toBe("text/plain");
    expect(item.items["text/html"]!.type).toBe("text/html");
    expect(command.inProgress).toBe(false);

    const noticeMock = Notice as typeof Notice & { messages: Array<{ message: string; timeout: number }> };
    expect(noticeMock.messages).toContainEqual({ message: "HTML copied to the clipboard", timeout: NOTICE_DURATION });
  });

  it("uses text-only clipboard access on mobile", async () => {
    Platform.isDesktopApp = false;
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });

    const plugin = makePlugin({ cleanup: false });
    const command = new CopyHtml(plugin);
    (plugin.app as App)._testInstance = command;
    await command.startCopy(Promise.resolve("<b>Mobile</b>"));
    await vi.advanceTimersByTimeAsync(275);

    expect(writeText).toHaveBeenCalledWith(expect.stringContaining("<b>Mobile</b>"));
    expect(command.inProgress).toBe(false);
  });

  it("reports desktop clipboard failures and finishes", async () => {
    const write = vi.fn().mockRejectedValue(new Error("clipboard denied"));
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { write },
    });

    const plugin = makePlugin({ cleanup: false });
    const command = new CopyHtml(plugin);
    (plugin.app as App)._testInstance = command;
    await command.startCopy(Promise.resolve("<p>Text</p>"));
    await vi.advanceTimersByTimeAsync(275);

    const noticeMock = Notice as typeof Notice & { messages: Array<{ message: string; timeout: number }> };
    expect(noticeMock.messages).toContainEqual({ message: "Couldn't copy HTML to the clipboard", timeout: NOTICE_DURATION });
    expect(command.inProgress).toBe(false);
  });

  it("reports render failures and finishes", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });

    const plugin = makePlugin();
    const command = new CopyHtml(plugin);
    (plugin.app as App)._testInstance = command;
    await command.startCopy(Promise.reject(new Error("read failed")));
    await vi.advanceTimersByTimeAsync(275);

    const noticeMock = Notice as typeof Notice & { messages: Array<{ message: string; timeout: number }> };
    expect(noticeMock.messages).toContainEqual({ message: "Error while rendering HTML", timeout: NOTICE_DURATION });
    expect(command.inProgress).toBe(false);
  });
});
