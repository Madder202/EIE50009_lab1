const fs=require('node:fs');const path=require('node:path');const vscode=require('vscode');
exports.run=async function(){
 const report=path.resolve(__dirname,'../reports/host-suite.json');const suites=[];
 fs.mkdirSync(path.dirname(report),{recursive:true});
 try{
  for(const name of ['fileDecorationHost','outlineHost','editingHost']){await require('./'+name+'.cjs').run();suites.push(name);}
  fs.writeFileSync(report,JSON.stringify({passed:true,vscode:vscode.version,suites,visualInspection:false},null,2)+'\n');
 }catch(error){fs.writeFileSync(report,JSON.stringify({passed:false,suites,error:String(error)},null,2)+'\n');throw error;}
};
