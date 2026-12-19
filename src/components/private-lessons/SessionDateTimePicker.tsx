import { CalendarDays, Clock3 } from "lucide-react";

const TIMES = ["09:00","10:00","11:00","12:00","13:00","14:00","15:00","16:00","17:00","18:00","19:00","20:00","21:00"];

function iso(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
}
export function formatArabicDate(value: string) {
  if (!value) return "";
  return new Intl.DateTimeFormat("ar-EG", { weekday:"long", day:"numeric", month:"long", year:"numeric" }).format(new Date(`${value}T12:00:00`));
}
export function formatArabicTime(value: string) {
  if (!value) return "";
  const [h,m] = value.split(":").map(Number);
  return new Intl.DateTimeFormat("ar-EG", { hour:"numeric", minute:"2-digit", hour12:true }).format(new Date(2000,0,1,h,m));
}

export default function SessionDateTimePicker({ date, time, onDate, onTime }: { date:string; time:string; onDate:(v:string)=>void; onTime:(v:string)=>void }) {
  const days = Array.from({length:14}, (_,i)=>{ const d=new Date(); d.setDate(d.getDate()+i); return d; });
  return (
    <div className="space-y-4">
      <div>
        <p className="mb-2 flex items-center gap-2 text-sm font-bold"><CalendarDays className="h-4 w-4 text-[#087BC0]" /> اختر يوم الحصة</p>
        <div className="flex gap-2 overflow-x-auto pb-2" dir="rtl">
          {days.map(d=>{ const v=iso(d); const active=date===v; return (
            <button key={v} type="button" onClick={()=>onDate(v)} aria-pressed={active}
              className={`min-w-[76px] rounded-2xl border px-3 py-2.5 text-center transition ${active?"border-[#087BC0] bg-gradient-to-b from-[#087BC0] to-[#102F78] text-white shadow-md":"border-border bg-background hover:border-[#13B9CE]"}`}>
              <span className="block text-xs font-bold">{new Intl.DateTimeFormat("ar-EG",{weekday:"short"}).format(d)}</span>
              <span className="block text-lg font-extrabold leading-tight">{d.getDate()}</span>
              <span className="block text-[11px] opacity-80">{new Intl.DateTimeFormat("ar-EG",{month:"short"}).format(d)}</span>
            </button>)})}
        </div>
        <input type="date" value={date} min={iso(new Date())} onChange={e=>onDate(e.target.value)} className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3 text-sm" aria-label="أو اختر تاريخًا آخر" />
      </div>
      <div>
        <p className="mb-2 flex items-center gap-2 text-sm font-bold"><Clock3 className="h-4 w-4 text-[#F28A13]" /> اختر وقت الحصة</p>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {TIMES.map(t=>{ const active=time===t; return (
            <button key={t} type="button" onClick={()=>onTime(t)} aria-pressed={active}
              className={`rounded-xl border px-2 py-2.5 text-sm font-bold transition ${active?"border-[#F28A13] bg-gradient-to-l from-[#F28A13] to-amber-500 text-white shadow-md":"border-border bg-background hover:border-[#F28A13]"}`}>
              {formatArabicTime(t)}
            </button>)})}
        </div>
        <input type="time" value={time} onChange={e=>onTime(e.target.value)} className="mt-2 h-10 w-full rounded-md border border-input bg-background px-3 text-sm" aria-label="أو اختر وقتًا آخر" />
      </div>
      {(date || time) && <p className="rounded-xl bg-[#087BC0]/10 border border-[#087BC0]/30 px-3 py-2 text-sm font-semibold">الموعد المختار: {formatArabicDate(date)}{time?` — ${formatArabicTime(time)}`:""}</p>}
    </div>
  );
}
