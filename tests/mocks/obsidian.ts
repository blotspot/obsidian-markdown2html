import { CopyCommand } from "commands/copy-command";
import CopyHtml from "commands/copy-html";

declare global {
  interface Array<T> {
    contains(value: T): boolean;
  }
}

Object.defineProperty(Array.prototype, "contains", {
  configurable: true,
  value<T>(this: T[], value: T) {
    return this.includes(value);
  },
});

export class Editor {
  somethingSelected(): boolean {
    return false;
  }

  getSelection(): string {
    return "";
  }

  getValue(): string {
    return "";
  }
}

export class MarkdownView {
  editor!: Editor;
}

export class TFile {
  path = "";
  extension = "md";
}

export class PluginSettingTab { }

export class ExtraButtonComponent { }

export class Notice {
  static messages: Array<{ message: string; timeout: number }> = [];

  constructor(message: string, timeout: number) {
    Notice.messages.push({ message, timeout });
  }
}

export function getFrontMatterInfo(content: string) {
  const frontmatter = /^---\s*\r?\n[\s\S]*?\r?\n---\s*(?:\r?\n|$)/.exec(content);
  return {
    exists: frontmatter !== null,
    contentStart: frontmatter?.[0].length ?? 0,
  };
}

export class Component {
  load() { }
}

export class FileSystemAdapter {
  constructor(private basePath = "/vault", private fullBasePath = "/vault") { }

  getBasePath(): string {
    return this.basePath;
  }

  getFullPath(path: string): string {
    return `${this.fullBasePath}/${path}`;
  }

  async readBinary(_path: string): Promise<ArrayBuffer> {
    return new Uint8Array([1, 2, 3]).buffer;
  }
}

export const arrayBufferToBase64 = (_data: ArrayBuffer): string => "AQID";

export const Platform = {
  isDesktopApp: true,
};

export const MarkdownRenderer = {
  render: async (_app: App, content: string, el: HTMLElement, _path: string, _component: Component) => {
    const parsed = new DOMParser().parseFromString(content, "text/html");
    el.replaceChildren(...Array.from(parsed.body.childNodes));
    (_app._testInstance as CopyHtml).processRenderSegment();
  },
};

export const debounce = (callback: () => unknown, _delay: number, _resetTimer: boolean) => callback;

export class App {
  _testInstance?: CopyCommand
}

export class Modal {
  contentEl = document.createElement("div");
  titleEl = { setText(_text: string) { } };

  constructor(_app: App) {
    Object.defineProperty(this.contentEl, "createDiv", {
      configurable: true,
      value: (options?: { cls?: string }) => {
        const element = document.createElement("div");
        if (options?.cls) element.className = options.cls;
        this.contentEl.append(element);
        return element;
      },
    });
  }

  open() { }
  close() { }
}

export function setIcon(_element: HTMLElement, _icon: string) { }