// ── Shared UI components (login, home screens, widgets) ───────────────────────
import { useState, useEffect } from "react";
import { store } from "./store";
import { DAYS, DSHORT, MEAL_TYPES, GOLD, BORDER, THEMES, USERS, APP_VERSION, SHOP_CATS, SHOP_STORES, fmt, todayName, billPaid, weekKeyOf, dateOfWeekDay, S, isoDateForDayName, logChoreDone, unlogChoreDone, daysUntil, canShowChoreRow, sortOpenTodos, dueLabel } from "./constants";
import { MonthCalendar, UpcomingEvents, CountdownStrip, WeeklyCelebrations, EventDetailPopup } from "./calendar";

// ── QUICK-ADD CHIP — a saved item that can be one-tap added elsewhere, with
// delete. Shopping Staples and Meal Favorites used to hand-roll this exact
// chip shape separately.
function QuickAddChip({label,sublabel,actionLabel,actionColor,actionDisabled,onAction,onRemove,S}){
  return(<div style={{display:"flex",gap:6,alignItems:"center",background:S.T.bg,border:`1px solid ${S.T.border}`,borderRadius:10,padding:"7px 10px"}}>
    <div>
      <div style={{fontSize:13,color:S.T.text}}>{label}</div>
      {sublabel&&<div style={{fontSize:10,color:S.T.sub}}>{sublabel}</div>}
    </div>
    <button style={{...S.btn(actionColor||S.T.accent),padding:"4px 10px",fontSize:11,opacity:actionDisabled?0.6:1}} onClick={onAction} disabled={actionDisabled}>{actionLabel}</button>
    {onRemove&&<button style={{...S.btnDanger,padding:"3px 7px",fontSize:11}} onClick={onRemove}>✕</button>}
  </div>);
}

// ── SAVED-LIST CARD — a header (icon/title/count + optional extra controls)
// over a wrapping row of QuickAddChips, with a shared empty state and an
// optional collapsed mode. Shopping Staples and Meal Favorites both used to
// hand-roll this same card shape independently.
function SavedListCard({icon,title,count,headerExtra,emptyText,items,renderItem,collapsed,children,S}){
  return(<div style={S.card}>
    <div style={{...S.h2,...S.row,flexWrap:"wrap",gap:8}}>
      <span>{icon} {title}{count>0?` (${count})`:""}</span>
      {headerExtra}
    </div>
    {!collapsed&&<>
      {children}
      {items.length===0&&emptyText&&<div style={{fontSize:13,color:S.T.sub}}>{emptyText}</div>}
      {items.length>0&&<div style={{display:"flex",gap:8,flexWrap:"wrap"}}>{items.map(renderItem)}</div>}
    </>}
  </div>);
}

// ── APPROVAL ROW — a pending item with Approve/Add + reject buttons. Message
// Board's pending posts, kid meal suggestions, and kid shopping requests all
// used to hand-roll this exact row independently. Each list keeps its own
// header/wrapper (an alert banner vs. a card, different context per list) —
// only the row itself was genuinely duplicated.
function ApprovalRow({title,subtitle,onApprove,approveLabel="Approve",onReject,S}){
  return(<div style={{...S.row,padding:"8px 0",borderBottom:`1px solid ${S.T.border}`,flexWrap:"wrap",gap:8}}>
    <div>
      {title}
      {subtitle&&<div style={{fontSize:11,color:S.T.sub,marginTop:1}}>{subtitle}</div>}
    </div>
    <div style={{display:"flex",gap:6}}>
      <button style={{...S.btn("#4CAF50"),padding:"5px 12px",fontSize:12}} onClick={onApprove}>{approveLabel}</button>
      <button style={S.btnDanger} onClick={onReject}>✕</button>
    </div>
  </div>);
}

// ── EDIT FORM CARD — a field-driven inline edit form (title + grid of
// inputs + Save/Cancel). ChoresTab (recurring and one-time chores), BillCard,
// and BradynLedger (recurring and one-time items) each hand-rolled this same
// shape with only the field list differing. Deliberately has no outer
// card/border of its own — callers already wrap it differently (a plain
// divider row for Chores nested inside a per-kid card, a full accent-bordered
// card of their own for Bills/Ledger), so only the actual duplicated part
// (title + fields + buttons) is shared.
function EditFormCard({title,fields,values,onChange,onSave,onCancel,S,columns="repeat(auto-fit,minmax(150px,1fr))",compact}){
  const btnPad=compact?"5px 12px":"8px 18px",btnFont=compact?12:13,cancelPad=compact?"5px 10px":undefined,cancelFont=compact?12:undefined;
  return(<div>
    {title&&<div style={{fontSize:13,color:S.T.accent,fontWeight:"bold",marginBottom:10}}>{title}</div>}
    <div style={{display:"grid",gridTemplateColumns:columns,gap:10,marginBottom:12}}>
      {fields.map(f=>{
        if(f.hidden&&f.hidden(values))return null;
        const label=typeof f.label==="function"?f.label(values):f.label;
        const val=values[f.key];
        return(<div key={f.key} style={f.full?{gridColumn:"1/-1"}:undefined}>
          {f.type!=="checkbox"&&<div style={S.label}>{label}</div>}
          {f.render
            ?f.render(val,v=>onChange(f.key,v))
            :f.type==="select"
            ?<select style={S.select} value={val??""} onChange={e=>onChange(f.key,e.target.value)}>{f.options.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select>
            :f.type==="days"
            ?<DayPills selected={val||[]} onToggle={d=>onChange(f.key,(val||[]).includes(d)?(val||[]).filter(x=>x!==d):[...(val||[]),d])} S={S}/>
            :f.type==="checkbox"
            ?<label style={{display:"flex",gap:8,alignItems:"center",cursor:"pointer",fontSize:13,color:S.T.text}}><input type="checkbox" checked={!!val} onChange={e=>onChange(f.key,e.target.checked)} style={{width:16,height:16,cursor:"pointer"}}/>{label}</label>
            :<input style={S.input} type={f.type||"text"} value={val??""} onChange={e=>onChange(f.key,f.type==="number"?+e.target.value:e.target.value)}/>}
        </div>);
      })}
    </div>
    <div style={{display:"flex",gap:compact?6:8}}>
      <button style={{...S.btn("#4CAF50"),padding:btnPad,fontSize:btnFont}} onClick={onSave}>Save{compact?"":" Changes"}</button>
      <button style={{...S.btnGhost,padding:cancelPad,fontSize:cancelFont}} onClick={onCancel}>Cancel</button>
    </div>
  </div>);
}

// ── SAVE STATUS — quiet unless there's actually something to worry about ──────
// Stays invisible during normal saving/saved cycles; only surfaces once
// store.js has a save it couldn't get through, so a lost connection doesn't
// silently drop someone's edit.
function SaveStatusBadge(){
  const [status,setStatus]=useState({state:"idle",pending:0});
  useEffect(()=>store.subscribe(setStatus),[]);
  if((status.state!=="error"&&status.state!=="waiting")||!status.pending)return null;
  return(<div style={{position:"fixed",bottom:10,left:10,zIndex:5000,background:"#3a1a0f",border:"1px solid #f4433677",borderRadius:10,padding:"8px 14px",display:"flex",alignItems:"center",gap:8,boxShadow:"0 4px 16px rgba(0,0,0,0.4)"}}>
    <span style={{fontSize:14}}>⚠</span>
    <span style={{fontSize:12,color:"#ffb3a3",fontFamily:"Georgia,serif"}}>{status.pending} change{status.pending!==1?"s":""} not saved yet — {status.state==="waiting"?"check the connection and keep this open":"retrying..."}</span>
  </div>);
}

// ── VERSION BADGE — small, quiet corner tag so it's easy to confirm which
// build is actually loaded (handy right after a deploy, or on a stale tab).
// __BUILD_DATE__ is stamped in by vite.config.js at build time.
function VersionBadge(){
  const built=typeof __BUILD_DATE__!=="undefined"?new Date(__BUILD_DATE__):null;
  const label=built?built.toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"}):"";
  return(<div style={{position:"fixed",bottom:10,right:10,zIndex:50,fontSize:10,color:"#555",fontFamily:"monospace",letterSpacing:"0.05em",pointerEvents:"none",opacity:0.6}}>
    v{APP_VERSION}{label?` · updated ${label}`:""}
  </div>);
}

// First tap arms the button, a second within 4 seconds deletes.
function ConfirmDelete({onConfirm,S,label="✕"}){
  const [armed,setArmed]=useState(false);
  useEffect(()=>{if(!armed)return;const id=setTimeout(()=>setArmed(false),4000);return()=>clearTimeout(id);},[armed]);
  return <button style={armed?{...S.btn("#f44336"),padding:"6px 11px",fontSize:12}:S.btnDanger} onClick={()=>armed?onConfirm():setArmed(true)}>{armed?"Delete?":label}</button>;
}
function Bar({value,max,color=GOLD,height=6}){return <div style={{background:"#1a1a0f",borderRadius:4,height,overflow:"hidden"}}><div style={{width:`${Math.min(value/Math.max(max,1)*100,100)}%`,height:"100%",background:color,borderRadius:4,transition:"width 0.5s"}}/></div>;}

function PinPad({onSubmit,color="#ff6b35",error}){
  const [pin,setPin]=useState("");
  const add=d=>{if(pin.length<4){const np=pin+d;setPin(np);if(np.length===4)setTimeout(()=>{onSubmit(np);setPin("");},150);}};
  return(<div style={{textAlign:"center"}}><div style={{display:"flex",justifyContent:"center",gap:14,marginBottom:20}}>{[0,1,2,3].map(i=><div key={i} style={{width:18,height:18,borderRadius:"50%",background:pin.length>i?color:"transparent",border:`2px solid ${color}`,transition:"background 0.15s"}}/>)}</div>{error&&<div style={{color:"#f44336",fontSize:12,marginBottom:10}}>{error}</div>}<div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:10,maxWidth:220,margin:"0 auto"}}>{[1,2,3,4,5,6,7,8,9,"",0,"X"].map((n,i)=><button key={i} onClick={()=>typeof n==="number"?add(String(n)):n==="X"?setPin(p=>p.slice(0,-1)):null} style={{padding:"15px",fontSize:22,fontFamily:"Georgia,serif",fontWeight:"bold",background:n===""?"transparent":`${color}22`,border:`2px solid ${n===""?"transparent":color}`,borderRadius:12,color:n===""?"transparent":"#fff",cursor:n===""?"default":"pointer"}}>{n}</button>)}</div></div>);
}

// ── FULL-SCREEN SHOPPING LIST VIEW ───────────────────────────────────────────
function ShoppingListView({shopList,setShopList,shopSettings,onClose,canAdd}){
  const [sortMode,setSortMode]=useState("store"); // "store" or "category"
  const [name,setName]=useState("");
  const saveShop=u=>{setShopList(u);store.save("fp2:shopList",u);};
  const toggle=id=>saveShop(shopList.map(i=>i.id===id?{...i,checked:!i.checked}:i));
  const clearDone=()=>saveShop(shopList.filter(i=>!i.checked));
  const add=e=>{e.preventDefault();if(!name.trim())return;saveShop([...shopList,{id:Date.now(),name:name.trim(),qty:"1",category:"Grocery",store:"",notes:"",price:0,addedBy:"Parents",checked:false}]);setName("");};
  const cats=shopSettings?.categories||SHOP_CATS;
  const stores=shopSettings?.stores||SHOP_STORES;
  const unchecked=shopList.filter(i=>!i.checked);
  const checked=shopList.filter(i=>i.checked);
  const doneCount=checked.length;

  // Group unchecked by store then category, or by category then store
  const grouped=sortMode==="store"
    ?[...new Set(unchecked.map(i=>i.store||"No Store"))].sort().reduce((acc,s)=>{
        const storeItems=unchecked.filter(i=>(i.store||"No Store")===s);
        const byCat=cats.reduce((a,c)=>{const ci=storeItems.filter(i=>i.category===c);if(ci.length)a[c]=ci;return a;},{});
        const uncatted=storeItems.filter(i=>!cats.includes(i.category));
        if(uncatted.length)byCat["Other"]=uncatted;
        if(Object.keys(byCat).length)acc[s]=byCat;
        return acc;
      },{})
    :[...new Set([...cats,...unchecked.map(i=>i.category)])].reduce((acc,c)=>{const ci=unchecked.filter(i=>i.category===c);if(ci.length)acc[c]=ci;return acc;},{});

  return(<div style={{position:"fixed",inset:0,background:"#0d0d08",zIndex:4000,display:"flex",flexDirection:"column",overflowY:"auto"}}>
    {/* Header */}
    <div style={{background:"#141410",borderBottom:"1px solid #2a2a18",padding:"14px 18px",display:"flex",justifyContent:"space-between",alignItems:"center",position:"sticky",top:0,zIndex:1}}>
      <div style={{fontSize:20,color:"#e8e0c8",fontFamily:"Georgia,serif",fontWeight:"bold"}}>🛒 Shopping List</div>
      <div style={{display:"flex",gap:10,alignItems:"center"}}>
        {doneCount>0&&<button onClick={clearDone} style={{background:"transparent",border:"1px solid #f4433644",borderRadius:8,padding:"8px 14px",color:"#f44336",fontFamily:"Georgia,serif",fontSize:14,cursor:"pointer"}}>Clear Done ({doneCount})</button>}
        <button onClick={onClose} style={{background:"transparent",border:"1px solid #2a2a18",borderRadius:8,padding:"8px 14px",color:"#888",fontFamily:"Georgia,serif",fontSize:14,cursor:"pointer"}}>✕ Close</button>
      </div>
    </div>

    {canAdd&&<form onSubmit={add} style={{display:"flex",gap:8,padding:"12px 18px 0"}}>
      <input value={name} onChange={e=>setName(e.target.value)} placeholder="Add an item" aria-label="Add an item" enterKeyHint="done" style={{flex:1,minWidth:0,background:"#1a1a0f",border:"1px solid #2a2a18",borderRadius:10,padding:"12px 14px",color:"#e8e0c8",fontSize:16,fontFamily:"Georgia,serif"}}/>
      <button type="submit" style={{background:GOLD,border:"none",borderRadius:10,padding:"0 22px",color:"#0d0d08",fontSize:16,fontWeight:"bold",fontFamily:"Georgia,serif",cursor:"pointer"}}>Add</button>
    </form>}

    {/* Sort toggle */}
    <div style={{padding:"12px 18px 6px",display:"flex",gap:8,alignItems:"center"}}>
      <span style={{fontSize:13,color:"#555",fontFamily:"monospace"}}>VIEW BY</span>
      <div style={{display:"flex",gap:4,background:"#1a1a0f",borderRadius:10,padding:3}}>
        <button onClick={()=>setSortMode("store")} style={{padding:"7px 18px",borderRadius:8,border:"none",cursor:"pointer",fontFamily:"Georgia,serif",fontSize:14,background:sortMode==="store"?GOLD:"transparent",color:sortMode==="store"?"#0d0d08":"#666"}}>Store</button>
        <button onClick={()=>setSortMode("category")} style={{padding:"7px 18px",borderRadius:8,border:"none",cursor:"pointer",fontFamily:"Georgia,serif",fontSize:14,background:sortMode==="category"?GOLD:"transparent",color:sortMode==="category"?"#0d0d08":"#666"}}>Category</button>
      </div>
      <span style={{fontSize:13,color:"#555",marginLeft:"auto"}}>{unchecked.length} item{unchecked.length!==1?"s":""} left</span>
    </div>

    {/* List */}
    <div style={{flex:1,padding:"6px 18px 32px"}}>
      {unchecked.length===0&&<div style={{textAlign:"center",padding:"60px 0",color:"#444",fontSize:18,fontFamily:"Georgia,serif"}}>All done! 🎉</div>}
      {sortMode==="store"
        ?Object.entries(grouped).map(([storeName,catGroups])=><div key={storeName} style={{marginBottom:24}}>
            <div style={{fontSize:16,color:"#2196F3",fontWeight:"bold",fontFamily:"monospace",letterSpacing:"0.08em",padding:"10px 0 6px",borderBottom:"2px solid #2196F322",marginBottom:8}}>🏪 {storeName}</div>
            {Object.entries(catGroups).map(([cat,items])=><div key={cat} style={{marginBottom:10}}>
              <div style={{fontSize:12,color:"#555",fontFamily:"monospace",letterSpacing:"0.15em",marginBottom:4,paddingLeft:2}}>{cat}</div>
              {items.map(item=><div key={item.id} onClick={()=>toggle(item.id)} style={{display:"flex",gap:14,padding:"14px 12px",marginBottom:4,borderRadius:10,background:"#141410",border:"1px solid #1a1a0f",alignItems:"center",cursor:"pointer",WebkitTapHighlightColor:"transparent"}}>
                <div style={{width:28,height:28,borderRadius:6,border:"2px solid #333",flexShrink:0,display:"flex",alignItems:"center",justifyContent:"center"}}/>
                <div style={{flex:1}}>
                  <div style={{fontSize:17,color:"#e8e0c8"}}>{item.qty&&item.qty!=="1"?item.qty+"× ":""}{item.name}</div>
                  {item.addedBy&&item.addedBy!=="Parents"&&<div style={{fontSize:12,color:"#555",marginTop:2}}>{item.addedBy}</div>}
                </div>
              </div>)}
            </div>)}
          </div>)
        :Object.entries(grouped).map(([cat,items])=><div key={cat} style={{marginBottom:20}}>
            <div style={{fontSize:16,color:GOLD,fontWeight:"bold",fontFamily:"monospace",letterSpacing:"0.08em",padding:"10px 0 6px",borderBottom:`2px solid ${GOLD}22`,marginBottom:8}}>{cat}</div>
            {items.map(item=><div key={item.id} onClick={()=>toggle(item.id)} style={{display:"flex",gap:14,padding:"14px 12px",marginBottom:4,borderRadius:10,background:"#141410",border:"1px solid #1a1a0f",alignItems:"center",cursor:"pointer",WebkitTapHighlightColor:"transparent"}}>
              <div style={{width:28,height:28,borderRadius:6,border:"2px solid #333",flexShrink:0}}/>
              <div style={{flex:1}}>
                <div style={{fontSize:17,color:"#e8e0c8"}}>{item.qty&&item.qty!=="1"?item.qty+"× ":""}{item.name}</div>
                <div style={{fontSize:12,color:"#555",marginTop:2}}>{item.store||""}{item.addedBy&&item.addedBy!=="Parents"?" · "+item.addedBy:""}</div>
              </div>
            </div>)}
          </div>)
      }

      {/* Done section */}
      {checked.length>0&&<div style={{marginTop:24,opacity:0.5}}>
        <div style={{fontSize:13,color:"#555",fontFamily:"monospace",letterSpacing:"0.15em",marginBottom:8,borderTop:"1px solid #1a1a0f",paddingTop:16}}>DONE ({doneCount})</div>
        {checked.map(item=><div key={item.id} onClick={()=>toggle(item.id)} style={{display:"flex",gap:14,padding:"12px 12px",marginBottom:4,borderRadius:10,background:"#0d0d08",border:"1px solid #111",alignItems:"center",cursor:"pointer"}}>
          <div style={{width:28,height:28,borderRadius:6,background:"#4CAF50",border:"2px solid #4CAF50",flexShrink:0,display:"flex",alignItems:"center",justifyContent:"center",color:"#0d0d08",fontSize:16,fontWeight:"bold"}}>✓</div>
          <div style={{fontSize:16,color:"#444",textDecoration:"line-through",flex:1}}>{item.name}</div>
        </div>)}
      </div>}
    </div>
  </div>);
}

function LoginModal({user,auth,onSuccess,onClose}){
  const [pwd,setPwd]=useState(""),[confirm,setConfirm]=useState(""),[error,setError]=useState(""),[pinErr,setPinErr]=useState("");
  const u=USERS.find(x=>x.key===user);
  const isPin=u.type==="pin",isFirst=!auth[user],pinNotSet=isPin&&!auth[user];
  const submitPwd=()=>{if(isFirst){if(pwd.length<4){setError("At least 4 characters.");return;}if(pwd!==confirm){setError("Passwords don't match.");return;}onSuccess(pwd);}else{if(pwd!==auth[user]){setError("Wrong password. Try again.");setPwd("");return;}onSuccess(null);}};
  const submitPin=pin=>{if(pin!==auth[user]){setPinErr("Wrong code! Try again.");return;}onSuccess(null);};
  return(<div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.88)",zIndex:2000,display:"flex",alignItems:"center",justifyContent:"center",padding:20}} onClick={onClose}><div style={{background:"#141410",border:`2px solid ${u.color}44`,borderRadius:16,padding:32,maxWidth:380,width:"100%"}} onClick={e=>e.stopPropagation()}><div style={{textAlign:"center",marginBottom:24}}><div style={{fontSize:44,marginBottom:6}}>{u.emoji}</div><div style={{fontSize:22,color:"#e8e0c8",marginBottom:4}}>{isFirst&&!isPin?`Welcome, ${u.label}!`:`Hey ${u.label}!`}</div><div style={{fontSize:13,color:"#666"}}>{isFirst&&!isPin?"Create your password to get started":isPin?pinNotSet?"Your PIN has not been set — ask Brad!":"Enter your 4-digit code":"Enter your password"}</div></div>{isPin&&!pinNotSet&&<PinPad onSubmit={submitPin} color={u.color} error={pinErr}/>}{isPin&&pinNotSet&&<div style={{textAlign:"center",padding:"20px 0",color:"#666",fontSize:14}}>Ask Brad to set your code!</div>}{!isPin&&<div><div style={{marginBottom:12}}><div style={S.label}>{isFirst?"Create Password":"Password"}</div><input autoFocus style={S.input} type="password" value={pwd} onChange={e=>{setPwd(e.target.value);setError("");}} onKeyDown={e=>e.key==="Enter"&&submitPwd()}/></div>{isFirst&&<div style={{marginBottom:12}}><div style={S.label}>Confirm Password</div><input style={S.input} type="password" value={confirm} onChange={e=>{setConfirm(e.target.value);setError("");}} onKeyDown={e=>e.key==="Enter"&&submitPwd()}/></div>}{error&&<div style={{color:"#f44336",fontSize:12,marginBottom:10}}>{error}</div>}<button style={{...S.btn(u.color),width:"100%",padding:"11px",fontSize:15,marginTop:4}} onClick={submitPwd}>{isFirst?"Create Password and Sign In":"Sign In"}</button></div>}<button onClick={onClose} style={{...S.btnGhost,width:"100%",marginTop:12,textAlign:"center"}}>Cancel</button></div></div>);
}

// ── FAMILY WEATHER SCROLL — rotates through where everyone lives ──────────────
// Used everywhere in the app that shows weather (was previously a single
// saved-location WeatherStrip per screen; now every screen shows the same
// family-wide rotation the TV display uses).
const wxIcon=code=>code===0?"☀️":code<=2?"🌤":code<=3?"☁️":code<=48?"🌫":code<=57?"🌧":code<=67?"🌧":code<=77?"❄️":code<=82?"🌦":code<=86?"🌨":"⛈";
const wxDesc=code=>code===0?"Clear":code<=2?"Partly Cloudy":code<=3?"Cloudy":code<=48?"Foggy":code<=67?"Rainy":code<=77?"Snowy":code<=82?"Showers":"Stormy";
const FAMILY_CITIES=[
  {name:"CoMo",lat:38.9517,lon:-92.3341},
  {name:"KC",lat:39.0169,lon:-94.2816},
  {name:"WV",lat:38.4192,lon:-82.4452},
  {name:"Atlanta",lat:33.7490,lon:-84.3880},
];
// One cache per city (keyed by lat,lon), shared across every screen so they
// all reuse the same fetch instead of hitting the API independently.
const cityWxCache={};
function loadCityWeather(loc){
  const key=loc.lat+","+loc.lon;
  const c=cityWxCache[key];
  if(c?.data&&Date.now()-c.at<30*60*1000)return Promise.resolve(c.data);
  if(c?.promise)return c.promise;
  const promise=(async()=>{
    const r=await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${loc.lat}&longitude=${loc.lon}&current=temperature_2m,weathercode,windspeed_10m&daily=weathercode,temperature_2m_max,temperature_2m_min,precipitation_probability_max&temperature_unit=fahrenheit&windspeed_unit=mph&timezone=auto&forecast_days=7`);
    const d=await r.json();
    const data={
      place:loc.name,
      current:{temp:Math.round(d.current.temperature_2m),icon:wxIcon(d.current.weathercode),desc:wxDesc(d.current.weathercode),wind:Math.round(d.current.windspeed_10m)},
      days:(d.daily?.time||[]).map((t,i)=>({date:t,day:new Date(t+"T12:00:00").toLocaleDateString("en-US",{weekday:"short"}),icon:wxIcon(d.daily.weathercode[i]),hi:Math.round(d.daily.temperature_2m_max[i]),lo:Math.round(d.daily.temperature_2m_min[i]),rain:d.daily.precipitation_probability_max?.[i]??null})),
    };
    cityWxCache[key]={at:Date.now(),data,promise:null};
    return data;
  })();
  cityWxCache[key]={at:c?.at||0,data:c?.data||null,promise};
  promise.catch(()=>{if(cityWxCache[key])cityWxCache[key].promise=null;});
  return promise;
}
function WeatherScroll({cities=FAMILY_CITIES,big,intervalMs=8000}){
  const [idx,setIdx]=useState(0);
  const [wx,setWx]=useState(null);
  useEffect(()=>{
    if(cities.length<=1)return;
    const id=setInterval(()=>setIdx(i=>(i+1)%cities.length),intervalMs);
    return()=>clearInterval(id);
  },[cities.length,intervalMs]);
  useEffect(()=>{
    let live=true;
    loadCityWeather(cities[idx]).then(d=>{if(live)setWx(d);}).catch(()=>{});
    return()=>{live=false;};
  },[idx,cities]);
  if(!wx)return null;
  const fs=big?{t:36,d:15,day:13,hilo:15,ic:34,cic:48,cell:78,gap:12,pad:"14px 20px"}:{t:17,d:10,day:9,hilo:11,ic:17,cic:24,cell:46,gap:4,pad:"6px 12px"};
  return(<div style={{display:"flex",alignItems:"center",gap:big?18:10,padding:fs.pad,background:"rgba(255,255,255,0.04)",borderRadius:big?16:12,border:"1px solid rgba(255,255,255,0.09)",overflowX:"auto",WebkitOverflowScrolling:"touch",maxWidth:"100%"}}>
    <div style={{display:"flex",alignItems:"center",gap:8,flexShrink:0}}>
      <span style={{fontSize:fs.cic}}>{wx.current.icon}</span>
      <div>
        <div style={{fontSize:big?12:9,color:"#C9A84C",fontFamily:"monospace",letterSpacing:"0.06em",whiteSpace:"nowrap"}}>{wx.place}</div>
        <div style={{fontSize:fs.t,fontWeight:"bold",color:"#e8e0c8",lineHeight:1.05}}>{wx.current.temp}°</div>
        <div style={{fontSize:fs.d,color:"#888",whiteSpace:"nowrap"}}>{wx.current.desc}</div>
      </div>
    </div>
    <div style={{width:1,alignSelf:"stretch",background:"rgba(255,255,255,0.1)",flexShrink:0}}/>
    <div style={{display:"flex",gap:fs.gap}}>
      {wx.days.slice(0,7).map((d,i)=>(
        <div key={d.date} style={{textAlign:"center",minWidth:fs.cell,flexShrink:0}}>
          <div style={{fontSize:fs.day,color:i===0?"#e8e0c8":"#777",fontFamily:"monospace"}}>{i===0?"TODAY":d.day.toUpperCase()}</div>
          <div style={{fontSize:fs.ic,lineHeight:1.25}}>{d.icon}</div>
          <div style={{fontSize:fs.hilo,color:"#e8e0c8",whiteSpace:"nowrap"}}>{d.hi}°<span style={{color:"#666"}}> {d.lo}°</span></div>
          {d.rain!=null&&d.rain>=20&&<div style={{fontSize:fs.day,color:"#4a9eff"}}>💧{d.rain}%</div>}
        </div>
      ))}
    </div>
    {cities.length>1&&<div style={{display:"flex",flexDirection:"column",gap:5,flexShrink:0,marginLeft:4}}>
      {cities.map((c,i)=><div key={c.name} style={{width:6,height:i===idx?16:6,borderRadius:4,background:i===idx?"#C9A84C":"rgba(255,255,255,0.25)",transition:"height 0.3s"}}/>)}
    </div>}
  </div>);
}

function BillsBanner({bills,S}){
  const today=new Date();
  const due=bills.filter(b=>{if(billPaid(b))return false;const dl=daysUntil(b.dueDate,today);return dl>=0&&dl<=7;});
  if(due.length===0)return null;
  return(<div style={{...S.alert("#FF9800"),display:"flex",gap:10,alignItems:"center",flexWrap:"wrap",marginBottom:14}}>
    <span style={{color:"#FF9800",fontWeight:"bold",fontSize:13}}>Expenses this week:</span>
    {due.map(b=>{const dl=daysUntil(b.dueDate,today);return <span key={b.id} style={{...S.tag("#FF9800")}}>{b.name} — {dl===0?"Today":dl===1?"Tomorrow":dl+"d"}</span>;})}
  </div>);
}

function DueTag({due,S}){
  if(!due)return null;
  const dl=daysUntil(due);
  return <span style={dl>=0&&dl<=3?{...S.tag("#FF9800"),fontSize:11}:{fontSize:11,color:S.T.sub}}>{dueLabel(due)}</span>;
}

// ── PINNED ANNOUNCEMENTS — shown at top of all home screens ───────────────────
function PinnedAnnouncements({messages,S}){
  const pinned=(messages||[]).filter(m=>m.approved&&m.pinned);
  if(pinned.length===0)return null;
  return(<div style={{marginBottom:14}}>
    {pinned.map(m=><div key={m.id} style={{...S.alert(S.T.accent),display:"flex",gap:10,alignItems:"flex-start",marginBottom:6}}>
      <span style={{fontSize:16,flexShrink:0}}>📌</span>
      <div><div style={{fontSize:11,color:S.T.accent,fontWeight:"bold",marginBottom:2}}>{m.authorLabel} — {m.date}</div><div style={{fontSize:14,color:S.T.text}}>{m.text}</div></div>
    </div>)}
  </div>);
}

// ── WEEKLY CHORE BOARD — visible on all home screens ─────────────────────────
function WeeklyChoreBoard({chores,setChores,choreLog,setChoreLog,appSettings,S}){
  const tn=todayName();
  const todayIdx=DAYS.indexOf(tn);
  const saveChores=u=>{setChores(u);store.save("fp2:chores",u);};
  const toggleDay=(choreId,day)=>{
    const c=chores.find(x=>x.id===choreId);
    if(!c)return;
    const dateKey=isoDateForDayName(day);
    const nowDone=!(c.donedays||{})[dateKey];
    saveChores(chores.map(x=>{
      if(x.id!==choreId)return x;
      const dd={...(x.donedays||{}),[dateKey]:nowDone};
      return{...x,donedays:dd};
    }));
    if(choreLog&&setChoreLog){
      if(nowDone)logChoreDone(choreLog,setChoreLog,{choreId:c.id,assignee:c.assignee,points:c.points,task:c.task,date:dateKey});
      else unlogChoreDone(choreLog,setChoreLog,c.id,dateKey);
    }
  };
  const recurring=chores.filter(c=>c.days&&c.days.length>0&&canShowChoreRow(appSettings,c.assignee));
  if(recurring.length===0)return null;
  return(<div style={S.card}>
    <div style={S.h2}>Weekly Task Board</div>
    <div style={{overflowX:"auto"}}>
      <table style={{width:"100%",borderCollapse:"collapse",minWidth:480}}>
        <thead><tr>
          <th style={{textAlign:"left",padding:"4px 8px",fontSize:11,color:S.T.sub,fontFamily:"monospace",borderBottom:`1px solid ${S.T.border}`,minWidth:110}}>Who / Task</th>
          {DAYS.map((d,i)=><th key={d} style={{textAlign:"center",padding:"4px 3px",fontSize:10,color:i===todayIdx?S.T.accent:S.T.sub,fontFamily:"monospace",borderBottom:`1px solid ${S.T.border}`,background:i===todayIdx?S.T.accent+"11":"transparent",minWidth:44}}>{DSHORT[i]}</th>)}
        </tr></thead>
        <tbody>{recurring.map(c=>{
          const u=USERS.find(x=>x.key===c.assignee);
          return(<tr key={c.id}>
            <td style={{padding:"6px 8px",borderBottom:`1px solid ${S.T.border}`}}>
              <div style={{display:"flex",gap:6,alignItems:"center"}}>
                <span style={{fontSize:18}}>{USERS.find(x=>x.key===c.assignee)?.emoji}</span>
                <div><div style={{fontSize:12,color:S.T.text}}>{c.task}</div><div style={{fontSize:10,color:S.T.sub}}>{u?.label}</div></div>
              </div>
            </td>
            {DAYS.map((d,i)=>{
              const sched=c.days.includes(d);
              const done=(c.donedays||{})[isoDateForDayName(d)];
              const isToday=i===todayIdx;
              return(<td key={d} style={{textAlign:"center",padding:"4px 2px",borderBottom:`1px solid ${S.T.border}`,background:isToday?S.T.accent+"0a":"transparent"}}>
                {sched
                  ? <div onClick={()=>toggleDay(c.id,d)} style={{width:28,height:28,borderRadius:5,margin:"0 auto",cursor:"pointer",background:done?"#4CAF50":u?.color+"22",border:`2px solid ${done?"#4CAF50":u?.color||GOLD}`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:14,transition:"all 0.15s"}}>{done?"✓":""}</div>
                  : <div style={{width:6,height:6,borderRadius:"50%",background:S.T.border,margin:"0 auto"}}/>
                }
              </td>);
            })}
          </tr>);
        })}</tbody>
      </table>
    </div>
  </div>);
}

// ── PERSONAL HOME SCREEN (Brad / Mary Beth / Bradyn) ─────────────────────────
function PersonalHomeScreen({myTodos,onOpenMyTodos,sharedTodos,onOpenTodos,onOpenBills,currentUser,mealPlan,nextWeekPlan,bills,chores,setChores,choreLog,setChoreLog,messages,appSettings,events,setEvents,S}){
  const today=new Date(),tn=todayName();
  const tomorrowName=DAYS[(DAYS.indexOf(tn)+1)%7];
  const u=USERS.find(x=>x.key===currentUser);
  // This parent's unpaid parts: anything due this month or earlier, plus the next 2 weeks.
  const thisMk=`${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,"0")}`;
  const myPart=b=>(!b.owner||b.owner==="shared")?b.amount/2:b.owner===currentUser?b.amount:0;
  const myBills=(bills||[]).filter(b=>myPart(b)>0&&!(currentUser==="brad"?b.bradPaid:b.maryBethPaid)&&(b.dueDate.slice(0,7)<=thisMk||daysUntil(b.dueDate,today)<=14)).sort((a,b)=>a.dueDate<b.dueDate?-1:1);
  const myTotal=myBills.reduce((s,b)=>s+myPart(b),0);
  const myOneOff=canShowChoreRow(appSettings,currentUser)?(chores||[]).filter(c=>c.assignee===currentUser&&!c.done&&(!c.days||c.days.length===0)):[];
  // Items also on the shared list already show in that card.
  const myDue=sortOpenTodos(myTodos).filter(i=>i.due&&daysUntil(i.due,today)<=7&&!(sharedTodos&&i.sharedId));
  // On Sunday, "tomorrow" is next week's Monday.
  const todayMeals=mealPlan[tn]||{},tomorrowMeals=(DAYS.indexOf(tn)===6?(nextWeekPlan||{})[tomorrowName]:mealPlan[tomorrowName])||{};
  return(<div style={{padding:"0 0 16px"}}>
    <PinnedAnnouncements messages={messages} S={S}/>
    <WeeklyCelebrations events={events} S={S} setEvents={setEvents} canEdit currentUser={currentUser}/>
    <CountdownStrip events={events} S={S} setEvents={setEvents} canEdit currentUser={currentUser}/>
    <UpcomingEvents events={events} S={S} days={7} title="📅 Coming Up This Week" setEvents={setEvents} canEdit currentUser={currentUser}/>
    <WeeklyChoreBoard chores={chores||[]} setChores={setChores} choreLog={choreLog} setChoreLog={setChoreLog} appSettings={appSettings} S={S}/>
    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(250px,1fr))",gap:14}}>
      <div style={S.card}>
        <div style={S.h2}>Today and Tomorrow</div>
        <div style={{marginBottom:10}}>
          <div style={{fontSize:11,color:S.T.accent,fontFamily:"monospace",marginBottom:5}}>{tn.toUpperCase()} — TODAY</div>
          {MEAL_TYPES.map(mt=>todayMeals[mt]?<div key={mt} style={{display:"flex",gap:8,marginBottom:3}}><span style={{fontSize:10,color:S.T.sub,minWidth:56,fontFamily:"monospace"}}>{mt==="Breakfast"?"Brkfst":mt}</span><span style={{fontSize:13,color:S.T.text}}>{todayMeals[mt]}</span></div>:null)}
          {!todayMeals.Breakfast&&!todayMeals.Lunch&&!todayMeals.Dinner&&<div style={{fontSize:12,color:S.T.sub}}>Nothing planned yet</div>}
        </div>
        <div style={{borderTop:`1px solid ${S.T.border}`,paddingTop:8}}>
          <div style={{fontSize:11,color:S.T.sub,fontFamily:"monospace",marginBottom:5}}>{tomorrowName.toUpperCase()} — TOMORROW</div>
          {MEAL_TYPES.map(mt=>tomorrowMeals[mt]?<div key={mt} style={{display:"flex",gap:8,marginBottom:3}}><span style={{fontSize:10,color:S.T.sub,minWidth:56,fontFamily:"monospace"}}>{mt==="Breakfast"?"Brkfst":mt}</span><span style={{fontSize:13,color:S.T.text}}>{tomorrowMeals[mt]}</span></div>:null)}
          {!tomorrowMeals.Breakfast&&!tomorrowMeals.Lunch&&!tomorrowMeals.Dinner&&<div style={{fontSize:12,color:S.T.sub}}>Nothing planned yet</div>}
        </div>
      </div>
      {(bills||[]).length>0&&<div style={S.card}>
        <div style={{...S.row,marginBottom:8}}><div style={{...S.h2,marginBottom:0,borderBottom:"none",paddingBottom:0}}>🧾 My Bills</div>{onOpenBills&&<button style={{...S.btnGhost,fontSize:11}} onClick={onOpenBills}>Open</button>}</div>
        {myBills.length===0?<div style={{fontSize:12,color:S.T.sub}}>Nothing for you to pay right now ✓</div>:<>
          <div style={{fontSize:12,color:S.T.sub,marginBottom:6}}>Your part: <b style={{color:GOLD,fontFamily:"monospace"}}>{fmt(myTotal)}</b></div>
          {myBills.slice(0,6).map(b=>{
            const dl=daysUntil(b.dueDate,today),md=new Date(b.dueDate+"T12:00:00").toLocaleDateString("en-US",{month:"short",day:"numeric"});
            return(<div key={b.id} style={{...S.row,padding:"5px 0",borderBottom:`1px solid ${S.T.border}`,gap:8}}>
              <div><div style={{fontSize:13,color:S.T.text}}>{b.name}{(!b.owner||b.owner==="shared")&&<span style={{fontSize:11,color:S.T.sub}}> · your half</span>}</div><div style={{fontSize:11,color:S.T.sub}}>{dl===0?"Due today":dl===1?"Due tomorrow":dl>1?`Due ${md}`:`Was due ${md}`}</div></div>
              <span style={{fontFamily:"monospace",color:GOLD,fontWeight:"bold"}}>{fmt(myPart(b))}</span>
            </div>);
          })}
          {myBills.length>6&&<div style={{fontSize:11,color:S.T.sub,marginTop:6}}>+{myBills.length-6} more</div>}
        </>}
      </div>}
      {myDue.length>0&&<div style={S.card}>
        <div style={{...S.row,marginBottom:8}}><div style={{...S.h2,marginBottom:0,borderBottom:"none",paddingBottom:0}}>📝 My To-Dos Due</div>{onOpenMyTodos&&<button style={{...S.btnGhost,fontSize:11}} onClick={onOpenMyTodos}>Open</button>}</div>
        {myDue.slice(0,6).map(i=><div key={i.id} style={{padding:"5px 0",borderBottom:`1px solid ${S.T.border}`}}><div style={{fontSize:13,color:S.T.text}}>{i.text}</div><DueTag due={i.due} S={S}/></div>)}
        {myDue.length>6&&<div style={{fontSize:11,color:S.T.sub,marginTop:6}}>+{myDue.length-6} more</div>}
      </div>}
      {sharedTodos&&<div style={S.card}>
        <div style={{...S.row,marginBottom:8}}><div style={{...S.h2,marginBottom:0,borderBottom:"none",paddingBottom:0}}>🤝 Shared To-Do</div><button style={{...S.btnGhost,fontSize:11}} onClick={onOpenTodos}>Open</button></div>
        {sortOpenTodos(sharedTodos).length===0&&<div style={{fontSize:12,color:S.T.sub}}>All caught up!</div>}
        {sortOpenTodos(sharedTodos).slice(0,6).map(i=><div key={i.id} style={{display:"flex",gap:8,padding:"5px 0",borderBottom:`1px solid ${S.T.border}`,alignItems:"flex-start"}}>
          <div style={{color:S.T.sub,flexShrink:0}}>•</div>
          <div style={{flex:1}}><div style={{fontSize:13,color:S.T.text}}>{i.text}</div>{i.notes&&<div style={{fontSize:11,color:S.T.sub}}>{i.notes}</div>}<DueTag due={i.due} S={S}/></div>
        </div>)}
        {sortOpenTodos(sharedTodos).length>6&&<div style={{fontSize:11,color:S.T.sub,marginTop:6}}>+{sortOpenTodos(sharedTodos).length-6} more</div>}
      </div>}
      {myOneOff.length>0&&<div style={S.card}>
        <div style={S.h2}>My Tasks</div>
        {myOneOff.slice(0,8).map(c=><div key={c.id} style={{display:"flex",gap:8,padding:"5px 0",borderBottom:`1px solid ${S.T.border}`,alignItems:"center"}}>
          <div style={{color:S.T.sub,flexShrink:0}}>•</div>
          <div style={{flex:1}}><div style={{fontSize:13,color:S.T.text}}>{c.task}</div>{c.due&&<div style={{fontSize:11,color:S.T.sub}}>Due: {c.due}</div>}</div>
          {appSettings.showPoints&&<span style={{...S.tag(u.color),fontSize:10}}>{c.points||0} pts</span>}
        </div>)}
      </div>}
    </div>
  </div>);
}

function UserHeader({user,onLogout,extra,children,S,slim}){
  const u=USERS.find(x=>x.key===user);
  return(<div style={{background:"linear-gradient(180deg,#1a1a0f,#0d0d08)",borderBottom:`1px solid ${BORDER}`,padding:slim?"8px 16px":"12px 16px",position:"sticky",top:0,zIndex:100}}>
    <div style={{maxWidth:1400,margin:"0 auto"}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:slim?0:8,flexWrap:"wrap",gap:8}}>
        <div style={{display:"flex",alignItems:"center",gap:10}}><span style={{fontSize:24}}>{u.emoji}</span><div>{!slim&&<div style={{fontSize:9,color:"#444",fontFamily:"monospace",letterSpacing:"0.2em"}}>FAMILY HUB</div>}<div style={{fontSize:15,color:"#e8e0c8"}}>{u.label}</div></div></div>
        <WeatherScroll/>
        <div style={{display:"flex",gap:8,alignItems:"center",flexWrap:"wrap"}}>{extra}{onLogout&&<button onClick={onLogout} style={{...S.btnGhost,fontSize:12}}>Sign Out</button>}</div>
      </div>
      {children}
    </div>
  </div>);
}

function ThemePicker({currentTheme,onSelect,S}){
  return(<div style={{display:"flex",gap:6,flexWrap:"wrap",alignItems:"center"}}>
    <span style={{fontSize:11,color:S.T.sub,fontFamily:"monospace"}}>THEME:</span>
    {Object.entries(THEMES).map(([key,t])=>(
      <button key={key} onClick={()=>onSelect(key)} style={{padding:"3px 9px",borderRadius:10,fontSize:11,fontFamily:"Georgia,serif",cursor:"pointer",background:currentTheme===key?t.accent+"33":"transparent",border:`1px solid ${currentTheme===key?t.accent:S.T.border}`,color:currentTheme===key?t.accent:S.T.sub}}>{t.name}</button>
    ))}
  </div>);
}

// ── PUBLIC HOME SCREEN ────────────────────────────────────────────────────────
function PublicHomeScreen({mealPlan,shopList,setShopList,bills,onLogin,appSettings,messages,shopSettings,events,onTv,onUpkeep}){
  const today=new Date(),tn=todayName();
  const [showShopView,setShowShopView]=useState(false);
  const [popupDay,setPopupDay]=useState(null);
  const tonightDinner=mealPlan[tn]?.Dinner||"";
  const unchecked=shopList.filter(i=>!i.checked);
  const dueSoon=bills.filter(b=>{if(billPaid(b)||(b.owner&&b.owner!=="shared"))return false;const dl=daysUntil(b.dueDate,today);return dl>=0&&dl<=7;});
  return(<div style={{...S.page,minHeight:"100vh"}}>
    <div style={{background:"linear-gradient(180deg,#1a1a0f,#0d0d08)",borderBottom:`1px solid ${BORDER}`,padding:"16px 20px"}}>
      <div style={{maxWidth:1300,margin:"0 auto"}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:12}}>
          <div><div style={{fontSize:9,color:"#555",letterSpacing:"0.28em",fontFamily:"monospace"}}>THE</div><h1 style={{margin:"1px 0 0",fontSize:26,fontWeight:"normal",color:"#e8e0c8"}}>Family <span style={{color:GOLD}}>Hub</span></h1><div style={{fontSize:11,color:"#444",fontFamily:"monospace"}}>Brad & Mary Beth</div></div>
          <WeatherScroll/>
          <div style={{textAlign:"right"}}><div style={{fontSize:10,color:"#444",fontFamily:"monospace",letterSpacing:"0.12em"}}>TONIGHT</div><div style={{fontSize:16,color:tonightDinner?GOLD:"#333",marginTop:2,fontStyle:tonightDinner?"normal":"italic"}}>{tonightDinner||"Nothing planned"}</div><div style={{fontSize:11,color:"#555",marginTop:3}}>{today.toLocaleDateString("en-US",{weekday:"long",month:"long",day:"numeric"})}</div></div>
        </div>
      </div>
    </div>
    <div style={{maxWidth:1300,margin:"0 auto",padding:"16px 16px"}}>
      {showShopView&&<ShoppingListView shopList={shopList} setShopList={setShopList} shopSettings={shopSettings} onClose={()=>setShowShopView(false)}/>}
      <PinnedAnnouncements messages={messages||[]} S={S}/>
      <WeeklyCelebrations events={events} S={S}/>
      {dueSoon.length>0&&<BillsBanner bills={dueSoon} S={S}/>}
      <CountdownStrip events={events} S={S}/>
      <div style={S.card}>
        <MonthCalendar events={events} S={S} selectedKey={popupDay} onSelectDay={setPopupDay}/>
        <div style={{marginTop:10,fontSize:11,color:"#555",textAlign:"center"}}>Tap a day to see what's on it. Sign in to add or edit events.</div>
      </div>
      <EventDetailPopup dayKey={popupDay} events={events} S={S} onClose={()=>setPopupDay(null)}/>
      <div style={{overflowX:"auto",marginBottom:14}}>
        <div style={{display:"grid",gridTemplateColumns:"repeat(7,minmax(90px,1fr))",gap:6,minWidth:560}}>
          {DAYS.map((d,di)=>{const isToday=d===tn,m=mealPlan[d]||{};return(<div key={d} style={{background:isToday?`${GOLD}18`:"#1a1a0f",border:`1px solid ${isToday?GOLD:BORDER}`,borderRadius:10,padding:"8px 6px",textAlign:"center",minHeight:80}}><div style={{fontSize:9,fontFamily:"monospace",letterSpacing:"0.1em",color:isToday?GOLD:"#555"}}>{d.slice(0,3).toUpperCase()}</div><div style={{fontSize:11,color:isToday?GOLD:"#666",marginBottom:4}}>{dateOfWeekDay(weekKeyOf(),di).toLocaleDateString("en-US",{month:"numeric",day:"numeric"})}</div>{MEAL_TYPES.map(mt=>m[mt]?<div key={mt} style={{marginBottom:2}}><div style={{fontSize:8,color:"#555"}}>{mt==="Breakfast"?"🌅":mt==="Lunch"?"☀️":"🌙"}</div><div style={{fontSize:10,color:isToday?"#e8e0c8":"#888",lineHeight:"1.2"}}>{m[mt]}</div></div>:null)}{!m.Breakfast&&!m.Lunch&&!m.Dinner&&<div style={{fontSize:10,color:"#2a2a18",marginTop:8}}>—</div>}</div>);})}
        </div>
      </div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(260px,1fr))",gap:12,marginBottom:14}}>
        <div style={S.card}><div style={{...S.h2,...S.row}}><span>Shopping List</span><button onClick={()=>setShowShopView(true)} style={{...S.btnGhost,fontSize:12,padding:"4px 12px"}}>🛒 Full View</button></div>{unchecked.length===0?<div style={{color:"#444",fontSize:13,textAlign:"center",padding:"10px 0"}}>Nothing on the list!</div>:unchecked.slice(0,8).map(item=><div key={item.id} style={{display:"flex",gap:10,padding:"5px 0",borderBottom:`1px solid #1a1a0f`,alignItems:"center"}}><div style={{width:7,height:7,borderRadius:"50%",background:GOLD,flexShrink:0}}/><span style={{fontSize:13,color:"#e8e0c8",flex:1}}>{item.qty&&item.qty!=="1"?`${item.qty}x `:""}{item.name}</span>{item.addedBy&&item.addedBy!=="Parents"&&<span style={{fontSize:10,color:"#555"}}>{item.addedBy}</span>}</div>)}{unchecked.length>8&&<div style={{fontSize:11,color:"#555",marginTop:4}}>+{unchecked.length-8} more</div>}</div>
        {dueSoon.length>0&&<div style={S.card}><div style={S.h2}>Due This Week</div>{dueSoon.map(b=>{const dl=daysUntil(b.dueDate,today);return(<div key={b.id} style={{...S.row,padding:"6px 0",borderBottom:`1px solid #1a1a0f`}}><div><div style={{fontSize:13,color:"#e8e0c8"}}>{b.name}</div><div style={{fontSize:11,color:"#555"}}>{dl===0?"Today":dl===1?"Tomorrow":`${dl} days`}</div></div><div style={{fontSize:10,color:"#FF9800"}}>Pending</div></div>);})}
        </div>}
      </div>
      <div style={S.card}><div style={{textAlign:"center",marginBottom:14}}><div style={{fontSize:11,color:"#555",fontFamily:"monospace",letterSpacing:"0.2em"}}>SIGN IN AS</div></div><div style={{display:"flex",gap:10,justifyContent:"center",flexWrap:"wrap"}}>{USERS.map(u=><button key={u.key} onClick={()=>onLogin(u.key)} style={{display:"flex",flexDirection:"column",alignItems:"center",gap:6,padding:"14px 20px",background:`${u.color}12`,border:`2px solid ${u.color}44`,borderRadius:14,cursor:"pointer",color:"#e8e0c8",fontFamily:"Georgia,serif",minWidth:90}}><span style={{fontSize:32}}>{u.emoji}</span><span style={{fontSize:13,color:u.color,fontWeight:"bold"}}>{u.label}</span></button>)}</div>
      {(onTv||onUpkeep)&&<div style={{display:"flex",gap:10,justifyContent:"center",flexWrap:"wrap",marginTop:16}}>{onTv&&<button onClick={onTv} style={{...S.btnGhost,fontSize:12}}>📺 TV Display Mode</button>}{onUpkeep&&<button onClick={onUpkeep} style={{...S.btnGhost,fontSize:12}}>🏡 Home &amp; Yard Display</button>}</div>}</div>
    </div>
  </div>);
}

// ── DAY PILLS (top-level — must not be inside ChoresTab) ─────────────────────
function DayPills({selected,onToggle,S}){
  return(<div style={{display:"flex",gap:5,flexWrap:"wrap",marginTop:4}}>
    {DAYS.map((d,i)=><button key={d} onClick={()=>onToggle(d)} style={{padding:"3px 8px",borderRadius:8,fontSize:10,fontFamily:"Georgia,serif",cursor:"pointer",background:selected.includes(d)?S.T.accent+"33":"transparent",border:`1px solid ${selected.includes(d)?S.T.accent:S.T.border}`,color:selected.includes(d)?S.T.accent:S.T.sub}}>{DSHORT[i]}</button>)}
  </div>);
}

export {
  ConfirmDelete, Bar, PinPad, ShoppingListView, LoginModal, WeatherScroll, loadCityWeather, BillsBanner,
  QuickAddChip, SavedListCard, ApprovalRow, EditFormCard,
  PinnedAnnouncements, WeeklyChoreBoard, PersonalHomeScreen, UserHeader,
  ThemePicker, PublicHomeScreen, DayPills, SaveStatusBadge, VersionBadge, DueTag,
};
