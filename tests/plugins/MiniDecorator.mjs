export class MiniDecorator {
 #name;#suffix;
 constructor(name,suffix){this.#name=name;this.#suffix=suffix;}
 get name(){return this.#name;}
 decorate(){return this.#suffix;}
}
