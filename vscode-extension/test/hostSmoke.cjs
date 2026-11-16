const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vscode = require('vscode');

exports.run = async function () {
  const resultPath = path.resolve(__dirname, '../reports/host-smoke.json');
  fs.mkdirSync(path.dirname(resultPath), { recursive: true });
  try {
    const extension = vscode.extensions.getExtension('eie50009-lab.eie50009-svg-tools');
    assert.ok(extension, 'development extension discovered');
    await extension.activate();
    assert.equal(extension.isActive, true);
    const commands = await vscode.commands.getCommands(true);
    assert.ok(commands.includes('eie50009Svg.showStatus'), 'status command registered');
    fs.writeFileSync(resultPath, JSON.stringify({ passed: true, vscode: vscode.version,
      checks: ['extension discovered', 'activate completed', 'isActive true', 'status command registered'] }, null, 2) + '\n');
  } catch (error) {
    fs.writeFileSync(resultPath, JSON.stringify({ passed: false, error: String(error) }, null, 2));
    throw error;
  }
};
