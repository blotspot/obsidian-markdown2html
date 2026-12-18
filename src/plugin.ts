import CopyHtml from "commands/copy-html";
import CopyPlainText from "commands/copy-text";
import { addIcon, Editor, Menu, Plugin, removeIcon, TFile } from "obsidian";
import type { Markdown2HtmlSettings as ContentCopySettings } from "settings";
import { createDefaultSettings, Markdown2HtmlSettingsTab } from "settings";
import { copy, getContent, getContentProvider, isHtmlRenderAllowed, Log } from "utils/helper";
import {
  NOTE2CLIP_ACTION_TEXT as MD2HTML_ACTION_TEXT,
  NOTE2HTML_ICON,
  NOTE2TXT_ACTION_TEXT,
  NOTE2TXT_ICON,
} from "./utils/constants";

export default class Markdown2Html extends Plugin {
  settings!: ContentCopySettings;

  async onload() {
    await this.loadSettings();
    Log.devMode = this.settings.devMode;

    // add custom icon
    addIcon(
      NOTE2HTML_ICON,
      `<g transform="scale(4.1666)" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">
        <path d="M16,3l0,2c0,0.552 -0.448,1 -1,1l-6,0c-0.552,0 -1,-0.448 -1,-1l0,-2c0,-0.552 0.448,-1 1,-1l6,0c0.552,0 1,0.448 1,1Z" />
        <path d="M16,4l2,0c1.097,0 2,0.903 2,2l0,14c0,1.097 -0.903,2 -2,2l-12,0c-1.097,0 -2,-0.903 -2,-2l0,-14c0,-1.097 0.903,-2 2,-2l2,0" />
        <path d="M14,11l2.002,2.969l-2.002,3.031" />
        <path d="M10,11l-2,2.969l2,3.031" />
      </g>`
    );
    addIcon(
      NOTE2TXT_ICON,
      `<g transform="scale(4.1666)" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">
         <path d="M16,3l0,2c0,0.552 -0.448,1 -1,1l-6,0c-0.552,0 -1,-0.448 -1,-1l0,-2c0,-0.552 0.448,-1 1,-1l6,0c0.552,0 1,0.448 1,1Z" />
         <path d="M16,4l2,0c1.097,0 2,0.903 2,2l0,14c0,1.097 -0.903,2 -2,2l-12,0c-1.097,0 -2,-0.903 -2,-2l0,-14c0,-1.097 0.903,-2 2,-2l2,0" />
         <path d="M8.263,17l-0,-5.98l3.737,2.99l3.737,-3.01l0,6" />
      </g>`
    );

    this.addSettingTab(new Markdown2HtmlSettingsTab(this));

    const copyAsHtmlCommand = new CopyHtml(this);
    const copyAsTextCommand = new CopyPlainText(this);

    // add copy commands
    this.addCommand({
      id: "html",
      icon: NOTE2HTML_ICON,
      name: MD2HTML_ACTION_TEXT,
      checkCallback: (checking: boolean) => {
        const contentProvider = getContentProvider(this.app);
        if (!!contentProvider && isHtmlRenderAllowed(this.app.workspace.activeEditor?.file?.extension)) {
          if (!checking) {
            copy(copyAsHtmlCommand, getContent(this, contentProvider));
          }
          return true;
        }
        return false;
      },
    });
    this.addCommand({
      id: "txt",
      icon: NOTE2TXT_ICON,
      name: NOTE2TXT_ACTION_TEXT,
      checkCallback: (checking: boolean) => {
        const contentProvider = getContentProvider(this.app);
        if (contentProvider) {
          if (!checking) {
            copy(copyAsTextCommand, getContent(this, contentProvider));
          }
          return true;
        }
        return false;
      },
    });

    // add ribon action
    this.addRibbonIcon(NOTE2HTML_ICON, MD2HTML_ACTION_TEXT, () => {
      const contentProvider = getContentProvider(this.app);
      if (!!contentProvider && isHtmlRenderAllowed(this.app.workspace.activeEditor?.file?.extension)) {
        copy(copyAsHtmlCommand, getContent(this, contentProvider));
      }
    });

    // context menu entries for file and editor
    const addMenuItems = (menu: Menu, contentProvider: Editor | TFile, extension?: string) => {
      menu.addSeparator();
      // html copy menu item
      if (isHtmlRenderAllowed(extension)) {
        menu.addItem(item => {
          item
            .setTitle(MD2HTML_ACTION_TEXT)
            .setIcon(NOTE2HTML_ICON)
            .onClick(() => copy(copyAsHtmlCommand, getContent(this, contentProvider)));
        });
      }
      // text copy menu item
      menu.addItem(item => {
        item
          .setTitle(NOTE2TXT_ACTION_TEXT)
          .setIcon(NOTE2TXT_ICON)
          .onClick(() => copy(copyAsTextCommand, getContent(this, contentProvider)));
      });
      menu.addSeparator();
    };

    // add editor menu entries
    this.registerEvent(
      this.app.workspace.on("editor-menu", (menu, editor, view) => addMenuItems(menu, editor, view.file?.extension))
    );
    // add file menu entries
    this.registerEvent(
      this.app.workspace.on("file-menu", (menu, file) => {
        if (file instanceof TFile) {
          addMenuItems(menu, file, file.extension);
        }
      })
    );

    // register post processor to monitor markdown render progress for the html copy
    this.registerMarkdownPostProcessor(
      async (el, ctx) => copyAsHtmlCommand.processRenderSegment(),
      Number.MAX_SAFE_INTEGER
      /* using a high order number to make sure this renderer goes last at every step
         (thus ensuring that any other plugin does their rendering first) */
    );
  }

  onunload() {
    removeIcon(NOTE2HTML_ICON);
    removeIcon(NOTE2TXT_ICON);
  }

  async loadSettings() {
    const loaded = (await this.loadData()) as Partial<ContentCopySettings> | null;
    this.settings = Object.assign(createDefaultSettings(), loaded ?? {});
  }

  async saveSettings() {
    await this.saveData(this.settings);
  }
}
