/** Solo los tres activos locales explícitos del motor pueden consultarse desde el worker. */
export function allowedPersonAsset(input:string,method:string,base:string,allowed:ReadonlySet<string>):boolean {
 try{const url=new URL(input,base);return method.toUpperCase()==='GET'&&url.origin===new URL(base).origin&&allowed.has(url.href);}catch{return false;}
}
