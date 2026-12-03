// Some Windows automation accounts have no profile entry. TS loaders only need a stable temp-folder name.
const os=require('node:os');
if(process.platform==='win32'){
 try{os.userInfo();}
 catch(error){
  if(error.info?.syscall!=='uv_os_get_passwd')throw error;
  const info={uid:-1,gid:-1,username:process.env.USERNAME||'windows-user',homedir:os.homedir(),shell:null};
  os.userInfo=(options)=>options?.encoding==='buffer'?Object.fromEntries(Object.entries(info).map(([key,value])=>[key,typeof value==='string'?Buffer.from(value):value])):{...info};
  require('node:module').syncBuiltinESMExports();
 }
}
