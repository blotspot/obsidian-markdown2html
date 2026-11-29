import { CopyCommand } from "commands/copy-command";
import { App, Editor, getFrontMatterInfo, MarkdownView, TFile } from "obsidian";
import Markdown2Html from "plugin";
import { APP_NAME } from "./constants";

export function removeEmptyLines(text: string): string {
  return text.replace(/^\s*/gm, "");
}

export function isEmpty(text: string): boolean {
  return removeEmptyLines(text).length === 0;
}

// callback function to get the content provider (editor or file)
export const getContentProvider = (app: App): Editor | TFile | null => {
  const view = app.workspace.getActiveViewOfType(MarkdownView);
  if (view != null) {
    return view.editor;
  }
  const file = app.workspace.activeEditor?.file;
  if (file != null) {
    return file;
  }
  return null;
};

export const getContent = async (plugin: Markdown2Html, contentProvider: Editor | TFile): Promise<string> => {
  let contentPromise: Promise<string>;
  if (contentProvider instanceof Editor) {
    Log.d("Reading content from editor selection or full note");
    contentPromise = Promise.resolve(
      contentProvider.somethingSelected() ? contentProvider.getSelection() : contentProvider.getValue()
    );
  } else {
    Log.d(`Reading content of file: ${contentProvider.path}`);
    contentPromise = plugin.app.vault.read(contentProvider);
  }
  return contentPromise
    .then(content => trimContent(content, plugin.settings.removeFrontmatter))
    .catch(e => {
      Log.e("Error while reading content", e);
      throw e;
    });
};

function trimContent(content: string, removeFrontmatter: boolean): string {
  const fmtInfo = removeFrontmatter ? getFrontMatterInfo(content) : { exists: false, contentStart: 0 };
  return (
    fmtInfo.exists ? content.slice(fmtInfo.contentStart) : content
  ).trim();
}

export const isHtmlRenderAllowed = (extension?: string): boolean => {
  // disable html copy for canvas files
  return !!extension && !["canvas", "base"].contains(extension);
};

export const copy = (command: CopyCommand, content: Promise<string>) => {
  void command.startCopy(content);
}

export class Log {
  public static devMode = false;

  public static d(msg: string) {
    if (Log.devMode) {
      console.debug("[DEBUG]", APP_NAME, new Date().toISOString(), "-", msg);
    }
  }

  public static w(msg: string) {
    console.warn("[WARN]", APP_NAME, new Date().toISOString(), "-", msg);
  }

  public static e(msg: string, error?: unknown) {
    if (error instanceof Error) {
      console.error("[ERROR]", APP_NAME, new Date().toISOString(), "-", msg, error.message, error.stack);
    } else {
      console.error("[ERROR]", APP_NAME, new Date().toISOString(), "-", msg, error);
    }
  }

}
