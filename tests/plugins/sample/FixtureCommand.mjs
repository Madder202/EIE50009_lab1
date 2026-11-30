import { FixturePreparedEcho } from './FixturePreparedEcho.mjs';
export class FixtureCommand {
 #prefix;
 constructor(prefix){this.#prefix=prefix;}
 get name(){return 'fixture-echo';}
 get syntax(){return 'fixture-echo <word>';}
 get effect(){return 'query';}
 get requiresDocument(){return false;}
 prepare(tokens){if(tokens.length!==1)throw new Error('usage: fixture-echo <word>');return new FixturePreparedEcho(this.#prefix+tokens[0].value);}
}
