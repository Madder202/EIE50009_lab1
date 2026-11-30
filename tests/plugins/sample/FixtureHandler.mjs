import { Numbers } from '@svgframe/core';
export class FixtureHandler {
 get name(){return 'fixture-double';}
 handles(shape,attr){return shape.kind==='fixture-dot'&&attr==='double-x';}
 apply(id,_attr,value,context){context.setDefaultAttribute(id,'x',String(Numbers.parse(value)*2));}
}
