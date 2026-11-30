import { Numbers } from '@svgframe/core';
import { FixtureDot } from './FixtureDot.mjs';
export class FixtureProvider {
 get name(){return 'fixture-dot';}
 get syntax(){return 'fixture-dot x';}
 create(id,args){if(args.length!==1)throw new Error('usage: fixture-dot x');return new FixtureDot(id,Numbers.parse(args[0]));}
 read(request){if(request.children.length||request.text.trim())throw new Error('invalid fixture element');const dot=new FixtureDot(request.id,0);for(const [key,value] of Object.entries(request.attributes))if(key!=='id')dot.setAttribute(key,value);return dot;}
}
