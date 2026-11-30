declare global {
  interface Array<T> {
    contains(value: T): boolean;
  }
  interface Window {
    createDiv(options?: DomElementInfo | string): HTMLDivElement;
  }
  interface HTMLElement {
    empty(): void;
    addClasses(classes: Iterable<string>): void;
  }
}

Object.defineProperty(Array.prototype, "contains", {
  configurable: true,
  value<T>(this: T[], value: T) {
    return this.includes(value);
  },
});

if (!window.createDiv) {
  window.createDiv = () => document.createElement("div") as HTMLDivElement;
}

Object.defineProperty(HTMLElement.prototype, "empty", {
  configurable: true,
  value(this: HTMLElement) {
    this.replaceChildren();
  },
});

Object.defineProperty(HTMLElement.prototype, "addClasses", {
  configurable: true,
  value(this: HTMLElement, classes: Iterable<string>) {
    for (const cls of classes) this.classList.add(cls);
  },
});

export { };
