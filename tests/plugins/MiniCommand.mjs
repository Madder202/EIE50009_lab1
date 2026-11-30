export class MiniCommand {
 #name;#reply;
 constructor(name,reply='ok'){this.#name=name;this.#reply=reply;}
 get name(){return this.#name;}
 get syntax(){return this.#name;}
 get effect(){return 'query';}
 get requiresDocument(){return false;}
 prepare(tokens){if(tokens.length)throw new Error('usage: '+this.#name);return {execute:()=>typeof this.#reply==='function'?this.#reply():this.#reply};}
}
