import Markdown2Html from "plugin";
import CopyInProgressModal from "ui/copy-modal";
import { Log } from "utils/helper";

export interface CopyCommand {
  startCopy(content: Promise<string>): Promise<void>;
  inProgress: boolean;
}

export abstract class AbstractCopyCommand implements CopyCommand {
  protected plugin: Markdown2Html;
  protected modal: CopyInProgressModal;

  private _inProgress: boolean = false;

  constructor(plugin: Markdown2Html) {
    this.plugin = plugin;
    this.modal = new CopyInProgressModal(plugin.app);
  }

  abstract startCopy(content: Promise<string>): Promise<void>;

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