export class FixtureDecorator {
 #suffix;
 constructor(suffix){this.#suffix=suffix;}
 get name(){return 'fixture-suffix';}
 decorate(){return this.#suffix;}
}
