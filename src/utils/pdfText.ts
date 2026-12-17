/**
 * Lectura de texto de un PDF en el propio navegador (pdf.js de Mozilla, copia sin modificar en
 * public/vendor/pdfjs, ver LEEME.md allí). Se carga solo al elegir un PDF y el fichero no sale del equipo.
 */
export const PDF_LIMITS={bytes:5*1024*1024,pages:40,chars:200_000};

type PdfItem={str?:string;transform?:number[]};
type PdfPage={getTextContent:()=>Promise<{items:PdfItem[]}>;cleanup?:()=>void};
type PdfDoc={numPages:number;getPage:(n:number)=>Promise<PdfPage>;destroy?:()=>Promise<void>};
type PdfLib={
 GlobalWorkerOptions:{workerSrc:string};
 getDocument:(o:Record<string,unknown>)=>{promise:Promise<PdfDoc>;destroy?:()=>Promise<void>};
};

let loading:Promise<PdfLib>|null=null;
function loadLib():Promise<PdfLib>{
 loading??=(async()=>{
  const base=new URL('vendor/pdfjs/',document.baseURI).href;
  const lib=await import(/* @vite-ignore */`${base}pdf.min.mjs`) as PdfLib;
  lib.GlobalWorkerOptions.workerSrc=`${base}pdf.worker.min.mjs`;
  return lib;
 })().catch(e=>{loading=null;throw e;});
 return loading;
}

/** Agrupa los fragmentos de texto en líneas: de arriba abajo y, dentro de cada línea, de izquierda a derecha. */
export function linesFromItems(items:PdfItem[]):string[]{
 const cells=items.filter(i=>i.str&&i.str.trim()&&i.transform&&i.transform.length>=6)
  .map(i=>({text:i.str!.trim(),x:i.transform![4],y:i.transform![5]}))
  .sort((a,b)=>b.y-a.y||a.x-b.x);
 const rows:{y:number;cells:typeof cells}[]=[];
 for(const c of cells){
  const row=rows.find(r=>Math.abs(r.y-c.y)<=3);
  if(row)row.cells.push(c);else rows.push({y:c.y,cells:[c]});
 }
 return rows.sort((a,b)=>b.y-a.y).map(r=>r.cells.sort((a,b)=>a.x-b.x).map(c=>c.text).join(' '));
}

/** Libera el documento; según la versión, el método está en la tarea de carga o en el propio documento. */
function close(...owners:{destroy?:()=>unknown}[]){
 for(const o of owners){
  if(typeof o.destroy!=='function')continue;
  try{void Promise.resolve(o.destroy()).catch(()=>undefined);}catch{/* nada que liberar */}
  return;
 }
}

export async function readPdfLines(file:File):Promise<string[]>{
 if(file.size>PDF_LIMITS.bytes)throw new Error(`El PDF pesa ${(file.size/1048576).toFixed(1)} MB; el máximo admitido es ${PDF_LIMITS.bytes/1048576} MB.`);
 const data=new Uint8Array(await file.arrayBuffer());
 if(String.fromCharCode(...data.slice(0,5))!=='%PDF-')throw new Error('El fichero no es un PDF.');
 let lib:PdfLib;
 try{lib=await loadLib();}
 catch{throw new Error('No se ha podido cargar el lector de PDF. Compruebe la conexión e inténtelo de nuevo.');}
 const task=lib.getDocument({data,isEvalSupported:false,enableXfa:false,disableFontFace:true,useSystemFonts:false,disableAutoFetch:true,disableStream:true});
 let doc:PdfDoc;
 try{doc=await task.promise;}
 catch(e){
  const name=(e as {name?:string}).name;
  throw new Error(name==='PasswordException'?'El PDF está protegido con contraseña.':'No se ha podido leer el PDF: está dañado o tiene un formato no admitido.');
 }
 try{
  if(doc.numPages>PDF_LIMITS.pages)throw new Error(`El PDF tiene ${doc.numPages} páginas; el máximo admitido es ${PDF_LIMITS.pages}.`);
  const lines:string[]=[];
  let chars=0;
  for(let n=1;n<=doc.numPages;n++){
   const page=await doc.getPage(n);
   const content=await page.getTextContent();
   for(const line of linesFromItems(content.items)){
    chars+=line.length;
    if(chars>PDF_LIMITS.chars)throw new Error('El PDF contiene demasiado texto para ser un calendario académico.');
    lines.push(line);
   }
   page.cleanup?.();
  }
  if(lines.length===0)throw new Error('El PDF no contiene texto (parece una imagen escaneada). Descargue la versión original del calendario.');
  return lines;
 }finally{close(task,doc);}
}
