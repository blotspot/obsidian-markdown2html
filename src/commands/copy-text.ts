import { App, Notice } from "obsidian";
import { Markdown2HtmlSettings } from "settings";
import { Log } from "utils/helper";
import { AbstractCopyCommand } from "./copy-command";

export default class CopyPlainText extends AbstractCopyCommand {

  private content?: string;

  constructor(app: App) {
    super(app)
  }

  async startCopy(content: Promise<string>): Promise<void> {
    try {
      super.init();
      this.content = await content;
    } catch (e) {
      Log.e("Error while fetching text", e);
      new Notice("Error while fetching text", 3500);
      this.finish();
    }
  }

  /**
   * Cleans up the markdown text and stores it in the system clipboard.
   */
  async copyToClipboard(settings: Markdown2HtmlSettings) {
    if (this.inProgress) {
      this.cleanText(settings);
      Log.d("Copying text to clipboard...");
      if (this.content) {
        navigator.clipboard.writeText(this.content)
          .then(() => new Notice("Text copied to the clipboard", 3500))
          .catch(e => {
            Log.e("Error while copying text to the clipboard", e);
            new Notice("Couldn't copy text to the clipboard", 3500);
          })
          .finally(() => this.finish());
      } else {
        Log.d("No text to copy to the clipboard");
        new Notice("No text to copy to the clipboard", 3500);
        this.finish();
      }
    }
  }

  private cleanText(settings: Markdown2HtmlSettings) {
    if (settings.removeFrontmatter) {
      this.content = this.content?.replace(/^---\s*[\s\S]*?\s*---/g, "");
    }
    this.content = this.content?.trim();
  }
}
