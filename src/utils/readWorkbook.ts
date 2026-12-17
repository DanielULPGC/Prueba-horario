import readXlsxFile from 'read-excel-file/browser';
import {readXls} from './xlsLegacy';
import {readDocx} from './docxReader';
import {decodeCsv,parseTeacherCsv} from '../engine/teacherImport';

export type Sheet={sheet:string;data:unknown[][]};

/** Lee .xlsx, .xls, .csv o las tablas de un .docx y devuelve sus hojas. */
export async function readWorkbook(file:File):Promise<Sheet[]>{
  const name=file.name.toLowerCase();
  if(name.endsWith('.csv'))return [{sheet:'csv',data:parseTeacherCsv(decodeCsv(await file.arrayBuffer()))}];
  if(name.endsWith('.xls'))return readXls(await file.arrayBuffer());
  if(name.endsWith('.docx'))return readDocx(await file.arrayBuffer(),file.name);
  if(name.endsWith('.xlsx'))return await readXlsxFile(file);
  throw Error(`${file.name}: formato no admitido. Use .xlsx, .xls, .csv o .docx.`);
}
