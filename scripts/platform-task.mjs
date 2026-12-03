import {spawn} from 'node:child_process';
import {readFileSync,rmSync,mkdirSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const task=process.argv[2];
const linux={install:['scripts/install-ci.sh'],build:['scripts/build-verified.sh'],dev:['scripts/sites-env.sh','--','vite'],generate:['scripts/sites-env.sh','--','drizzle-kit','generate']};
if(!linux[task])throw new Error('Unknown project task');
let command,args;
if(process.platform!=='win32'){command='bash';args=linux[task];}
else if(task==='install'){
 mkdirSync(path.join(root,'.sites-runtime'),{recursive:true});
 command=process.execPath;args=[process.env.npm_execpath,'ci','--cache',path.join(root,'.sites-runtime/npm-cache')];
 if(!args[0])throw new Error('Run installation through npm run install:ci');
}else{
 const name=task==='build'?'vinext':task==='generate'?'drizzle-kit':'vite';
 const pkg=JSON.parse(readFileSync(path.join(root,'node_modules',name,'package.json'),'utf8'));
 const bin=typeof pkg.bin==='string'?pkg.bin:pkg.bin[name]||Object.values(pkg.bin)[0];
 command=process.execPath;args=['--require',path.join(root,'scripts/windows-user-info.cjs'),path.join(root,'node_modules',name,bin),...(task==='build'?['build']:task==='generate'?['generate']:['--host','127.0.0.1'])];
 if(task==='build'){
  const generated=path.resolve(root,'dist');
  if(path.dirname(generated)!==root)throw new Error('Unexpected build output path');
  rmSync(generated,{recursive:true,force:true});
 }
}
if(task==='dev')args=[...args,...process.argv.slice(3)];
const child=spawn(command,args,{cwd:root,stdio:'inherit',windowsHide:true,env:{...process.env,WRANGLER_WRITE_LOGS:'false',WRANGLER_LOG_PATH:'.wrangler/logs',MINIFLARE_REGISTRY_PATH:'.wrangler/registry'}});
child.on('error',e=>{console.error(e.message);process.exitCode=1;});child.on('exit',code=>process.exitCode=code??1);
