export type DownloadExtension = 'webm'|'wav'|'png'|'srt'|'rewind.json'|'rewindpack';
/** Un nombre portátil sin separadores de ruta ni extensiones inyectadas. */
export function downloadFilename(name:string,extension:DownloadExtension):string {
  const stem=name.slice(0,256).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9_-]+/gi,'-').replace(/^-+|-+$/g,'').slice(0,100);
  const safe=/^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(stem)?`rewind-${stem}`:stem;
  return `${safe||'rewind'}.${extension}`;
}
