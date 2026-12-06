// ── Shared constants, defaults, and style helpers ─────────────────────────────
import { store } from "./store.js";
const DAYS=["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];
const DSHORT=["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
const MEAL_TYPES=["Breakfast","Lunch","Dinner"];
const CATS=["Housing","Food","Transport","Subscriptions","Healthcare","Utilities","Entertainment","Personal","Savings","Income","Other"];
const ACCT_TYPES=["Checking","Savings","HYSA","Investment","Brokerage","TSP","Roth IRA","Traditional IRA","401k","Other"];
const DEBT_TYPES=["Credit Card","Student Loan","Auto","Mortgage","Personal Loan","Medical","Other"];
const BILL_CATS=["Utilities","Housing","Insurance","Subscriptions","Medical","Auto","Food","Other"];
const SHOP_CATS=["Grocery","Dairy","Produce","Meat","Snacks","Beverages","Household","Personal Care","Other"];
const SHOP_STORES=["Walmart","Kroger","Target","Costco","Aldi","Other"];
const CHORE_MASTER=["Make bed","Dishes / unload dishwasher","Take out trash","Vacuum","Sweep / mop","Clean bathroom","Laundry","Feed pets","Wipe counters","Take out recycling","Pick up living room","Homework done","Practice instrument","Walk dog","Set table","Clear table","Yard work","Clean room"];
const GOLD="#C9A84C",BORDER="#2a2a18";
const TIMEOUT_MS=5*60*1000;
// $ credited per chore point when a kid redeems completed chores into their
// allowance balance (AllowanceCard in family.jsx).
const POINT_VALUE=0.10;
// Bumped by hand alongside each commit's "vNN: ..." message, so the number
// shown in the app (VersionBadge in shared.jsx) always matches git history.
const APP_VERSION="78";

const THEMES={
  dark:{bg:"#0d0d08",card:"#141410",border:"#2a2a18",text:"#e8e0c8",sub:"#888",accent:GOLD,name:"Dark Gold"},
  navy:{bg:"#060d1a",card:"#0c1628",border:"#1a2a40",text:"#c8d8f0",sub:"#4a6a8a",accent:"#4a9eff",name:"Navy Blue"},
  forest:{bg:"#060e06",card:"#0a160a",border:"#1a2e1a",text:"#c8e0c8",sub:"#5a7a5a",accent:"#4CAF50",name:"Forest"},
  slate:{bg:"#0a0a12",card:"#12121e",border:"#22223a",text:"#d0d0e8",sub:"#6868a0",accent:"#9C27B0",name:"Slate Purple"},
  ember:{bg:"#120806",card:"#1e0e0a",border:"#3a1a14",text:"#f0d8c8",sub:"#8a5a4a",accent:"#FF5722",name:"Ember"},
};

const USERS=[
  {key:"brad",label:"Brad",emoji:"👨",type:"password",color:"#2196F3"},
  {key:"maryBeth",label:"Mary Beth",emoji:"👩",type:"password",color:"#E91E63"},
  {key:"bradyn",label:"Bradyn",emoji:"🎧",type:"password",color:"#00d4ff"},
  {key:"parker",label:"Parker",emoji:"⚡",type:"pin",color:"#b44fef"},
  {key:"ryder",label:"Ryder",emoji:"🌟",type:"pin",color:"#ff6b35"},
];

const D={
  profile:{myName:"Brad",fianceName:"Mary Beth",myIncome:100000,fIncome:100000,creditScore:710,pslfMonths:24},
  accounts:[{id:1,name:"Checking",owner:"me",type:"Checking",balance:5000,institution:"Bank"},{id:2,name:"HYSA",owner:"me",type:"HYSA",balance:90000,institution:"Ally",apy:4.5},{id:3,name:"TSP",owner:"me",type:"TSP",balance:25000,institution:"TSP",monthlyContrib:500},{id:4,name:"Roth IRA",owner:"me",type:"Roth IRA",balance:8000,institution:"Fidelity",monthlyContrib:200},{id:5,name:"Checking",owner:"fiance",type:"Checking",balance:5000,institution:"Bank"},{id:6,name:"HYSA",owner:"fiance",type:"HYSA",balance:45000,institution:"Marcus",apy:4.5}],
  debts:[{id:1,name:"Card 1",type:"Credit Card",balance:15000,rate:22,minPayment:300,owner:"me"},{id:2,name:"Card 2",type:"Credit Card",balance:10000,rate:19,minPayment:200,owner:"me"},{id:3,name:"Card 3",type:"Credit Card",balance:5000,rate:24,minPayment:100,owner:"me"},{id:4,name:"Student Loans",type:"Student Loan",balance:120000,rate:0,minPayment:400,owner:"me",pslf:true},{id:5,name:"Car Lease",type:"Auto",balance:8000,rate:0,minPayment:300,owner:"me"}],
  expenses:[{id:1,category:"Housing",items:[{id:11,name:"Rent",amount:2000,due:1},{id:12,name:"Renters Insurance",amount:30,due:15}]},{id:2,category:"Food",items:[{id:21,name:"Groceries",amount:600,due:0},{id:22,name:"Dining Out",amount:300,due:0}]},{id:3,category:"Transport",items:[{id:31,name:"Car Lease",amount:300,due:5},{id:32,name:"Gas",amount:150,due:0}]},{id:4,category:"Subscriptions",items:[{id:41,name:"Netflix",amount:18,due:12},{id:42,name:"Spotify",amount:11,due:8},{id:43,name:"Gym",amount:50,due:1}]},{id:5,category:"Healthcare",items:[{id:51,name:"Health Insurance",amount:200,due:1}]},{id:6,category:"Utilities",items:[{id:61,name:"Electric",amount:100,due:20},{id:62,name:"Internet",amount:60,due:15}]}],
  goals:[{id:1,name:"House Down Payment",icon:"🏡",target:100000,saved:50000,date:"2025-12-01",color:GOLD},{id:2,name:"Emergency Fund",icon:"🛡",target:25000,saved:10000,date:"2025-06-01",color:"#2196F3"},{id:3,name:"Wedding",icon:"💍",target:10000,saved:2000,date:"2026-06-01",color:"#E91E63"},{id:4,name:"Vacation",icon:"✈️",target:5000,saved:500,date:"2025-09-01",color:"#4CAF50"},{id:5,name:"Retirement",icon:"🌅",target:50000,saved:33000,date:"2030-01-01",color:"#9C27B0"}],
  transactions:[],
  pslf:{totalPayments:120,qualifyingPayments:96,pslfMonths:24,certDue:"2025-09-01",employer:"Federal Agency",idrPlan:"SAVE",notes:""},
  bills:[],shopList:[],mealSuggestions:[],shopRequests:[],
  auth:{brad:null,maryBeth:null,bradyn:null,parker:null,ryder:null},
  chores:[],messages:[],billHistory:[],choreLog:[],allowance:{},
  appSettings:{showPoints:false,showAdultChores:{brad:false,maryBeth:false,bradyn:false},userThemes:{},todoEnabled:{brad:true,maryBeth:true},sharedTodoEnabled:false},
  todos:{brad:[],maryBeth:[]},
  shopSettings:{
    categories:SHOP_CATS,
    stores:SHOP_STORES,
  },
  payAccounts:{
    brad:["Chase Checking","Ally HYSA","Cash"],
    maryBeth:["Checking","Savings","Cash"],
  },
};

const fmt=n=>"$"+Math.abs(Math.round(n)).toLocaleString();
const calcMortgage=(p,r,y=30)=>{const m=r/12/100;return p*(m*Math.pow(1+m,y*12))/(Math.pow(1+m,y*12)-1);};
const scoreToRate=s=>s>=760?6.75:s>=740?6.875:s>=720?7.0:s>=700?7.25:s>=680?7.5:7.875;
const calcPayoff=(bal,rate,pay)=>{if(pay<=0||bal<=0)return 0;const r=rate/100/12;if(r>0&&pay<=bal*r)return 999;if(r===0)return Math.ceil(bal/pay);return Math.ceil(-Math.log(1-(bal*r)/pay)/Math.log(1+r));};
const todayName=()=>{const d=new Date().getDay();return DAYS[d===0?6:d-1];};
// A bill is fully paid when everyone responsible has marked it: both people for
// shared bills, just the owner for owner-only bills. Fully paid bills live in
// History and are hidden from every other view.
const billPaid=b=>(!b.owner||b.owner==="shared")?!!(b.bradPaid&&b.maryBethPaid):b.owner==="brad"?!!b.bradPaid:!!b.maryBethPaid;

// ── Week helpers for the dated meal planner ───────────────────────────────────
// Weeks start on Monday (matching DAYS). A week is identified by its Monday's
// local date, e.g. "2026-07-06".
const localISO=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
const weekKeyOf=(d=new Date())=>{const x=new Date(d);x.setDate(x.getDate()-((x.getDay()+6)%7));return localISO(x);};
const weekKeyOffset=(wk,weeks)=>{const d=new Date(wk+"T12:00:00");d.setDate(d.getDate()+7*weeks);return localISO(d);};
const dateOfWeekDay=(wk,dayIdx)=>{const d=new Date(wk+"T12:00:00");d.setDate(d.getDate()+dayIdx);return d;};
const weekLabel=wk=>{const s=dateOfWeekDay(wk,0),e=dateOfWeekDay(wk,6);return s.toLocaleDateString("en-US",{month:"short",day:"numeric"})+" – "+e.toLocaleDateString("en-US",{month:"short",day:"numeric"});};
const normalizeWeek=p=>Object.fromEntries(DAYS.map(dy=>[dy,{Breakfast:p?.[dy]?.Breakfast||"",Lunch:p?.[dy]?.Lunch||"",Dinner:p?.[dy]?.Dinner||""}]));

// ── Chore completion — dated, per-current-week ────────────────────────────────
// Chore "done" checkboxes are keyed by ISO date (not just weekday name) so a
// chore marked done this Monday doesn't still show as done next Monday —
// otherwise the box (and the leaderboard streak built from choreLog) would
// never actually reset week to week.
const todayISO=()=>localISO(new Date());
const isoDateForDayName=(dayName)=>{
  const idx=DAYS.indexOf(dayName);
  const d=new Date();
  d.setDate(d.getDate()-((d.getDay()+6)%7)+idx);
  return localISO(d);
};
// Whole calendar days from `from` until a "YYYY-MM-DD" date (negative =
// overdue). Compares noon to noon: measuring from the current time made every
// count one too high before noon (and DST shifts break plain day division).
const daysUntil=(dateStr,from=new Date())=>Math.round((new Date(dateStr+"T12:00:00")-new Date(from.getFullYear(),from.getMonth(),from.getDate(),12))/864e5);
// Whether a chore row for `id` (brad/maryBeth/bradyn) should show, per the
// Settings > "show adult chores" toggles. Was reimplemented identically in
// 4 different components before being centralized here.
const canShowChoreRow=(appSettings,id)=>{
  if(id==="brad"&&!appSettings?.showAdultChores?.brad)return false;
  if(id==="maryBeth"&&!appSettings?.showAdultChores?.maryBeth)return false;
  if(id==="bradyn"&&!appSettings?.showAdultChores?.bradyn)return false;
  return true;
};
// Open items, soonest due date first; undated ones follow in the order added.
const sortOpenTodos=list=>(list||[]).filter(i=>!i.done).sort((a,b)=>(a.due||"9999").localeCompare(b.due||"9999")||a.id-b.id);
const shortDate=iso=>new Date(iso+"T12:00:00").toLocaleDateString("en-US",{month:"short",day:"numeric"});
const dueLabel=(due,from)=>{
  if(!due)return"";
  const dl=daysUntil(due,from);
  return dl<0?`was due ${shortDate(due)}`:dl===0?"Due today":dl===1?"Due tomorrow":dl<=7?`Due in ${dl} days`:`Due ${shortDate(due)}`;
};
// A personal to-do copied to the shared list stays linked both ways (personal
// item gets sharedId, shared item gets linkedUser/linkedId). Both helpers
// re-read stored data first so they act on the latest lists, not stale state.
const shareTodo=async(user,item,setTodos,setSharedTodos)=>{
  const [shared,personal]=await Promise.all([store.load("fp2:sharedTodos",[]),store.load("fp2:todos",D.todos)]);
  const sharedId=Date.now();
  const sh=[...(shared||[]),{id:sharedId,text:item.text,notes:"",due:item.due||"",remind:item.remind||"",done:false,addedBy:user,linkedUser:user,linkedId:item.id}];
  const pt={...D.todos,...personal,[user]:((personal||{})[user]||[]).map(i=>i.id===item.id?{...i,sharedId}:i)};
  setSharedTodos(sh);setTodos(pt);store.save("fp2:sharedTodos",sh);store.save("fp2:todos",pt);
};
const completeLinkedTodo=async(user,personalId,sharedId,setTodos,setSharedTodos)=>{
  const [shared,personal]=await Promise.all([store.load("fp2:sharedTodos",[]),store.load("fp2:todos",D.todos)]);
  const sh=(shared||[]).filter(i=>i.id!==sharedId);
  const pt={...D.todos,...personal,[user]:((personal||{})[user]||[]).filter(i=>i.id!==personalId)};
  setSharedTodos(sh);setTodos(pt);store.save("fp2:sharedTodos",sh);store.save("fp2:todos",pt);
};
const syncLinkedPersonal=async(user,personalId,patch,setTodos)=>{
  const personal=await store.load("fp2:todos",D.todos);
  const pt={...D.todos,...personal,[user]:((personal||{})[user]||[]).map(i=>i.id===personalId?{...i,...patch}:i)};
  setTodos(pt);store.save("fp2:todos",pt);
};
const syncLinkedShared=async(sharedId,patch,setSharedTodos)=>{
  const shared=await store.load("fp2:sharedTodos",[]);
  const sh=(shared||[]).map(i=>i.id===sharedId?{...i,...patch}:i);
  setSharedTodos(sh);store.save("fp2:sharedTodos",sh);
};
// Dated history behind streaks/leaderboard — the source of truth for "what got
// done when," independent of (and unaffected by) the donedays checkbox state.
const logChoreDone=(choreLog,setChoreLog,{choreId,assignee,points,task,date})=>{
  const entry={id:Date.now()+Math.random(),choreId,assignee,points:points||0,task,date:date||todayISO()};
  const u=[entry,...(choreLog||[])].slice(0,500);
  setChoreLog(u);store.save("fp2:choreLog",u);
};
const unlogChoreDone=(choreLog,setChoreLog,choreId,date)=>{
  const target=date||todayISO();
  const u=(choreLog||[]).filter(e=>!(e.choreId===choreId&&e.date===target));
  setChoreLog(u);store.save("fp2:choreLog",u);
};

// Advances a "YYYY-MM-DD" date string by one month, clamping month-end
// overflow (e.g. Jan 31 -> Feb 28) to the last day of the target month.
const addMonthToDate=(dateStr)=>{
  if(!dateStr)return dateStr;
  const d=new Date(dateStr+"T12:00:00");
  const day=d.getDate();
  d.setMonth(d.getMonth()+1);
  if(d.getDate()!==day)d.setDate(0);
  return d.toISOString().slice(0,10);
};

function getTheme(k){return THEMES[k]||THEMES.dark;}
function makeS(theme,scale=1.15){
  const T=getTheme(theme);
  const fs=n=>Math.round(n*scale);
  const sp=n=>Math.round(n*scale);
  return{
    page:{background:T.bg,minHeight:"100vh",fontFamily:"'Georgia',serif",color:T.text,fontSize:fs(14)},
    card:{background:T.card,border:`1px solid ${T.border}`,borderRadius:10,padding:sp(22),marginBottom:sp(16)},
    cardSm:{background:T.card,border:`1px solid ${T.border}`,borderRadius:10,padding:sp(16),marginBottom:sp(12)},
    label:{fontSize:fs(11),color:T.sub,textTransform:"uppercase",letterSpacing:"0.15em",marginBottom:sp(6),fontFamily:"monospace"},
    input:{background:T.bg,border:`1px solid ${T.border}`,borderRadius:6,padding:`${sp(9)}px ${sp(13)}px`,color:T.text,fontFamily:"Georgia,serif",fontSize:fs(14),width:"100%",boxSizing:"border-box",outline:"none"},
    select:{background:T.bg,border:`1px solid ${T.border}`,borderRadius:6,padding:`${sp(9)}px ${sp(13)}px`,color:T.text,fontFamily:"Georgia,serif",fontSize:fs(14),width:"100%",boxSizing:"border-box",outline:"none"},
    btn:(c=T.accent)=>({background:c,border:"none",borderRadius:6,padding:`${sp(10)}px ${sp(20)}px`,color:c===T.accent&&T.accent===GOLD?"#0d0d08":"#fff",fontFamily:"Georgia,serif",fontSize:fs(14),cursor:"pointer",fontWeight:"bold",whiteSpace:"nowrap"}),
    btnGhost:{background:"transparent",border:`1px solid ${T.border}`,borderRadius:6,padding:`${sp(8)}px ${sp(15)}px`,color:T.sub,fontFamily:"Georgia,serif",fontSize:fs(13),cursor:"pointer"},
    btnDanger:{background:"transparent",border:"1px solid #f4433644",borderRadius:6,padding:`${sp(6)}px ${sp(11)}px`,color:"#f44336",fontFamily:"Georgia,serif",fontSize:fs(13),cursor:"pointer"},
    row:{display:"flex",justifyContent:"space-between",alignItems:"center"},
    grid2:{display:"grid",gridTemplateColumns:"1fr 1fr",gap:sp(16)},
    grid3:{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(200px,1fr))",gap:sp(16)},
    grid4:{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(160px,1fr))",gap:sp(16)},
    h2:{fontSize:fs(16),color:T.accent,fontWeight:"normal",borderBottom:`1px solid ${T.border}`,paddingBottom:sp(9),marginBottom:sp(18),letterSpacing:"0.05em"},
    tag:c=>({background:c+"22",color:c,border:`1px solid ${c}44`,borderRadius:4,padding:`${sp(3)}px ${sp(9)}px`,fontSize:fs(12),fontFamily:"monospace"}),
    alert:c=>({background:c+"18",border:`1px solid ${c}44`,borderRadius:8,padding:`${sp(14)}px ${sp(18)}px`,marginBottom:sp(14)}),
    T,
  };
}
const S=makeS("dark");

// ── KID THEME FACTORY — Parker and Ryder's dashboards were near-identical
// ~900-char hand-rolled style objects (translucent tinted cards over a
// gradient page background, bold accent-colored headers), differing only by
// color. This factory captures that one shared shape. Bradyn's dashboard
// predates it with a genuinely different flat/solid palette (closer to the
// adult makeS() look), so it intentionally stays its own hand-rolled object
// rather than being forced into this shape.
function makeKidS({pageBg,accentRgb,accent,text,sub,bg}){
  const tint=a=>`rgba(${accentRgb},${a})`;
  return{
    page:{background:pageBg,minHeight:"100vh",fontFamily:"Georgia,serif",color:text,fontSize:17},
    card:{background:tint(0.1),border:`1px solid ${tint(0.25)}`,borderRadius:12,padding:24,marginBottom:16},
    cardSm:{background:tint(0.07),border:`1px solid ${tint(0.15)}`,borderRadius:10,padding:18,marginBottom:12},
    h2:{fontSize:18,color:accent,fontWeight:"bold",marginBottom:16},
    btn:(c=accent)=>({background:c,border:"none",borderRadius:10,padding:"13px 22px",color:"#fff",fontSize:16,cursor:"pointer",fontWeight:"bold",fontFamily:"Georgia,serif",whiteSpace:"nowrap"}),
    btnGhost:{background:"transparent",border:`1px solid ${tint(0.3)}`,borderRadius:8,padding:"10px 15px",color:sub,cursor:"pointer",fontFamily:"Georgia,serif",fontSize:15},
    btnDanger:{background:"transparent",border:"1px solid #f4433644",borderRadius:6,padding:"7px 13px",color:"#f44336",fontFamily:"Georgia,serif",fontSize:15,cursor:"pointer"},
    label:{fontSize:12,color:sub,textTransform:"uppercase",letterSpacing:"0.15em",marginBottom:6,fontFamily:"monospace"},
    input:{background:"rgba(255,255,255,0.08)",border:`1px solid ${tint(0.4)}`,borderRadius:8,padding:"10px 14px",color:text,fontFamily:"Georgia,serif",fontSize:16,width:"100%",boxSizing:"border-box",outline:"none"},
    select:{background:"rgba(255,255,255,0.06)",border:`1px solid ${tint(0.4)}`,borderRadius:8,padding:"10px 14px",color:text,fontFamily:"Georgia,serif",fontSize:16,width:"100%",boxSizing:"border-box",outline:"none"},
    row:{display:"flex",justifyContent:"space-between",alignItems:"center"},
    tag:c=>({background:c+"22",color:c,border:`1px solid ${c}44`,borderRadius:4,padding:"4px 10px",fontSize:13,fontFamily:"monospace"}),
    alert:c=>({background:c+"18",border:`1px solid ${c}44`,borderRadius:8,padding:"14px 18px",marginBottom:14}),
    T:{accent,text,sub,border:tint(0.25),bg},
  };
}

export {
  DAYS, DSHORT, MEAL_TYPES, CATS, ACCT_TYPES, DEBT_TYPES, BILL_CATS, SHOP_CATS, SHOP_STORES,
  CHORE_MASTER, GOLD, BORDER, TIMEOUT_MS, POINT_VALUE, APP_VERSION, THEMES, USERS,
  D, fmt, calcMortgage, scoreToRate, calcPayoff, todayName, billPaid,
  weekKeyOf, weekKeyOffset, dateOfWeekDay, weekLabel, normalizeWeek, localISO,
  todayISO, isoDateForDayName, logChoreDone, unlogChoreDone, addMonthToDate,
  daysUntil, canShowChoreRow, sortOpenTodos, shortDate, dueLabel, shareTodo, completeLinkedTodo, syncLinkedPersonal, syncLinkedShared,
  makeS, makeKidS, S,
};
