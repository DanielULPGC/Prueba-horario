/**
 * Lector mínimo de libros Excel 97-2003 (.xls, BIFF8 en contenedor OLE2).
 * Solo extrae textos y números de las celdas: no evalúa fórmulas ni ejecuta macros.
 */
export type XlsSheet={sheet:string;data:(string|number|null)[][]};

const MAX_CELLS=200_000;
const END=0xfffffffa;

function workbookStream(bytes:Uint8Array):Uint8Array{
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const u32=(o:number)=>view.getUint32(o,true);
  if(bytes.length<512||u32(0)!==0xe011cfd0||u32(4)!==0xe11ab1a1)throw Error('no-ole');
  const size=1<<view.getUint16(30,true);
  if(size!==512&&size!==4096)throw Error('sector');
  const total=Math.ceil(bytes.length/size);
  const sector=(n:number)=>{const start=(n+1)*size;if(start>=bytes.length)throw Error('rango');return bytes.subarray(start,start+size);};
  const words=(data:Uint8Array)=>{const d=new DataView(data.buffer,data.byteOffset,data.byteLength);return Array.from({length:data.length>>2},(_,i)=>d.getUint32(i*4,true));};

  const difat=Array.from({length:109},(_,i)=>u32(76+i*4));
  for(let next=u32(68),i=0;next<END&&i<total;i++){const list=words(sector(next));next=list.pop()!;difat.push(...list);}
  const fat=difat.filter(n=>n<END).slice(0,total).flatMap(n=>words(sector(n)));

  const join=(parts:Uint8Array[])=>{const out=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));let o=0;for(const p of parts){out.set(p,o);o+=p.length;}return out;};
  const chain=(start:number,table:number[],read:(n:number)=>Uint8Array,limit:number)=>{
    const parts:Uint8Array[]=[];
    for(let n=start;n<END;n=table[n]){if(parts.length>limit||n===undefined)throw Error('cadena');parts.push(read(n));}
    return join(parts);
  };

  const directory=chain(u32(48),fat,sector,total);
  const entries=Array.from({length:directory.length>>7},(_,i)=>{
    const e=directory.subarray(i*128,i*128+128),d=new DataView(e.buffer,e.byteOffset,128);
    const length=Math.max(0,Math.min(64,d.getUint16(64,true))-2);
    return {name:new TextDecoder('utf-16le').decode(e.subarray(0,length)),type:e[66],start:d.getUint32(116,true),size:d.getUint32(120,true)};
  });
  const book=entries.find(e=>e.type===2&&(e.name==='Workbook'||e.name==='Book'));
  if(!book)throw Error('sin-libro');
  if(book.size>=u32(56))return chain(book.start,fat,sector,total).subarray(0,book.size);
  const root=entries.find(e=>e.type===5)!;
  const mini=chain(root.start,fat,sector,total);
  const miniFat=words(chain(u32(60),fat,sector,total));
  return chain(book.start,miniFat,n=>mini.subarray(n*64,n*64+64),mini.length>>6).subarray(0,book.size);
}

type Rec={id:number;data:Uint8Array;at:number};
function records(stream:Uint8Array):Rec[]{
  const out:Rec[]=[];
  for(let o=0;o+4<=stream.length;){
    const id=stream[o]|stream[o+1]<<8,length=stream[o+2]|stream[o+3]<<8;
    out.push({id,data:stream.subarray(o+4,o+4+length),at:o});
    o+=4+length;
  }
  return out;
}
const view=(d:Uint8Array)=>new DataView(d.buffer,d.byteOffset,d.byteLength);

/** Tabla de textos compartidos; una cadena puede continuar en el registro siguiente. */
function sharedStrings(segments:Uint8Array[]):string[]{
  let s=0,o=8;
  const end=()=>s>=segments.length;
  const byte=()=>{while(!end()&&o>=segments[s].length){s++;o=0;}if(end())throw Error('sst');return segments[s][o++];};
  const word=()=>byte()|byte()<<8;
  const count=view(segments[0]).getUint32(4,true);
  if(count>MAX_CELLS)throw Error('sst');
  const out:string[]=[];
  for(let i=0;i<count;i++){
    const length=word();let flags=byte();
    const runs=flags&8?word():0,extra=flags&4?word()+word()*65536:0;
    let text='';
    for(let c=0;c<length;c++){
      if(o>=segments[s].length){s++;o=0;flags=byte();}
      text+=String.fromCharCode(flags&1?word():byte());
    }
    for(let skip=runs*4+extra;skip>0;skip--)byte();
    out.push(text);
  }
  return out;
}

function inlineString(d:Uint8Array,o:number,length:number):string{
  const wide=d[o]&1;
  let text='';
  for(let i=0;i<length;i++)text+=String.fromCharCode(wide?d[o+1+i*2]|d[o+2+i*2]<<8:d[o+1+i]);
  return text;
}

function rk(value:number):number{
  let n:number;
  if(value&2)n=value>>2;
  else{const d=new DataView(new ArrayBuffer(8));d.setUint32(4,(value&0xfffffffc)>>>0,true);n=d.getFloat64(0,true);}
  return value&1?n/100:n;
}

function parse(bytes:Uint8Array):XlsSheet[]{
  const list=records(workbookStream(bytes));
  if(list[0]?.id!==0x809||view(list[0].data).getUint16(0,true)!==0x600)throw Error('version');
  const names:{name:string;at:number}[]=[];let strings:string[]=[];
  for(let i=0;i<list.length&&list[i].id!==0x0a;i++){
    const {id,data}=list[i];
    if(id===0x2f)throw Error('cifrado');
    if(id===0x85&&data[5]===0)names.push({at:view(data).getUint32(0,true),name:inlineString(data,7,data[6])});
    if(id===0xfc){const parts=[data];while(list[i+1]?.id===0x3c)parts.push(list[++i].data);strings=sharedStrings(parts);}
  }
  const byOffset=new Map(list.map((r,i)=>[r.at,i]));
  let cells=0;
  return names.slice(0,30).map(({name,at})=>{
    const values=new Map<number,string|number>();let rows=0,cols=0,depth=0,pending=-1;
    const set=(row:number,col:number,value:string|number)=>{
      if(col>255)return;
      if(++cells>MAX_CELLS)throw Error('tamano');
      values.set(row*256+col,value);rows=Math.max(rows,row+1);cols=Math.max(cols,col+1);
    };
    for(let i=byOffset.get(at)??list.length;i<list.length;i++){
      const {id,data}=list[i],d=view(data);
      if(id===0x809){depth++;continue;}
      if(id===0x0a){if(--depth<=0)break;continue;}
      if(depth!==1)continue;
      if(id===0x207&&pending>=0){set(Math.floor(pending/256),pending%256,inlineString(data,2,d.getUint16(0,true)));pending=-1;continue;}
      if(![0xfd,0x203,0x27e,0xbd,0x204,0x06].includes(id))continue;
      const row=d.getUint16(0,true),col=d.getUint16(2,true);
      if(id===0xfd)set(row,col,strings[d.getUint32(6,true)]??'');
      else if(id===0x203)set(row,col,d.getFloat64(6,true));
      else if(id===0x27e)set(row,col,rk(d.getUint32(6,true)));
      else if(id===0xbd)for(let k=0;4+k*6+6<=data.length-2;k++)set(row,col+k,rk(d.getUint32(4+k*6+2,true)));
      else if(id===0x204)set(row,col,inlineString(data,8,d.getUint16(6,true)));
      else if(d.getUint16(12,true)!==0xffff)set(row,col,d.getFloat64(6,true));
      else if(data[6]===0)pending=row*256+col;
    }
    if(rows*cols>MAX_CELLS*2)throw Error('tamano');
    return {sheet:name,data:Array.from({length:rows},(_,r)=>Array.from({length:cols},(_,c)=>values.get(r*256+c)??null))};
  });
}

export function readXls(buffer:ArrayBuffer):XlsSheet[]{
  try{return parse(new Uint8Array(buffer));}
  catch(e){
    const code=e instanceof Error?e.message:'';
    if(code==='cifrado')throw Error('El archivo .xls está protegido con contraseña. Guárdelo sin contraseña.');
    if(code==='tamano')throw Error('El libro .xls es demasiado grande.');
    throw Error('No se puede leer este .xls. Ábralo en Excel y guárdelo como .xlsx.');
  }
}
