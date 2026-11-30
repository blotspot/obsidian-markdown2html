import beautify from "js-beautify";
import { arrayBufferToBase64, Component, debounce, FileSystemAdapter, MarkdownRenderer, Notice, Platform, TFile } from "obsidian";
import Markdown2Html from "plugin";
import { NOTICE_DURATION } from "utils/constants";
import { isEmpty, Log, removeEmptyLines } from "utils/helper";
import { AbstractCopyCommand } from "./copy-command";

export function prettyPrint(data: string, indentSize: number = 2): string {
  return beautify.html(data, {
    indent_size: indentSize,
    indent_inner_html: true,
    end_with_newline: false,
  });
}

export function removeEmptyContainer(root: HTMLElement): void {
  root.querySelectorAll("p, div").forEach(node => {
    if (isEmpty(node.innerHTML)) {
      node.remove();
    }
  });
}

export function removeCopyCodeButton(root: HTMLElement): void {
  root.querySelectorAll("button.copy-code-button").forEach(node => node.remove());
}

function isSvg(element: HTMLElement): boolean {
  return element.closest("svg") !== null;
}

export function removeAttributes(root: HTMLElement, attributeList: string[]): void {
  const elements = root.querySelectorAll<HTMLElement>("*");

  elements.forEach(element => {
    if (isSvg(element)) {
      return;
    }

    const attributesToRemove: string[] = [];
    const attributes = element.attributes;
    for (let i = 0; i < attributes.length; i++) {
      const attribute = attributes[i];
      if (!attribute || typeof attribute.name !== "string") {
        continue;
      }
      const attrName = attribute.name.toLowerCase();
      if (!attributeList.contains(attrName)) {
        attributesToRemove.push(attrName);
      }
    }
    attributesToRemove.forEach(attr => element.removeAttribute(attr));
  });
}

export function removeClasses(root: HTMLElement, classList: string[]): void {
  const elements = root.querySelectorAll<HTMLElement>("*");

  elements.forEach(element => {
    if (isSvg(element)) {
      return;
    }

    const classesToKeep = classList.length > 0
      ? classList.filter(cls => element.classList.contains(cls))
      : Array.from(element.classList);

    element.removeAttribute("class");
    if (classesToKeep.length > 0) element.addClasses(classesToKeep);
  });
}

export function getMimeType(file: TFile): string {
  switch (file.extension) {
    case "png":
      return "image/png";
    case "jpg":
    case "jpeg":
      return "image/jpeg";
    case "gif":
      return "image/gif";
    case "webp":
      return "image/webp";
    case "svg":
      return "image/svg+xml";
    case "bmp":
      return "image/bmp";
    default:
      return "image/unknown";
  }
}

export async function toBase64(plugin: Markdown2Html, src: string, relativeImagePath: boolean): Promise<string> {
  if (src.startsWith("data:")) {
    return src;
  }

  try {
    const adapter = plugin.app.vault.adapter;
    if (adapter instanceof FileSystemAdapter) {
      const basePath = adapter.getBasePath();
      const basePathStart = src.indexOf(basePath);
      const localPath = decodeURI(src.slice(basePathStart + basePath.length, src.lastIndexOf("?"))).replace(/^\/+/, "");
      Log.d(`localPath: ${localPath}\nsrc: ${src}`);
      const file = plugin.app.vault.getFileByPath(localPath);
      if (!file) {
        throw new Error(`File not found in vault: ${localPath}`);
      }
      Log.d("Read binary data from file: " + file.path);
      const fileData = await adapter.readBinary(file.path);

      if (fileData.byteLength > 1024 * 128) {
        Log.w(`Image too large (${fileData.byteLength} bytes) to embed as base64, using file link instead.`);
        if (relativeImagePath) {
          return localPath;
        }
        return `file://${adapter.getFullPath(file.path)}`;
      }

      return `data:${getMimeType(file)};base64,${arrayBufferToBase64(fileData)}`;
    }
    throw new Error("Unsupported vault adapter for reading binary data");
  } catch (e) {
    Log.e(`Error while converting image to base64: ${src}`, e);
    return src;
  }
}

export async function convertImages(plugin: Markdown2Html, root: HTMLElement): Promise<void> {
  const images: NodeListOf<HTMLImageElement> = root.querySelectorAll('img:not([src^="http"]):not([src^="data:"])');
  for (let i = 0; i < images.length; i++) {
    const image = images[i];
    if (!image || typeof image.src !== "string") {
      continue;
    }
    image.src = await toBase64(plugin, image.src, plugin.settings.relativeImagePath);
  }
}

export default class CopyHtml extends AbstractCopyCommand {
  protected htmlRoot: HTMLDivElement = window.createDiv();
  private copyComponent = new Component();

  constructor(plugin: Markdown2Html) {
    super(plugin);
    this.copyComponent.load();
  }

  /** triggers the render of the markdown note or selection. */
  async startCopy(content: Promise<string>): Promise<void> {
    try {
      super.init();
      const path = this.plugin.app.workspace.activeEditor?.file?.path ?? "";
      void MarkdownRenderer.render(this.plugin.app, await content, this.htmlRoot, path, this.copyComponent);
    } catch (e) {
      Log.e("Error while rendering HTML", e);
      new Notice("Error while rendering HTML", NOTICE_DURATION);
      this.finish();
    }
  }

  /**
   * Cleans up the rendered HTML and stores it in the system clipboard.
   * Executes after a short delay to make sure all steps of the rendering are done.
   * Each time the method is called within the delay, the timer resets.
   */
  private async copyToClipboard(): Promise<void> {
    if (this.inProgress) {
      Log.d("Rendering finished, cleaning HTML...");
      const data = prettyPrint(await this.cleanHtml());
      Log.d("Copying HTML to clipboard...");
      let clipboardWrite: Promise<void>;
      if (Platform.isDesktopApp) {
        const item = new ClipboardItem({
          "text/plain": new Blob([data], { type: "text/plain" }),
          "text/html": new Blob([data], { type: "text/html" }),
        });
        clipboardWrite = navigator.clipboard.write([item]);
      } else {
        clipboardWrite = navigator.clipboard.writeText(data);
      }

      clipboardWrite
        .then(() => new Notice("HTML copied to the clipboard", NOTICE_DURATION))
        .catch(e => {
          Log.e("Error while copying HTML to the clipboard", e);
          new Notice("Couldn't copy HTML to the clipboard", NOTICE_DURATION);
        })
        .finally(() => this.finish());
    }
  }

  /**
   * Intended to be used in obsidian's markdown post-processor.
   * 
   * Checks if the html copy has been triggered by a command and only then calls [[copyToClipboard]].
   * Call is delayed and delay will reset each time this function is called.
   */
  processRenderSegment() {
    if (this.inProgress) {
      Log.d("HTML rendering segment finished...");
      void this.delayedCopyToClipboard();
    }
  }

  protected finish() {
    this.htmlRoot.empty();
    super.finish();
  }

  /**
   * Gets called after every segment (can be multiple for renders with plugins like Dataview).
   * Since it has a debounce delay that will reset after every call,
   * this function will execute effectively only once after all rendering actions are fully done.
   */
  private delayedCopyToClipboard = debounce(
    async () => this.copyToClipboard(),
    250 /* wait delay until copy to clipboard happens */,
    true /* reset delay if method is called before timer finishes */
  );

  private async cleanHtml(): Promise<string> {
    if (this.plugin.settings.cleanup) {
      if (this.plugin.settings.removeCopyCodeButton) removeCopyCodeButton(this.htmlRoot);
      if (this.plugin.settings.removeAttributes) removeAttributes(this.htmlRoot, this.plugin.settings.attributeList);
      if (this.plugin.settings.removeClasses) removeClasses(this.htmlRoot, this.plugin.settings.classList);
      if (this.plugin.settings.removeEmptyContainer) removeEmptyContainer(this.htmlRoot);
    }
    await convertImages(this.plugin, this.htmlRoot);

    return removeEmptyLines(this.htmlRoot.innerHTML);
  }
}
