import { Shape,Numbers } from '@svgframe/core';
export class FixtureDot extends Shape {
 #x;
 constructor(id,x){super(id);this.#x=Numbers.finite(x);}
 get tag(){return 'fixture-dot';}
 move(dx,dy){Numbers.finite(dy);this.#x=Numbers.finite(this.#x+dx);}
 scale(factor){Numbers.factor(factor);this.#x=Numbers.finite(this.#x*factor);}
 clone(){const copy=new FixtureDot(this.id,this.#x);this.copyStyleTo(copy);return copy;}
 geometry(){return {x:String(this.#x)};}
 setOwnAttribute(attribute,value){if(attribute!=='x')return false;this.#x=Numbers.parse(value);return true;}
}
