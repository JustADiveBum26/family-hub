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

function Photo({id,h,onOpen}){
  const [src,setSrc]=useState(photoCache.get(id)||null);
  useEffect(()=>{if(src||offline)return;let live=true;
    getDoc(photoRef(id)).then(s=>{const d=s.exists()?s.data().data:null;if(d){photoCache.set(id,d);if(live)setSrc(d);}}).catch(()=>{});
    return()=>{live=false;};},[id]);
  return src?<button onClick={()=>onOpen(src)} aria-label="Show the photo bigger" style={{padding:0,border:"none",background:"none",cursor:"pointer",borderRadius:6}}><img src={src} alt="" style={{height:h,borderRadius:6,display:"block"}}/></button>
    :<span style={{fontSize:13,color:SUB}}>Loading photo…</span>;
}

function EquipmentTab({items,save,kind,f,phone,pill,field,editing,setEditing,onClose,now}){
  const [msg,setMsg]=useState(null),[busy,setBusy]=useState(false),[big,setBig]=useState(null),[confirmDel,setConfirmDel]=useState(false),[shown,setShown]=useState({});
  const fileRef=useRef(null),what=useRef("plate");
  const list=items.filter(e=>e.kind===kind).sort((a,b)=>a.name.localeCompare(b.name));
  const today=localISO(now);
  const start=e=>{setMsg(null);setConfirmDel(false);setEditing(e?{...e,photos:[...(e.photos||[])],orig:e.photos||[]}:{id:"e"+Date.now().toString(36),kind,name:"",photos:[],orig:[],isNew:true});};
  const set=(k,v)=>setEditing({...editing,[k]:v});
  const dropPhotos=ids=>{if(!offline)ids.forEach(id=>deleteDoc(photoRef(id)).catch(()=>{}));ids.forEach(id=>photoCache.delete(id));};
  const cancel=()=>{dropPhotos(editing.photos.map(p=>p.id).filter(id=>!editing.orig.some(p=>p.id===id)));setEditing(null);};
  const saveItem=()=>{
    const e=editing;if(!e.name.trim())return setMsg("Give it a name first.");
    const clean=Object.fromEntries(Object.entries(e).filter(([k,v])=>!["orig","isNew"].includes(k)&&(Array.isArray(v)?v.length:String(v??"").trim())).map(([k,v])=>[k,typeof v==="string"?v.trim():v]));
    dropPhotos(e.orig.map(p=>p.id).filter(id=>!e.photos.some(p=>p.id===id)));
    save(e.isNew?[...items,clean]:items.map(x=>x.id===e.id?clean:x));setEditing(null);setMsg(null);
  };
  const remove=()=>{dropPhotos([...editing.orig,...editing.photos].map(p=>p.id));save(items.filter(x=>x.id!==editing.id));setEditing(null);};
  const pick=w=>{what.current=w;fileRef.current?.click();};
  const addPhoto=async file=>{
    if(!file)return;setBusy(true);setMsg("Saving the photo…");
    let data;try{data=await shrink(file);}catch(e){setBusy(false);return setMsg("That file isn't a photo I can open.");}
    const id=editing.id+"-"+Date.now().toString(36),w=what.current;
    if(!offline){try{await setDoc(photoRef(id),{data,item:editing.id,what:w,at:today});}catch(e){setBusy(false);return setMsg("Couldn't save the photo. Check the connection and try again.");}}
    photoCache.set(id,data);
    let next={...editing,photos:[...editing.photos,{id,what:w}]};setEditing(next);
    setMsg("Photo saved. Reading the text on it…");
    try{
      const T=await loadOcr();const {data:{text}}=await T.recognize(data,"eng");
      const got=readLabel(text,w),filled=Object.keys(got).filter(k=>!String(next[k]||"").trim());
      next={...next,...Object.fromEntries(filled.map(k=>[k,got[k]]))};setEditing(next);
      setMsg(filled.length?`Filled in from the photo: ${filled.map(k=>FOUND[k]).join(", ")}. Check them before you save.`:"Photo saved, but I couldn't read any new details off it. Type them in, or try a closer, sharper photo.");
    }catch(e){setMsg("Photo saved. The text reader didn't load, so type the details in.");}
    setBusy(false);
  };
  const badge=e=>{if(!e.warrantyEnd)return null;const dl=daysUntil(e.warrantyEnd,now);
    return<span style={{fontSize:f(15),color:dl<0?SUB:dl<=30?LATE:LAWN}}>{dl<0?`Warranty ended ${longDate(e.warrantyEnd)}`:dl<=30?`Warranty ends in ${dl} day${dl===1?"":"s"}`:`Under warranty to ${longDate(e.warrantyEnd)}`}</span>;};
  const small={...pill,fontSize:f(15),padding:`${f(5)}px ${f(11)}px`};
  const fact=(k,v)=>v?<div style={{fontSize:f(16),lineHeight:1.3}}><span style={{color:SUB}}>{k}: </span>{v}</div>:null;

  if(big)return(<>
    <div style={{flex:1,minHeight:0,display:"flex",alignItems:"center",justifyContent:"center",overflow:"auto"}}><img src={big} alt="Photo of the serial plate or receipt" style={{maxWidth:"100%",maxHeight:phone?"70vh":"60vh",borderRadius:f(8)}}/></div>
    <div style={{display:"flex",justifyContent:"flex-end",marginTop:f(10)}}><button data-first="" onClick={()=>setBig(null)} style={pill}>◀ Back</button></div>
  </>);

  if(editing){const e=editing;return(<>
    <input ref={fileRef} type="file" accept="image/*" aria-label="Photo file" style={{display:"none"}} onChange={ev=>{addPhoto(ev.target.files?.[0]);ev.target.value="";}}/>
    <div style={{overflowY:"auto",minHeight:0,flex:1}}>
      <div style={{display:"flex",gap:f(8),flexWrap:"wrap",alignItems:"center",marginBottom:f(8)}}>
        <button disabled={busy} onClick={()=>pick("plate")} style={{...small,opacity:busy?0.5:1}}>📷 Photo of the serial plate</button>
        <button disabled={busy} onClick={()=>pick("receipt")} style={{...small,opacity:busy?0.5:1}}>🧾 Photo of the receipt</button>
        {e.photos.map(p=><span key={p.id} style={{display:"inline-flex",alignItems:"center",gap:f(4)}}><Photo id={p.id} h={f(44)} onOpen={setBig}/><button aria-label={`Remove the ${p.what==="receipt"?"receipt":"serial plate"} photo`} onClick={()=>set("photos",e.photos.filter(x=>x.id!==p.id))} style={{...small,padding:`${f(2)}px ${f(7)}px`,color:SUB}}>✕</button></span>)}
      </div>
      {msg&&<div role="status" style={{fontSize:f(16),color:"#CFE6FF",marginBottom:f(8)}}>{msg}</div>}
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

  return(<>
    <div style={{overflowY:"auto",minHeight:0,flex:1}}>
      {list.length===0&&<div style={{fontSize:f(18),color:SUB,padding:`${f(10)}px 0`}}>Nothing here yet.</div>}
      {list.map(e=>{const miss=[!e.model&&"model",!e.serial&&"serial number",!e.bought&&"purchase date",!e.warrantyEnd&&"warranty"].filter(Boolean);return(
        <div key={e.id} style={{borderBottom:"1px solid rgba(255,255,255,0.08)",padding:`${f(8)}px 0`}}>
          <div style={{display:"flex",alignItems:"baseline",gap:f(10),flexWrap:"wrap"}}>
            <span style={{fontSize:f(21),fontWeight:"bold",color:LAWN}}>{e.name}</span>
            {(e.brand||e.model)&&<span style={{fontSize:f(17),color:TEXT}}>{[e.brand,e.model].filter(Boolean).join(" ")}</span>}
            {badge(e)}
            <span style={{flex:1}}/>
            {e.manual&&<button onClick={()=>window.open(e.manual,"_blank","noopener")} style={small}>📘 Manual</button>}
            {e.photos?.length>0&&<button onClick={()=>setShown({...shown,[e.id]:!shown[e.id]})} style={small}>📷 {e.photos.length}</button>}
            <button aria-label={`Edit ${e.name}`} onClick={()=>start(e)} style={small}>✏️ Edit</button>
          </div>
          <div style={{display:"grid",gridTemplateColumns:phone?"minmax(0,1fr)":"repeat(3,minmax(0,1fr))",gap:`${f(2)}px ${f(14)}px`,marginTop:f(4),fontFamily:SANS}}>
            {fact("Serial",e.serial)}
            {fact("Bought",[e.bought&&longDate(e.bought),e.where,e.price].filter(Boolean).join(" · "))}
            {fact("Warranty",e.warrantyNotes)}
          </div>
          {e.notes&&<div style={{fontSize:f(16),color:SUB,marginTop:f(3)}}>{e.notes}</div>}
          {miss.length>0&&<div style={{fontSize:f(14),color:SUB,marginTop:f(3)}}>Not filled in yet: {miss.join(", ")}</div>}
          {shown[e.id]&&<div style={{display:"flex",gap:f(8),flexWrap:"wrap",marginTop:f(6)}}>{e.photos.map(p=><Photo key={p.id} id={p.id} h={f(90)} onOpen={setBig}/>)}</div>}
        </div>);})}
    </div>
    <div style={{display:"flex",gap:f(12),marginTop:f(12),alignItems:"center"}}>
      <button onClick={()=>start(null)} style={pill}>＋ Add {kind==="outdoor"?"an outdoor tool":"an appliance"}</button>
      <div style={{flex:1}}/>
      <button data-first="" onClick={onClose} style={pill}>Close</button>
    </div>
  </>);
}

// Warranties ending within 30 days, soonest first, for the page's heads-up line.
const warrantiesSoon=(items,now)=>items.filter(e=>e.warrantyEnd).map(e=>({...e,dl:daysUntil(e.warrantyEnd,now)})).filter(e=>e.dl>=0&&e.dl<=30).sort((a,b)=>a.dl-b.dl);

export { EquipmentTab, EQUIP_START, warrantiesSoon };
