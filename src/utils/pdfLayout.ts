/**
 * Geometría de una página de PDF: texto con su posición y filetes (bordes finos) de las tablas.
 * Las tablas de exámenes de la Facultad tienen celdas combinadas (varios grupos o asignaturas bajo una fecha),
 * y solo con el texto en líneas no se sabe a qué fila pertenece cada dato; los bordes sí lo dicen.
 * Funciones puras: no tocan el navegador, de modo que se prueban con datos sintéticos.
 */
export type LayoutToken={text:string;x:number;y:number;w:number;h:number};
/** Caja de un filete: bordes horizontales (alto casi nulo) o verticales (ancho casi nulo). */
export type LayoutRule={x0:number;y0:number;x1:number;y1:number};
export type PageLayout={tokens:LayoutToken[];rules:LayoutRule[]};

/** Códigos de operación de pdf.js que se usan (los da la propia biblioteca al cargarla). */
export type PdfOps={save:number;restore:number;transform:number;constructPath:number;stroke:number;closeStroke:number;fill:number;eoFill:number;fillStroke:number;eoFillStroke:number;closeFillStroke:number;closeEOFillStroke:number};
/** Operación simplificada: [código, datos]. Datos: [operación de pintado, x0, y0, x1, y1] en constructPath (pdf.js 6 trae el pintado dentro), matriz de 6 en transform. */
export type SimpleOp=[number,number[]|null];

export const THIN=3;       // grosor máximo (pt) de un filete
export const MIN_RULE=4;   // longitud mínima (pt) para que cuente como filete

type Matrix=[number,number,number,number,number,number];
const mul=(a:Matrix,b:Matrix):Matrix=>[
 a[0]*b[0]+a[2]*b[1],a[1]*b[0]+a[3]*b[1],
 a[0]*b[2]+a[2]*b[3],a[1]*b[2]+a[3]*b[3],
 a[0]*b[4]+a[2]*b[5]+a[4],a[1]*b[4]+a[3]*b[5]+a[5]];

/** Filetes de una página a partir de sus operaciones gráficas: rellenos o trazos de caja muy fina. */
export function rulesFromOps(ops:SimpleOp[],OPS:PdfOps):LayoutRule[]{
 const painting=new Set([OPS.stroke,OPS.closeStroke,OPS.fill,OPS.eoFill,OPS.fillStroke,OPS.eoFillStroke,OPS.closeFillStroke,OPS.closeEOFillStroke]);
 const rules:LayoutRule[]=[];
 let ctm:Matrix=[1,0,0,1,0,0];const stack:Matrix[]=[];
 for(const [code,data] of ops){
  if(code===OPS.save){stack.push(ctm);continue;}
  if(code===OPS.restore){ctm=stack.pop()??[1,0,0,1,0,0];continue;}
  if(code===OPS.transform&&data&&data.length>=6){ctm=mul(ctm,data.slice(0,6) as Matrix);continue;}
  if(code!==OPS.constructPath||!data||data.length<5||!painting.has(data[0]))continue;
  const [,ax,ay,bx,by]=data;
  const xs:number[]=[],ys:number[]=[];
  for(const [px,py] of [[ax,ay],[bx,ay],[ax,by],[bx,by]]){xs.push(ctm[0]*px+ctm[2]*py+ctm[4]);ys.push(ctm[1]*px+ctm[3]*py+ctm[5]);}
  const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
  const w=x1-x0,h=y1-y0;
  if((h<=THIN&&w>=MIN_RULE)||(w<=THIN&&h>=MIN_RULE))rules.push({x0,y0,x1,y1});
 }
 return rules;
}

export function tokensFromItems(items:{str?:string;transform?:number[];width?:number;height?:number}[]):LayoutToken[]{
 const out:LayoutToken[]=[];
 for(const i of items){
  if(!i.str||!i.str.trim()||!i.transform||i.transform.length<6)continue;
  out.push({text:i.str.trim(),x:i.transform[4],y:i.transform[5],w:i.width??0,h:i.height??0});
 }
 return out;
}
