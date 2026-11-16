/** Native TypeScript Outline observation fixture; no SVG provider involved. */
export class OutlineDemo {
  #title = 'before';
  getTitle(): string {
    return this.#title;
  }
  updateTitle(value: string): void {
    this.#title = value;
  }
}
