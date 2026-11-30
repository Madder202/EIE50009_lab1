import { FixtureProvider } from './FixtureProvider.mjs';
import { FixtureCommand } from './FixtureCommand.mjs';
import { FixtureHandler } from './FixtureHandler.mjs';
import { FixtureDecorator } from './FixtureDecorator.mjs';
export class FixturePlugin {
 activate(context){
  const options=context.options;
  if(!options||typeof options!=='object'||Array.isArray(options))throw new Error('fixture expects object options');
  context.shape(new FixtureProvider());context.command(new FixtureCommand(String(options.prefix??'')));
  context.attribute(new FixtureHandler());context.decorator(new FixtureDecorator(String(options.suffix??'')));
 }
}
