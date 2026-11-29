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

export { };
