import type { App } from "obsidian";
import { Editor, MarkdownView, TFile } from "obsidian";
import { describe, expect, it, vi } from "vitest";
import type Markdown2Html from "../src/plugin";
import { createDefaultSettings } from "../src/settings";
import { copy, getContent, getContentProvider, isEmpty, isHtmlRenderAllowed, removeEmptyLines } from "../src/utils/helper";

function makePlugin() {
  const read = vi.fn();
  const plugin = {
    settings: { ...createDefaultSettings() },
    app: { vault: { read } },
  } as unknown as Markdown2Html;
  return { plugin, read };
}

function makeEditor(overrides: Partial<Editor> = {}): Editor {
  return Object.assign(Object.create(Editor.prototype) as Editor, overrides);
}

function makeMarkdownView(editor: Editor): MarkdownView {
  return Object.assign(Object.create(MarkdownView.prototype) as MarkdownView, { editor });
}

describe("text helpers", () => {
  it("strips indentation and blank lines", () => {
    expect(removeEmptyLines("  alpha\n\t beta\n\n gamma ")).toBe("alpha\nbeta\ngamma ");
  });

  it("detects text containing only whitespace as empty", () => {
    expect(isEmpty(" \n  \t\n")).toBe(true);
    expect(isEmpty("  content \n")).toBe(false);
  });

  it("disallows HTML rendering for missing, canvas, and base extensions", () => {
    expect(isHtmlRenderAllowed()).toBe(false);
    expect(isHtmlRenderAllowed("canvas")).toBe(false);
    expect(isHtmlRenderAllowed("base")).toBe(false);
    expect(isHtmlRenderAllowed("md")).toBe(true);
  });
});

describe("content provider selection", () => {
  it("prefers the active Markdown editor", () => {
    const editor = makeEditor();
    const view = makeMarkdownView(editor);
    const app = {
      workspace: {
        getActiveViewOfType: vi.fn().mockReturnValue(view),
        activeEditor: { file: new TFile() },
      },
    };

    expect(getContentProvider(app as unknown as App)).toBe(editor);
  });

  it("falls back to the active file, then null", () => {
    const file = new TFile();
    const app = {
      workspace: {
        getActiveViewOfType: vi.fn().mockReturnValue(null),
        activeEditor: { file },
      },
    };

    expect(getContentProvider(app as unknown as App)).toBe(file);
    app.workspace.activeEditor = undefined as never;
    expect(getContentProvider(app as unknown as App)).toBeNull();
  });
});

describe("content retrieval", () => {
  it("strips frontmatter when enabled and trims the result", async () => {
    const { plugin, read } = makePlugin();
    const file = new TFile();
    read.mockResolvedValue("---\ntitle: Note\n---\n\n body text  ");

    await expect(getContent(plugin, file)).resolves.toBe("body text");
  });

  it("preserves frontmatter when configured", async () => {
    const { plugin, read } = makePlugin();
    plugin.settings.removeFrontmatter = false;
    const file = new TFile();
    read.mockResolvedValue("---\ntitle: Note\n---\nbody text");

    await expect(getContent(plugin, file)).resolves.toBe("---\ntitle: Note\n---\nbody text");
  });

  it("uses the editor selection when one exists, otherwise the full editor value", async () => {
    const { plugin } = makePlugin();
    const somethingSelected = vi.fn().mockReturnValue(true);
    const getSelection = vi.fn().mockReturnValue("  selected text  ");
    const getValue = vi.fn().mockReturnValue("whole note");
    const editor = makeEditor({
      somethingSelected,
      getSelection,
      getValue,
    });

    await expect(getContent(plugin, editor)).resolves.toBe("selected text");
    expect(getValue).not.toHaveBeenCalled();

    somethingSelected.mockReturnValue(false);
    await expect(getContent(plugin, editor)).resolves.toBe("whole note");
    expect(getValue).toHaveBeenCalledOnce();
  });

  it("rethrows vault read errors", async () => {
    const { plugin, read } = makePlugin();
    const error = new Error("read failed");
    read.mockRejectedValue(error);

    await expect(getContent(plugin, new TFile())).rejects.toBe(error);
  });
});

it("delegates copy execution to the command", () => {
  const command = { inProgress: false, startCopy: vi.fn().mockResolvedValue(undefined) };
  const content = Promise.resolve("content");

  copy(command, content);

  expect(command.startCopy).toHaveBeenCalledWith(content);
});

it("creates independent mutable default lists", () => {
  const first = createDefaultSettings();
  const second = createDefaultSettings();

  first.attributeList.push("data-test");
  first.classList.push("custom-class");

  expect(second.attributeList).not.toContain("data-test");
  expect(second.classList).not.toContain("custom-class");
});