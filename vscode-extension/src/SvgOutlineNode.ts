/** A source element, deliberately independent of the editable CLI model. */
export class SvgOutlineNode {
  readonly #tag: string;
  readonly #id: string | undefined;
  readonly #start: number;
  readonly #selectionStart: number;
  readonly #selectionEnd: number;
  #end: number;
  readonly #children: SvgOutlineNode[] = [];
  constructor(tag: string, id: string | undefined, start: number) {
    this.#tag = tag; this.#id = id; this.#start = start;
    this.#selectionStart = start + 1; this.#selectionEnd = start + 1 + tag.length;
    this.#end = this.#selectionEnd;
  }
  get tag(): string { return this.#tag; }
  get name(): string { return this.#id ? `${this.#tag}#${this.#id}` : this.#tag; }
  get start(): number { return this.#start; }
  get end(): number { return this.#end; }
  get selectionStart(): number { return this.#selectionStart; }
  get selectionEnd(): number { return this.#selectionEnd; }
  children(): readonly SvgOutlineNode[] { return [...this.#children]; }
  append(child: SvgOutlineNode): void { this.#children.push(child); }
  close(end: number): void {
    if (end < this.#selectionEnd) throw new Error('invalid source range');
    this.#end = end;
  }
}
