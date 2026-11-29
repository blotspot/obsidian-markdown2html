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