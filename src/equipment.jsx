// ── HOME INFO: OUTDOOR TOOLS AND INDOOR APPLIANCES ───────────────────────────
// The log lives in fp2:equipment; each photo is its own document
// (appdata/equip-photo-<id>) so pictures never crowd the one shared document.
import { useState, useEffect, useRef } from "react";
import { doc, getDoc, setDoc, deleteDoc } from "firebase/firestore";
import { db } from "./store";
import { localISO, daysUntil } from "./constants";
import { LAWN, TEXT, SUB, LATE, SANS, atNoon } from "./upkeepJobs.js";
import { readLabel } from "./equipParse.js";

// Only generic names: serials, prices and where things came from live in the
// database, never in this public repo.
const EQUIP_START=[
  {id:"mower",kind:"outdoor",name:"Push mower"},
  {id:"washer",kind:"outdoor",name:"Pressure washer"},
  {id:"furnace",kind:"indoor",name:"Furnace",notes:"Filter is 16 x 25 x 1 inch."},
  {id:"humid",kind:"indoor",name:"Whole-house humidifier",brand:"Aprilaire",model:"600 series",notes:"Water panel is the Aprilaire #35."},
  {id:"heater",kind:"indoor",name:"Water heater",notes:"Gas."},
  {id:"disposal",kind:"indoor",name:"Garbage disposal"},
];
const FIELDS=[["name","Name"],["brand","Brand"],["model","Model"],["serial","Serial number"],["bought","Purchase date","date"],["where","Where bought"],["price","Price"],["warrantyEnd","Warranty ends","date"],["warrantyNotes","Warranty notes"],["manual","Manual link","url"],["notes","Notes"]];
const FOUND={brand:"brand",model:"model",serial:"serial number",bought:"purchase date",where:"store",price:"price"};
const OCR_URL="https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js";
const offline=import.meta.env?.MODE==="offline-test";
const photoCache=new Map();
const photoRef=id=>doc(db,"appdata",`equip-photo-${id}`);
const longDate=iso=>atNoon(iso).toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"});
const addYears=(iso,n)=>{const d=atNoon(iso);d.setFullYear(d.getFullYear()+n);return localISO(d);};

// Big enough for the text on a serial plate to stay readable, small enough for one document.
const shrink=file=>new Promise((ok,bad)=>{
  const url=URL.createObjectURL(file),img=new Image();
  img.onload=()=>{const s=Math.min(1,1400/Math.max(img.width,img.height)),c=document.createElement("canvas");
    c.width=Math.round(img.width*s);c.height=Math.round(img.height*s);c.getContext("2d").drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(url);
    let q=0.75,d=c.toDataURL("image/jpeg",q);while(d.length>700000&&q>0.35){q-=0.1;d=c.toDataURL("image/jpeg",q);}ok(d);};
  img.onerror=()=>{URL.revokeObjectURL(url);bad(new Error("not an image"));};
  img.src=url;
});
// The text reader is a few megabytes, so it loads only when a photo is added.
let ocrLoad=null;
const loadOcr=()=>ocrLoad||(ocrLoad=new Promise((ok,bad)=>{
  if(window.Tesseract)return ok(window.Tesseract);
  const s=document.createElement("script");s.src=OCR_URL;s.onload=()=>ok(window.Tesseract);s.onerror=()=>{ocrLoad=null;bad(new Error("reader"));};document.head.appendChild(s);
}));

function usePhoto(id){
  const [src,setSrc]=useState(id?photoCache.get(id)||null:null);
  useEffect(()=>{if(!id){setSrc(null);return;}const c=photoCache.get(id);if(c){setSrc(c);return;}if(offline)return;let live=true;
    getDoc(photoRef(id)).then(s=>{const d=s.exists()?s.data().data:null;if(d){photoCache.set(id,d);if(live)setSrc(d);}}).catch(()=>{});
    return()=>{live=false;};},[id]);
  return src;
}
function Photo({id,h,onOpen}){
  const src=usePhoto(id);
  return src?<button onClick={()=>onOpen(src)} aria-label="Show the photo bigger" style={{padding:0,border:"none",background:"none",cursor:"pointer",borderRadius:6}}><img src={src} alt="" style={{height:h,borderRadius:6,display:"block"}}/></button>
    :<span style={{fontSize:13,color:SUB}}>Loading photo…</span>;
}
// The item's own picture, or a big icon until there is one.
const ICONS=[[/dish/,"🫧"],[/mower/,"🌱"],[/pressure/,"💦"],[/blower|leaf/,"🍂"],[/trimmer|edger|weed/,"✂️"],[/snow/,"❄️"],[/grill|smoker/,"🍖"],[/spreader/,"🌾"],[/drill|saw|tool/,"🛠️"],[/ladder/,"🪜"],[/furnace|heat pump/,"🔥"],[/humidif/,"💧"],[/water heater/,"🚿"],[/disposal/,"🍽️"],[/fridge|refrigerator|freezer/,"🧊"],[/wash|dryer|laundry/,"🧺"],[/oven|range|stove|microwave/,"🍳"],[/tv|television/,"📺"],[/vacuum/,"🧹"],[/air|ac\b|condition/,"❄️"],[/fan/,"🌀"],[/fireplace/,"🪵"]];
const iconFor=e=>(ICONS.find(([re])=>re.test((e.name||"").toLowerCase()))||[0,e.kind==="outdoor"?"🧰":"🔌"])[1];
const coverOf=e=>(e.photos||[]).find(p=>p.what==="item")?.id||null;
function Cover({e,h,round}){
  const src=usePhoto(coverOf(e));
  return<div style={{height:h,borderRadius:round,overflow:"hidden",display:"flex",alignItems:"center",justifyContent:"center",background:"radial-gradient(circle at 50% 40%,rgba(232,207,122,0.16),rgba(0,0,0,0.25))"}}>
    {src?<img src={src} alt={`Photo of the ${e.name}`} style={{width:"100%",height:"100%",objectFit:"cover",display:"block"}}/>:<span aria-hidden="true" style={{fontSize:h*0.45,lineHeight:1}}>{iconFor(e)}</span>}
  </div>;
}
const timeLeft=dl=>{if(dl<0)return"ended";if(dl<=60)return`${dl} day${dl===1?"":"s"} left`;const m=Math.round(dl/30.44),y=Math.floor(m/12),r=m%12;return`${y?`${y} yr `:""}${r?`${r} mo `:""}left`;};
const warrantyOf=(e,now)=>{if(!e.warrantyEnd)return null;const dl=daysUntil(e.warrantyEnd,now);
  return{dl,color:dl<0?SUB:dl<=30?LATE:LAWN,short:dl<0?"Warranty ended":dl<=30?`Ends in ${dl} day${dl===1?"":"s"}`:`Covered to ${atNoon(e.warrantyEnd).toLocaleDateString("en-US",{month:"short",year:"numeric"})}`,
    pct:e.bought&&e.bought<e.warrantyEnd?Math.max(0,Math.min(1,dl/Math.max(1,daysUntil(e.warrantyEnd,atNoon(e.bought))))):null};};

function EquipmentTab({items,save,kind,f,phone,pill,field,editing,setEditing,onClose,now}){
  const [msg,setMsg]=useState(null),[busy,setBusy]=useState(false),[big,setBig]=useState(null),[confirmDel,setConfirmDel]=useState(false),[viewing,setViewing]=useState(null);
  const fileRef=useRef(null),what=useRef("plate"),rootRef=useRef(null);
  const list=items.filter(e=>e.kind===kind).sort((a,b)=>a.name.localeCompare(b.name));
  const today=localISO(now);
  const item=viewing&&items.find(x=>x.id===viewing);
  useEffect(()=>{setViewing(null);setBig(null);},[kind]);
  useEffect(()=>{if(!editing)rootRef.current?.querySelector("[data-focus]")?.focus();},[viewing,!!big,!!editing]);
  const start=e=>{setMsg(null);setConfirmDel(false);setEditing(e?{...e,photos:[...(e.photos||[])],orig:e.photos||[]}:{id:"e"+Date.now().toString(36),kind,name:"",photos:[],orig:[],isNew:true});};
  const set=(k,v)=>setEditing({...editing,[k]:v});
  const dropPhotos=ids=>{if(!offline)ids.forEach(id=>deleteDoc(photoRef(id)).catch(()=>{}));ids.forEach(id=>photoCache.delete(id));};
  const cancel=()=>{dropPhotos(editing.photos.map(p=>p.id).filter(id=>!editing.orig.some(p=>p.id===id)));setEditing(null);setMsg(null);};
  const saveItem=()=>{
    const e=editing;if(!e.name.trim())return setMsg("Give it a name first.");
    const clean=Object.fromEntries(Object.entries(e).filter(([k,v])=>!["orig","isNew"].includes(k)&&(Array.isArray(v)?v.length:String(v??"").trim())).map(([k,v])=>[k,typeof v==="string"?v.trim():v]));
    dropPhotos(e.orig.map(p=>p.id).filter(id=>!e.photos.some(p=>p.id===id)));
    save(e.isNew?[...items,clean]:items.map(x=>x.id===e.id?clean:x));setEditing(null);setMsg(null);setViewing(e.id);
  };
  const remove=()=>{dropPhotos([...editing.orig,...editing.photos].map(p=>p.id));save(items.filter(x=>x.id!==editing.id));setEditing(null);setViewing(null);};
  const pick=w=>{what.current=w;fileRef.current?.click();};
  // Shrinks and saves one photo; null if it couldn't.
  const storePhoto=async(file,itemId,w)=>{
    let data;try{data=await shrink(file);}catch(e){setMsg("That file isn't a photo I can open.");return null;}
    const id=itemId+"-"+Date.now().toString(36);
    if(!offline){try{await setDoc(photoRef(id),{data,item:itemId,what:w,at:today});}catch(e){setMsg("Couldn't save the photo. Check the connection and try again.");return null;}}
    photoCache.set(id,data);return{id,data};
  };
  const addPhoto=async file=>{
    if(!file)return;const w=what.current;setBusy(true);setMsg("Saving the photo…");
    // From the item's card: the picture of the item itself saves right away, no form.
    if(!editing){const e=item;const p=await storePhoto(file,e.id,w);
      if(p){const old=coverOf(e);if(old)dropPhotos([old]);save(items.map(x=>x.id!==e.id?x:{...x,photos:[...(x.photos||[]).filter(q=>q.id!==old),{id:p.id,what:w}]}));setMsg(null);}
      setBusy(false);return;}
    const p=await storePhoto(file,editing.id,w);if(!p){setBusy(false);return;}
    const old=w==="item"?editing.photos.filter(q=>q.what==="item").map(q=>q.id):[];
    let next={...editing,photos:[...editing.photos.filter(q=>!old.includes(q.id)),{id:p.id,what:w}]};setEditing(next);
    if(w==="item"){setMsg("Picture saved. It shows on the item's tile.");setBusy(false);return;}
    setMsg("Photo saved. Reading the text on it…");
    try{
      const T=await loadOcr();const {data:{text}}=await T.recognize(p.data,"eng");
      const got=readLabel(text,w),filled=Object.keys(got).filter(k=>!String(next[k]||"").trim());
      next={...next,...Object.fromEntries(filled.map(k=>[k,got[k]]))};setEditing(next);
      setMsg(filled.length?`Filled in from the photo: ${filled.map(k=>FOUND[k]).join(", ")}. Check them before you save.`:"Photo saved, but I couldn't read any new details off it. Type them in, or try a closer, sharper photo.");
    }catch(e){setMsg("Photo saved. The text reader didn't load, so type the details in.");}
    setBusy(false);
  };
  const small={...pill,fontSize:f(15),padding:`${f(5)}px ${f(11)}px`};
  const fileInput=<input ref={fileRef} type="file" accept="image/*" aria-label="Photo file" style={{display:"none"}} onChange={ev=>{addPhoto(ev.target.files?.[0]);ev.target.value="";}}/>;
  const note=msg&&<div role="status" style={{fontSize:f(16),color:"#CFE6FF",margin:`${f(6)}px 0`}}>{msg}</div>;

  if(big)return(<div ref={rootRef} style={{display:"contents"}}>
    <div style={{flex:1,minHeight:0,display:"flex",alignItems:"center",justifyContent:"center",overflow:"auto"}}><img src={big} alt="The photo, bigger" style={{maxWidth:"100%",maxHeight:phone?"70vh":"60vh",borderRadius:f(8)}}/></div>
    <div style={{display:"flex",justifyContent:"flex-end",marginTop:f(10)}}><button data-focus="" onClick={()=>setBig(null)} style={pill}>◀ Back</button></div>
  </div>);

  if(editing){const e=editing;return(<>
    {fileInput}
    <div style={{overflowY:"auto",minHeight:0,flex:1}}>
      <div style={{display:"flex",gap:f(8),flexWrap:"wrap",alignItems:"center",marginBottom:f(8)}}>
        <button disabled={busy} onClick={()=>pick("item")} style={{...small,opacity:busy?0.5:1}}>📸 Picture of the item</button>
        <button disabled={busy} onClick={()=>pick("plate")} style={{...small,opacity:busy?0.5:1}}>🏷️ Photo of the serial plate</button>
        <button disabled={busy} onClick={()=>pick("receipt")} style={{...small,opacity:busy?0.5:1}}>🧾 Photo of the receipt</button>
        {e.photos.map(p=><span key={p.id} style={{display:"inline-flex",alignItems:"center",gap:f(4)}}><Photo id={p.id} h={f(44)} onOpen={setBig}/><button aria-label={`Remove the ${p.what==="receipt"?"receipt":p.what==="item"?"item":"serial plate"} photo`} onClick={()=>set("photos",e.photos.filter(x=>x.id!==p.id))} style={{...small,padding:`${f(2)}px ${f(7)}px`,color:SUB}}>✕</button></span>)}
      </div>
      {note}
      <div style={{display:"grid",gridTemplateColumns:phone?"minmax(0,1fr)":"minmax(0,1fr) minmax(0,1fr)",gap:`${f(6)}px ${f(16)}px`}}>
        {FIELDS.map(([k,l,type],i)=><label key={k} style={{display:"block"}}>
          <div style={{fontSize:f(14),color:SUB,letterSpacing:"0.08em",marginBottom:f(3)}}>{l.toUpperCase()}</div>
          <input data-first={i===0?"":undefined} type={type||"text"} aria-label={l} value={e[k]||""} onChange={ev=>set(k,ev.target.value)} style={{...field,fontSize:f(17),padding:`${f(6)}px ${f(10)}px`}}/>
          {k==="warrantyEnd"&&<div style={{display:"flex",gap:f(5),flexWrap:"wrap",marginTop:f(4)}}><span style={{fontSize:f(14),color:SUB,alignSelf:"center"}}>From {e.bought?"purchase":"today"}:</span>{[1,2,3,5,10].map(n=><button key={n} onClick={()=>set("warrantyEnd",addYears(e.bought||today,n))} style={{...small,padding:`${f(3)}px ${f(9)}px`}}>{n} yr</button>)}</div>}
          {k==="manual"&&<div style={{marginTop:f(4)}}><button disabled={!(e.brand||e.model)} onClick={()=>window.open(`https://www.google.com/search?q=${encodeURIComponent(`${e.brand||""} ${e.model||e.name} owner's manual pdf`.trim())}`,"_blank","noopener")} style={{...small,padding:`${f(3)}px ${f(9)}px`,opacity:e.brand||e.model?1:0.4}}>🔎 Find the manual</button></div>}
        </label>)}
      </div>
    </div>
    <div style={{display:"flex",gap:f(10),marginTop:f(12),alignItems:"center",flexWrap:"wrap"}}>
      <button disabled={busy} onClick={saveItem} style={{...pill,fontWeight:"bold",background:LAWN+"33",border:`${f(2)}px solid ${LAWN}`}}>✓ Save</button>
      <button onClick={cancel} style={pill}>Cancel</button>
      <div style={{flex:1}}/>
      {!e.isNew&&(confirmDel?<><span style={{fontSize:f(16),color:LATE}}>Delete {e.name||"it"} and its photos?</span><button onClick={remove} style={{...pill,color:LATE}}>Delete</button><button onClick={()=>setConfirmDel(false)} style={pill}>Keep it</button></>
        :<button onClick={()=>setConfirmDel(true)} style={{...pill,color:SUB}}>🗑 Delete</button>)}
    </div>
  </>);}

  if(item){const e=item,w=warrantyOf(e,now),docs=(e.photos||[]).filter(p=>p.what!=="item");
    const row=(k,v)=><div style={{display:"grid",gridTemplateColumns:`${f(phone?96:120)}px minmax(0,1fr)`,gap:f(10),fontSize:f(18),lineHeight:1.3,padding:`${f(5)}px 0`,borderBottom:"1px solid rgba(255,255,255,0.08)"}}><span style={{color:SUB}}>{k}</span><span style={{color:v?TEXT:SUB,overflowWrap:"anywhere"}}>{v||"Not filled in yet"}</span></div>;
    return(<div ref={rootRef} style={{display:"contents"}}>
    {fileInput}
    <div style={{overflowY:"auto",minHeight:0,flex:1,display:"grid",gridTemplateColumns:phone?"minmax(0,1fr)":`${f(330)}px minmax(0,1fr)`,gap:f(20),alignContent:"start"}}>
      <div>
        <Cover e={e} h={f(phone?200:250)} round={f(14)}/>
        <button disabled={busy} onClick={()=>pick("item")} style={{...small,width:"100%",marginTop:f(8),opacity:busy?0.5:1}}>📸 {coverOf(e)?"Retake the picture":"Take a picture of it"}</button>
        {note}
        {docs.length>0&&<><div style={{fontSize:f(14),color:SUB,letterSpacing:"0.08em",margin:`${f(10)}px 0 ${f(5)}px`}}>SERIAL PLATE AND RECEIPT</div>
          <div style={{display:"flex",gap:f(8),flexWrap:"wrap"}}>{docs.map(p=><Photo key={p.id} id={p.id} h={f(70)} onOpen={setBig}/>)}</div></>}
      </div>
      <div style={{minWidth:0}}>
        <div style={{fontFamily:"Georgia,serif",fontSize:f(30),color:"#F6EBD3",lineHeight:1.1}}>{e.name}</div>
        <div style={{fontSize:f(19),color:LAWN,marginTop:f(3)}}>{[e.brand,e.model].filter(Boolean).join(" ")||"Brand and model not filled in yet"}</div>
        <div style={{margin:`${f(12)}px 0`,padding:f(12),borderRadius:f(12),background:"rgba(255,255,255,0.05)",border:`1px solid ${w?w.color+"66":"rgba(255,255,255,0.1)"}`}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline",gap:f(10),flexWrap:"wrap"}}>
            <span style={{fontSize:f(19),fontWeight:"bold",color:w?w.color:SUB}}>{!w?"No warranty date yet":w.dl<0?`Warranty ended ${longDate(e.warrantyEnd)}`:`Under warranty to ${longDate(e.warrantyEnd)}`}</span>
            {w&&w.dl>=0&&<span style={{fontSize:f(16),color:SUB}}>{timeLeft(w.dl)}</span>}
          </div>
          {w&&w.pct!==null&&<div aria-hidden="true" style={{height:f(8),borderRadius:f(4),background:"rgba(255,255,255,0.1)",marginTop:f(8),overflow:"hidden"}}><div style={{width:`${w.pct*100}%`,height:"100%",background:w.color}}/></div>}
          {e.warrantyNotes&&<div style={{fontSize:f(16),color:TEXT,marginTop:f(8),lineHeight:1.3}}>{e.warrantyNotes}</div>}
        </div>
        {row("Serial",e.serial)}
        {row("Bought",[e.bought&&longDate(e.bought),e.where].filter(Boolean).join(" at "))}
        {row("Price",e.price)}
        {e.notes&&row("Notes",e.notes)}
      </div>
    </div>
    <div style={{display:"flex",gap:f(10),marginTop:f(12),alignItems:"center",flexWrap:"wrap"}}>
      <button data-focus="" onClick={()=>{setViewing(null);setMsg(null);}} style={pill}>◀ All {kind==="outdoor"?"tools":"appliances"}</button>
      {e.manual&&<button onClick={()=>window.open(e.manual,"_blank","noopener")} style={pill}>📘 Manual</button>}
      <button onClick={()=>start(e)} style={pill}>✏️ Edit</button>
      <div style={{flex:1}}/>
      <button onClick={onClose} style={pill}>Close</button>
    </div>
  </div>);}

  return(<div ref={rootRef} style={{display:"contents"}}>
    <div style={{overflowY:"auto",minHeight:0,flex:1}}>
      <div style={{display:"grid",gridTemplateColumns:`repeat(${phone?2:4},minmax(0,1fr))`,gap:f(phone?10:14),padding:f(4)}}>
        {list.map(e=>{const w=warrantyOf(e,now);return(
          <button key={e.id} aria-label={`Open ${e.name}`} onClick={()=>{setMsg(null);setViewing(e.id);}} style={{display:"flex",flexDirection:"column",textAlign:"left",padding:0,overflow:"hidden",borderRadius:f(14),border:"1px solid rgba(255,255,255,0.12)",background:"rgba(255,255,255,0.04)",color:TEXT,fontFamily:SANS,cursor:"pointer",boxShadow:"0 4px 12px rgba(0,0,0,0.3)"}}>
            <Cover e={e} h={f(phone?100:120)} round={0}/>
            <div style={{padding:`${f(8)}px ${f(10)}px ${f(6)}px`,flex:1,minWidth:0,width:"100%",boxSizing:"border-box"}}>
              <div style={{fontSize:f(18),fontWeight:"bold",lineHeight:1.2}}>{e.name}</div>
              <div style={{fontSize:f(14),color:SUB,marginTop:f(2),whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{[e.brand,e.model].filter(Boolean).join(" ")||"Tap to fill in"}</div>
            </div>
            <div style={{width:"100%",boxSizing:"border-box",padding:`${f(4)}px ${f(10)}px`,fontSize:f(13),fontWeight:"bold",color:w?"#13200f":SUB,background:w?w.color:"rgba(255,255,255,0.06)"}}>{w?w.short:"No warranty date"}</div>
          </button>);})}
        <button onClick={()=>start(null)} style={{minHeight:f(phone?150:180),borderRadius:f(14),border:`${f(2)}px dashed rgba(255,255,255,0.25)`,background:"transparent",color:SUB,fontFamily:SANS,fontSize:f(17),cursor:"pointer"}}>＋ Add {kind==="outdoor"?"an outdoor tool":"an appliance"}</button>
      </div>
    </div>
    <div style={{display:"flex",gap:f(12),marginTop:f(12),alignItems:"center"}}>
      <div style={{flex:1,fontSize:f(15),color:SUB}}>{list.length} {kind==="outdoor"?"tool":"appliance"}{list.length===1?"":"s"}. Pick one for its details, photos and manual.</div>
      <button data-first="" onClick={onClose} style={pill}>Close</button>
    </div>
  </div>);
}

// Warranties ending within 30 days, soonest first, for the page's heads-up line.
const warrantiesSoon=(items,now)=>items.filter(e=>e.warrantyEnd).map(e=>({...e,dl:daysUntil(e.warrantyEnd,now)})).filter(e=>e.dl>=0&&e.dl<=30).sort((a,b)=>a.dl-b.dl);

export { EquipmentTab, EQUIP_START, warrantiesSoon };
