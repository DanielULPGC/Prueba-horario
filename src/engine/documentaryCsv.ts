import type {AppState,SessionKind,SemesterId} from '../types/schedule';
import type {DocumentaryPatch} from './documentaryPatch';
import {previewDocumentaryPatch} from './documentaryPatch';
export const ATTENDANCE_CSV_HEADER='academicYear;subjectId;kind;status;count;source';
export const PERIOD_CSV_HEADER='academicYear;subjectId;courseId;semesterId;periodId;startWeek;endWeek;normal;gran_grupo;desdoblado;source';
/** Semicolon CSV, exact versioned schema. No automatic inference, deletion, or
 * conversion of the R03/R04 observational matrices. Quoted delimiters and
 * escaped quotes supported, multiline fields rejected deliberately. */
function parse(text:string):string[][]{
  if(text.length>1024*1024)throw new Error('CSV documental superior a 1 MiB');
  const lines=text.replace(/^\uFEFF/,'').split(/\r\n|\n|\r/);if(lines.length>3002)throw new Error('Demasiadas filas documentales');
  while(lines.length&&lines[lines.length-1]==='')lines.pop();
  return lines.map((line,i)=>{
    const fields:string[]=[];let field='',quoted=false,closed=false;
    function push(){if(field.length>4096)throw new Error(`Campo demasiado largo en fila ${i+1}`);fields.push(field);field='';closed=false;}
    for(let j=0;j<line.length;j++){
      const c=line[j];
      if(quoted){if(c==='"'){if(line[j+1]==='"'){field+='"';j++;}else{quoted=false;closed=true;}}else field+=c;continue;}
      if(c===';'){push();continue;}
      if(closed)throw new Error(`Texto tras comillas en fila ${i+1}`);
      if(c==='"'){if(field.length)throw new Error(`Comillas inesperadas en fila ${i+1}`);quoted=true;continue;}
      field+=c;
    }
    if(quoted)throw new Error(`Comillas sin cerrar o campo multilínea en fila ${i+1}`);push();return fields;
  });
}
const integer=(s:string)=>{if(!/^\d+$/.test(s)||!Number.isSafeInteger(Number(s)))throw new Error('Recuento entero no negativo obligatorio');return Number(s);};
const kind=(v:string):SessionKind=>{if(!['normal','gran_grupo','desdoblado'].includes(v))throw new Error('Modalidad inválida');return v as SessionKind;};
const text=(v:string)=>{if(!v.trim())throw new Error('Campo documental obligatorio vacío');return v;};
export function documentaryCsvPatch(state:AppState,raw:string):DocumentaryPatch{
  const [header,...rows]=parse(raw);if(!header||!rows.length)throw new Error('CSV sin operaciones');
  const schema=JSON.stringify(header),attendance=schema===JSON.stringify(ATTENDANCE_CSV_HEADER.split(';')),period=schema===JSON.stringify(PERIOD_CSV_HEADER.split(';'));
  if(!attendance&&!period)throw new Error('Cabecera no reconocida: utiliza una plantilla documental R06');
  const patch:DocumentaryPatch={academicYear:state.config.academicYear};
  for(const [i,row] of rows.entries())try{
    if(row.length!==header.length)throw new Error('Número incorrecto de columnas');
    if(row[0]!==state.config.academicYear)throw new Error('Curso académico distinto');
    if(attendance){const [,subjectId,k,status,count,source]=row;
      if(!['verified','estimated','unknown'].includes(status))throw new Error('Estado de matrícula inválido');
      if(status==='unknown'&&count!=='')throw new Error('Matrícula desconocida exige recuento vacío');
      (patch.attendance??=[]).push({subjectId:text(subjectId),kind:kind(k),record:status==='unknown'?{status,source:text(source)}:{status:status as 'verified'|'estimated',count:integer(count),source:text(source)}});
    }else{
      const [,subjectId,courseId,semesterId,periodId,start,end,normal,large,split,source]=row;
      if(!['S1','S2'].includes(semesterId))throw new Error('Semestre inválido');
      (patch.periods??=[]).push({subjectId:text(subjectId),periodId:text(periodId),record:{academicYear:row[0],courseId:text(courseId),semesterId:semesterId as SemesterId,periodId,startWeek:integer(start),endWeek:integer(end),counts:{normal:integer(normal),gran_grupo:integer(large),desdoblado:integer(split)},source:text(source)}});
    }
  }catch(e){throw new Error(`Fila ${i+2}: ${e instanceof Error?e.message:String(e)}`);}
  // Reuse the same trust boundary before producing an editable patch.
  previewDocumentaryPatch(state,patch);return patch;
}
