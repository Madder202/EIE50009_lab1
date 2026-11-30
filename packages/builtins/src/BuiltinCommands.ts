import { ReadCommand } from './commands/ReadCommand.js';
import { SaveCommand } from './commands/SaveCommand.js';
import { CanvasCommand } from './commands/CanvasCommand.js';
import { InitCommand } from './commands/InitCommand.js';
import { CreateCommand } from './commands/CreateCommand.js';
import { MoveCommand } from './commands/MoveCommand.js';
import { ScaleCommand } from './commands/ScaleCommand.js';
import { SetCommand } from './commands/SetCommand.js';
import { DeleteCommand } from './commands/DeleteCommand.js';
import { GroupCommand } from './commands/GroupCommand.js';
import { UngroupCommand } from './commands/UngroupCommand.js';
import { AddToCommand } from './commands/AddToCommand.js';
import { FrontCommand } from './commands/FrontCommand.js';
import { BackCommand } from './commands/BackCommand.js';
import { UndoCommand } from './commands/UndoCommand.js';
import { RedoCommand } from './commands/RedoCommand.js';
import { TreeCommand } from './commands/TreeCommand.js';
import { ShowCommand } from './commands/ShowCommand.js';
import { HelpCommand } from './commands/HelpCommand.js';
import type { RegistrationContext, ShapeRegistry, DocumentDisplay } from '@svgframe/core';
import { CommandRegistration } from './CommandRegistration.js';
export class BuiltinCommands {
    static register(context: RegistrationContext, shapes: ShapeRegistry, display: DocumentDisplay, help: () => string): void {
        context.command(new CommandRegistration('read', 'read <file.svg>', 'document', false, tokens => new ReadCommand(tokens.map(t => t.value))));
        context.command(new CommandRegistration('save', 'save [file.svg]', 'document', true, tokens => new SaveCommand(tokens.map(t => t.value))));
        context.command(new CommandRegistration('canvas', 'canvas [w h]', 'document', true, tokens => new CanvasCommand(tokens.map(t => t.value))));
        context.command(new CommandRegistration('init', 'init [w] [h]', 'document', false, tokens => new InitCommand(tokens.map(t => t.value))));
        context.command(new CommandRegistration('create', 'create <type> <id> [params] [in <containerId>]', 'edit', true, tokens => new CreateCommand(tokens, shapes)));
        context.command(new CommandRegistration('move', 'move <id> <dx> <dy>', 'edit', true, tokens => new MoveCommand(tokens.map(t => t.value))));
        context.command(new CommandRegistration('scale', 'scale <id> <factor>', 'edit', true, tokens => new ScaleCommand(tokens.map(t => t.value))));
        context.command(new CommandRegistration('set', 'set <id> <attr> <value>', 'edit', true, tokens => new SetCommand(tokens.map(t => t.value))));
        context.command(new CommandRegistration('delete', 'delete <id>', 'edit', true, tokens => new DeleteCommand(tokens.map(t => t.value))));
        context.command(new CommandRegistration('group', 'group <newGid> <id1> <id2>…', 'edit', true, tokens => new GroupCommand(tokens.map(t => t.value))));
        context.command(new CommandRegistration('ungroup', 'ungroup <gid>', 'edit', true, tokens => new UngroupCommand(tokens.map(t => t.value))));
        context.command(new CommandRegistration('addto', 'addto <gid> <id>', 'edit', true, tokens => new AddToCommand(tokens.map(t => t.value))));
        context.command(new CommandRegistration('front', 'front <id>', 'edit', true, tokens => new FrontCommand(tokens.map(t => t.value))));
        context.command(new CommandRegistration('back', 'back <id>', 'edit', true, tokens => new BackCommand(tokens.map(t => t.value))));
        context.command(new CommandRegistration('undo', 'undo', 'history', true, tokens => new UndoCommand(tokens.map(t => t.value))));
        context.command(new CommandRegistration('redo', 'redo', 'history', true, tokens => new RedoCommand(tokens.map(t => t.value))));
        context.command(new CommandRegistration('tree', 'tree [id]', 'query', true, tokens => new TreeCommand(tokens.map(t => t.value), display)));
        context.command(new CommandRegistration('show', 'show <id>', 'query', true, tokens => new ShowCommand(tokens.map(t => t.value), display)));
        context.command(new CommandRegistration('help', 'help', 'query', false, tokens => new HelpCommand(tokens.map(t => t.value), help())));
    }
}
