import type { SessionKind, PeriodBlockRequirement } from '../types/schedule';

/** La aplicación no gestiona matrículas. Este módulo solo valida los requisitos por periodo. */
const integer=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0;
const nonempty=(x:unknown):x is string=>typeof x==='string'&&Boolean(x.trim());

export function periodRequirementStructureError(records:unknown):string|null {
  if(records===undefined)return null;
  if(!Array.isArray(records))return 'Requisitos de periodo: lista inválida';
  const ids=new Set<string>();
  for(const value of records){
    if(!value||typeof value!=='object'||Array.isArray(value))return 'Requisito de periodo inválido';
    const r=value as PeriodBlockRequirement;
    if(!nonempty(r.academicYear)||!nonempty(r.courseId)||!nonempty(r.periodId)||!nonempty(r.source)||!['S1','S2'].includes(r.semesterId)||!integer(r.startWeek)||!integer(r.endWeek)||r.startWeek<1||r.endWeek>15||r.startWeek>r.endWeek||!r.counts||typeof r.counts!=='object'||Array.isArray(r.counts)||Object.keys(r.counts).length!==3||!['normal','gran_grupo','desdoblado'].every(k=>integer(r.counts[k as SessionKind])))return 'Requisito de periodo inválido';
    if(ids.has(r.periodId))return 'Requisitos de periodo duplicados';ids.add(r.periodId);
  }
  return null;
}
