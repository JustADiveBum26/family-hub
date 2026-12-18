// Calendar rules shared by the app and the reminder email. Plain JS (no JSX,
// no imports) so scripts/reminder-digest.js can load it under Node.
const pad2=n=>String(n).padStart(2,"0");
const monthDay=k=>k.slice(5);
// Yearly-recurring events (birthdays, anniversaries, remembrance days) match on month+day alone,
// regardless of year — no need to re-add them every year.
const spansDay=(ev,key)=>ev.repeatYearly?monthDay(ev.date)===monthDay(key):(ev.date<=key&&key<=(ev.endDate||ev.date));
const fmtTime=t=>{if(!t)return"";const[h,m]=t.split(":").map(Number);const ap=h>=12?"PM":"AM";const h12=h%12===0?12:h%12;return m?`${h12}:${pad2(m)} ${ap}`:`${h12} ${ap}`;};
const ordinal=n=>{const s=["th","st","nd","rd"],v=n%100;return n+(s[(v-20)%10]||s[v]||s[0]);};
// Given the specific calendar day an event is showing on (occKey — matters for
// yearly-recurring events, whose stored `date` keeps its original year), compute
// just the ordinal ("39th"). Returns null if no origin year was given, or the
// math doesn't make sense yet (event is in the future).
const ordinalAge=(ev,occKey)=>{
  if(!ev.originYear||!occKey)return null;
  const occYear=parseInt(occKey.slice(0,4),10);
  const n=occYear-ev.originYear;
  if(n<0)return null;
  return ordinal(n);
};
// For Birthday/Anniversary events, the "What" field is just a name ("Mary Beth",
// "Brad & Mary Beth") — the displayed title is generated fresh every time from
// the name + current age/anniversary number, so it never goes stale year to year
// (nothing is baked into storage). Every other category shows its title as typed.
// "In memory" days are for someone who has passed: no ordinal or "Anniversary",
// just "Remembering <name>". How long it's been is a separate, quiet line.
const isMemorial=ev=>ev?.category==="memorial";
const yearsSince=(ev,occKey)=>{
  if(!ev.originYear||!occKey)return null;
  const n=parseInt(occKey.slice(0,4),10)-ev.originYear;
  return n>0?`${n} year${n===1?"":"s"}`:null;
};
const displayTitle=(ev,occKey)=>{
  if(isMemorial(ev))return`Remembering ${ev.title||"someone"}`;
  if(ev.category!=="birthday"&&ev.category!=="anniversary")return ev.title;
  const noun=ev.category==="anniversary"?"Anniversary":"Birthday";
  const ord=ordinalAge(ev,occKey||ev.date);
  const name=ev.title||"Someone";
  return ord?`${name}'s ${ord} ${noun}`:`${name}'s ${noun}`;
};

const eventsOnDay=(events,key)=>(events||[]).filter(ev=>spansDay(ev,key))
  .sort((a,b)=>(a.time||"")<(b.time||"")?-1:(a.time||"")>(b.time||"")?1:0);

export { fmtTime, displayTitle, eventsOnDay, isMemorial, yearsSince };
