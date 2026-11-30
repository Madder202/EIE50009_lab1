export class FixturePreparedEcho {
 #message;
 constructor(message){this.#message=message;}
 execute(){return this.#message;}
}
