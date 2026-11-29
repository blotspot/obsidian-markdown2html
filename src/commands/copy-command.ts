import { App } from "obsidian";
import { Markdown2HtmlSettings } from "settings";
import CopyInProgressModal from "ui/copy-modal";
import { Log } from "utils/helper";

export interface CopyCommand {
  startCopy(content: Promise<string>): Promise<void>;
  copyToClipboard(settings: Markdown2HtmlSettings): Promise<void>;
  inProgress: boolean;
}

export abstract class AbstractCopyCommand implements CopyCommand {
  protected app: App;
  protected modal: CopyInProgressModal;

  private _inProgress: boolean = false;

  constructor(app: App) {
    this.app = app;
    this.modal = new CopyInProgressModal(app);
  }

  abstract startCopy(content: Promise<string>): Promise<void>;

  abstract copyToClipboard(settings: Markdown2HtmlSettings): Promise<void>;

  get inProgress(): boolean {
    return this._inProgress;
  }

  protected init() {
    Log.d("Starting copy process...");
    this._inProgress = true;
    this.modal.open();
  }

  protected finish() {
    this._inProgress = false;
    this.modal.close();
    Log.d("Copy process finished.");
  }
}