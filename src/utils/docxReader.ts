import {unzipSync} from 'fflate';
import type {Sheet} from './readWorkbook';

/**
 * Lector mínimo de tablas de Word (.docx). Un .docx es un zip con XML: aquí solo se lee
 * «word/document.xml» y se convierten sus tablas en filas de texto. El archivo se trata
 * como no fiable: tamaños acotados, sin macros, sin DTD y sin ejecutar nada.
 */
const MAX_ENTRIES=2000;
const MAX_XML_BYTES=8*1024*1024;
const MAX_ROWS=3000;
const MAX_COLUMNS=60;
const MAX_TABLES=20;
const MAX_NESTING=4;

const ENTITIES:Record<string,string>={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"};
function decodeXml(text:string):string{
  return text.replace(/&(#x[0-9a-fA-F]{1,6}|#[0-9]{1,7}|[a-z]{2,4});/g,(whole,body:string)=>{
    if(body[0]!=='#')return ENTITIES[body]??whole;
    const code=body[1]==='x'||body[1]==='X'?parseInt(body.slice(2),16):parseInt(body.slice(1),10);
    return code>0&&code<0x110000&&!(code>=0xd800&&code<=0xdfff)?String.fromCodePoint(code):'';
  });
}

interface Cell{parts:string[];span:number;vMerge:'none'|'start'|'continue';}
interface Table{rows:Cell[][];row:Cell[]|null;cell:Cell|null;paragraph:string[];}

function newCell():Cell{return {parts:[],span:1,vMerge:'none'};}
const clean=(s:string)=>s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g,'').replace(/\s+/g,' ').trim();

/** Extrae las tablas de «document.xml». Pública para poder probarla sin zip. */
export function tablesFromDocumentXml(xml:string):string[][][]{
  if(/<!DOCTYPE|<!ENTITY/i.test(xml))throw Error('El documento Word contiene una declaración DTD y no se admite.');
  const finished:string[][][]=[];
  const stack:Table[]=[];
  let inText=false,fallback=0,from=0;
  const tag=/<(\/?)([A-Za-z][\w.-]*:[\w.-]+)((?:\s[^>]*?)?)(\/?)>/g;

  const closeParagraph=(table:Table)=>{
    if(!table.cell)return;
    const text=clean(table.paragraph.join(''));
    if(text)table.cell.parts.push(text);
    table.paragraph=[];
  };
  const flat=(rows:string[][])=>rows.map(r=>r.filter(Boolean).join(' · ')).filter(Boolean).join(' / ');

  function closeTable(){
    const table=stack.pop() as Table;
    const rows:string[][]=[];
    const carried:string[]=[];
    for(const r of table.rows){
      const out:string[]=[];
      for(const c of r){
        const text=c.parts.join(' / ');
        const col=out.length;
        // Combinación vertical: la celda continuada repite el valor de la fila superior.
        const value=c.vMerge==='continue'?(carried[col]??''):text;
        carried[col]=value;
        out.push(value);
        for(let i=1;i<c.span&&out.length<MAX_COLUMNS;i++){out.push('');carried[out.length-1]='';}
      }
      if(out.length>MAX_COLUMNS)throw Error(`Una tabla del documento Word tiene más de ${MAX_COLUMNS} columnas.`);
      rows.push(out);
    }
    const parent=stack[stack.length-1];
    if(parent?.cell){parent.paragraph.push(' '+flat(rows)+' ');return;} // tabla anidada: se aplana
    finished.push(rows);
    if(finished.length>MAX_TABLES)throw Error(`El documento Word tiene más de ${MAX_TABLES} tablas.`);
  }

  for(let m=tag.exec(xml);m;m=tag.exec(xml)){
    const [whole,closing,name,attrs,selfClosing]=m;
    const top=stack[stack.length-1];
    if(inText&&top&&m.index>from)top.paragraph.push(decodeXml(xml.slice(from,m.index)));
    from=m.index+whole.length;
    inText=false;
    if(name==='mc:Fallback'){fallback+=closing?-1:selfClosing?0:1;continue;}
    if(fallback>0)continue; // contenido alternativo duplicado de cuadros de texto
    switch(name){
      case 'w:tbl':
        if(closing){if(top)closeTable();}
        else if(!selfClosing){
          if(stack.length>=MAX_NESTING)throw Error('Tablas anidadas con demasiada profundidad.');
          stack.push({rows:[],row:null,cell:null,paragraph:[]});
        }
        break;
      case 'w:tr':
        if(!top)break;
        if(closing){if(top.row){top.rows.push(top.row);top.row=null;if(top.rows.length>MAX_ROWS)throw Error(`El documento Word tiene más de ${MAX_ROWS} filas de tabla.`);}}
        else if(!selfClosing)top.row=[];
        break;
      case 'w:tc':
        if(!top)break;
        if(closing){closeParagraph(top);if(top.row&&top.cell)top.row.push(top.cell);top.cell=null;}
        else if(!selfClosing){top.cell=newCell();top.paragraph=[];}
        break;
      case 'w:gridSpan':{
        const v=/w:val="(\d{1,3})"/.exec(attrs);
        if(top?.cell&&v)top.cell.span=Math.min(MAX_COLUMNS,Math.max(1,Number(v[1])));
        break;}
      case 'w:vMerge':
        if(top?.cell)top.cell.vMerge=/w:val="restart"/.test(attrs)?'start':'continue';
        break;
      case 'w:p':
        if(top&&closing)closeParagraph(top);
        break;
      case 'w:t':
        inText=!closing&&!selfClosing;
        break;
      case 'w:br':case 'w:cr':
        if(top&&!closing)closeParagraph(top); // un salto de línea separa líneas, igual que un párrafo
        break;
      case 'w:tab':
        if(top&&!closing)top.paragraph.push(' ');
        break;
      case 'w:noBreakHyphen':
        if(top&&!closing)top.paragraph.push('-');
        break;
      default:
    }
  }
  if(stack.length)throw Error('El documento Word está incompleto o dañado (tabla sin cerrar).');
  return finished;
}

/** Quita filas de título (una sola celda con texto) delante del encabezado real. */
function withoutTitleRows(rows:string[][]):string[][]{
  const filled=(r:string[])=>r.filter(v=>v.trim()).length;
  if(!rows.some(r=>filled(r)>=2))return rows;
  let i=0;
  while(i<rows.length&&filled(rows[i])<=1&&i<5)i++;
  return rows.slice(i);
}

export function docxSheets(buffer:ArrayBuffer|Uint8Array,fileName:string):Sheet[]{
  const bytes=buffer instanceof Uint8Array?buffer:new Uint8Array(buffer);
  if(bytes.length>=8&&bytes[0]===0xd0&&bytes[1]===0xcf&&bytes[2]===0x11&&bytes[3]===0xe0)
    throw Error(`${fileName}: es un Word antiguo (.doc) o un documento protegido con contraseña. Ábralo en Word y use «Guardar como» .docx sin contraseña.`);
  if(bytes.length<4||bytes[0]!==0x50||bytes[1]!==0x4b)
    throw Error(`${fileName}: no es un documento Word (.docx) válido.`);
  let names=0,macros=false,tooBig=false;
  let files:Record<string,Uint8Array>;
  try{
    files=unzipSync(bytes,{filter:f=>{
      names++;
      if(/(^|\/)vbaProject\.bin$/i.test(f.name))macros=true;
      if(f.name==='word/document.xml'&&f.originalSize>MAX_XML_BYTES)tooBig=true;
      return f.name==='word/document.xml'&&f.originalSize<=MAX_XML_BYTES&&names<=MAX_ENTRIES;
    }});
  }catch{
    throw Error(`${fileName}: el documento Word está dañado o no se puede descomprimir.`);
  }
  if(macros)throw Error(`${fileName}: contiene macros y no se admite. Guárdelo como .docx sin macros.`);
  if(names>MAX_ENTRIES)throw Error(`${fileName}: estructura interna anómala (demasiados elementos).`);
  if(tooBig)throw Error(`${fileName}: el contenido del documento es demasiado grande.`);
  const doc=files['word/document.xml'];
  if(!doc)throw Error(`${fileName}: no contiene «word/document.xml»; no parece un documento Word.`);
  if(doc.length>MAX_XML_BYTES)throw Error(`${fileName}: el contenido del documento es demasiado grande.`);
  const tables=tablesFromDocumentXml(new TextDecoder('utf-8',{fatal:false}).decode(doc))
    .map(withoutTitleRows).filter(t=>t.some(r=>r.some(v=>v.trim())));
  if(!tables.length)throw Error(`${fileName}: el documento Word no contiene ninguna tabla. Los datos deben ir en una tabla, con una fila de encabezado (por ejemplo: asignatura, grupo, semestre, docente).`);
  const total=tables.reduce((n,t)=>n+t.length,0);
  if(total>MAX_ROWS)throw Error(`${fileName}: más de ${MAX_ROWS} filas de tabla.`);
  return tables.map((data,i)=>({sheet:`Tabla ${i+1}`,data}));
}

export const readDocx=async(buffer:ArrayBuffer,fileName:string):Promise<Sheet[]>=>docxSheets(buffer,fileName);
