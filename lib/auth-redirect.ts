export function safeReturnPath(path:string|null,origin:string):string|null {
 if(!path?.startsWith('/')||path.startsWith('//')||path.includes('\\'))return null
 try {const target=new URL(path,origin);return target.origin===origin?target.pathname+target.search+target.hash:null}catch{return null}
}
