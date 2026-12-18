// ── BILL REPORTS — what each person paid, by the month it was paid ───────────
import { useState } from "react";
import { GOLD, fmt, todayISO } from "./constants";
import { paymentRows, monthlyTotals, monthReport, reportCSV, shiftMk, PEOPLE } from "./billSearch";

const PCOL={brad:"#2196F3",maryBeth:"#E91E63"};
const mLabel=(mk,o={month:"long",year:"numeric"})=>new Date(mk+"-01T12:00:00").toLocaleDateString("en-US",o);
const day=(iso,o={month:"short",day:"numeric"})=>iso?new Date(iso+"T12:00:00").toLocaleDateString("en-US",o):"no date";
const cents=n=>"$"+n.toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2});

function BillReports({bills,billHistory,billTemplates,nm,S,onOpenYear}){
  const cur=todayISO().slice(0,7);
  const [mk,setMk]=useState(cur),[who,setWho]=useState("all");
  const rows=paymentRows({bills,history:billHistory,templates:billTemplates});
  const end=mk<shiftMk(cur,-11)?shiftMk(mk,6):cur;
  const months=monthlyTotals(rows,end,12),max=Math.max(1,...months.map(m=>m.total));
  const rep=monthReport(rows,mk,billHistory);
  const undated=rows.filter(r=>!r.iso).length;
  const yr=mk.slice(0,4),ytd=p=>rows.filter(r=>r.person===p&&r.iso.slice(0,4)===yr&&r.iso.slice(0,7)<=mk).reduce((s,r)=>s+r.amount,0);
  const catMax=Math.max(1,...rep.cats.map(c=>c.total));
  const csv=()=>{const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([reportCSV(rep.list,nm)],{type:"text/csv"}));a.download=`bills-paid-${mk}.csv`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);};
  const nav={...S.btnGhost,padding:"5px 12px",fontSize:13};
  const chip=on=>({padding:"5px 12px",borderRadius:16,border:`1px solid ${on?S.T.accent:S.T.border}`,background:on?S.T.accent+"22":"transparent",color:on?S.T.text:S.T.sub,fontSize:12,cursor:"pointer",fontFamily:"Georgia,serif"});
  const month=mLabel(mk,{month:"long"});
  return(<div style={S.card} data-testid="bill-reports">
    <div style={{...S.h2,...S.row,flexWrap:"wrap",gap:8}}>
      <span>📊 Bills Paid by Month</span>
      <div style={{display:"flex",gap:6,alignItems:"center",flexWrap:"wrap"}}>
        <button style={nav} onClick={()=>setMk(shiftMk(mk,-1))} title="Month before">◀</button>
        <span style={{fontSize:14,color:S.T.text,minWidth:120,textAlign:"center"}}>{mLabel(mk)}</span>
        <button style={{...nav,opacity:mk>=cur?0.4:1}} disabled={mk>=cur} onClick={()=>setMk(shiftMk(mk,1))} title="Month after">▶</button>
        {mk!==cur&&<button style={nav} onClick={()=>setMk(cur)}>This month</button>}
      </div>
    </div>

    <div style={S.label}>Paid each month · tap a month</div>
    <div style={{display:"flex",alignItems:"flex-end",gap:4,height:150,padding:"0 2px",borderBottom:`1px solid ${S.T.border}`}}>
      {months.map(m=>{const sel=m.mk===mk;return(<div key={m.mk} onClick={()=>setMk(m.mk)} title={`${mLabel(m.mk)}: ${fmt(m.total)} (${nm.brad} ${fmt(m.brad)}, ${nm.maryBeth} ${fmt(m.maryBeth)})`} style={{flex:1,minWidth:0,height:"100%",display:"flex",flexDirection:"column",justifyContent:"flex-end",cursor:"pointer",borderRadius:4,background:sel?S.T.accent+"18":"transparent"}}>
        {sel&&m.total>0&&<div style={{fontSize:10,color:S.T.text,textAlign:"center",fontFamily:"monospace",whiteSpace:"nowrap",overflow:"visible"}}>{fmt(m.total)}</div>}
        <div style={{display:"flex",flexDirection:"column-reverse",height:`${m.total/max*82}%`,minHeight:m.total?3:0,borderRadius:"3px 3px 0 0",overflow:"hidden",outline:sel?`2px solid ${S.T.accent}`:"none"}}>
          {PEOPLE.map(p=>m[p]>0&&<div key={p} style={{height:`${m[p]/m.total*100}%`,background:PCOL[p]}}/>)}
        </div>
      </div>);})}
    </div>
    <div style={{display:"flex",gap:4,padding:"3px 2px 0"}}>
      {months.map(m=><div key={m.mk} style={{flex:1,minWidth:0,textAlign:"center",fontSize:10,color:m.mk===mk?S.T.accent:S.T.sub,fontWeight:m.mk===mk?"bold":"normal",overflow:"hidden",whiteSpace:"nowrap"}}>{mLabel(m.mk,{month:"short"}).slice(0,3)}{m.mk.endsWith("-01")?<div style={{fontSize:9}}>’{m.mk.slice(2,4)}</div>:null}</div>)}
    </div>
    <div style={{display:"flex",gap:14,flexWrap:"wrap",fontSize:12,color:S.T.sub,margin:"8px 0 16px"}}>
      {PEOPLE.map(p=><span key={p} style={{display:"inline-flex",gap:5,alignItems:"center"}}><span style={{width:10,height:10,borderRadius:2,background:PCOL[p]}}/>{nm[p]}</span>)}
      <span>{yr} through {month}: <b style={{color:PCOL.brad}}>{nm.brad} {fmt(ytd("brad"))}</b> · <b style={{color:PCOL.maryBeth}}>{nm.maryBeth} {fmt(ytd("maryBeth"))}</b></span>
    </div>

    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(130px,1fr))",gap:10,marginBottom:12}}>
      <div style={{...S.cardSm,marginBottom:0,borderTop:`3px solid ${GOLD}`}}>
        <div style={S.label}>Paid in {month}</div>
        <div style={{fontSize:18,color:GOLD,fontFamily:"monospace",fontWeight:"bold"}}>{cents(rep.total)}</div>
        <div style={{fontSize:11,color:S.T.sub}}>{rep.list.length} payment{rep.list.length===1?"":"s"}{rep.late?` · ${rep.late} after the due date`:""}</div>
      </div>
      {PEOPLE.map(p=><div key={p} style={{...S.cardSm,marginBottom:0,borderTop:`3px solid ${PCOL[p]}`}}>
        <div style={S.label}>{nm[p]} paid</div>
        <div style={{fontSize:18,color:PCOL[p],fontFamily:"monospace",fontWeight:"bold"}}>{cents(rep.by[p].total)}</div>
        <div style={{fontSize:11,color:S.T.sub}}>{rep.by[p].list.length} bill{rep.by[p].list.length===1?"":"s"}</div>
      </div>)}
    </div>
    {rep.total>0&&<div style={{display:"flex",height:12,borderRadius:6,overflow:"hidden",marginBottom:18}} title="Share of what was paid this month">
      {PEOPLE.map(p=>rep.by[p].total>0&&<div key={p} style={{width:`${rep.by[p].total/rep.total*100}%`,background:PCOL[p]}}/>)}
    </div>}

    {rep.cats.length>0&&<div style={{marginBottom:18}}>
      <div style={S.label}>By category</div>
      {rep.cats.map(c=><div key={c.cat} style={{display:"grid",gridTemplateColumns:"minmax(80px,120px) 1fr 76px",gap:8,alignItems:"center",padding:"3px 0"}}>
        <span style={{fontSize:12,color:S.T.text,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{c.cat}</span>
        <div style={{height:10,background:S.T.border,borderRadius:5,overflow:"hidden"}}><div style={{display:"flex",width:`${Math.max(3,c.total/catMax*100)}%`,height:"100%"}}>{PEOPLE.map(p=>c[p]>0&&<div key={p} style={{width:`${c[p]/c.total*100}%`,background:PCOL[p]}}/>)}</div></div>
        <span style={{fontSize:12,fontFamily:"monospace",textAlign:"right",color:S.T.text}}>{fmt(c.total)}</span>
      </div>)}
    </div>}

    <div style={{...S.row,flexWrap:"wrap",gap:8,marginBottom:8}}>
      <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
        <button style={chip(who==="all")} onClick={()=>setWho("all")}>Everyone</button>
        {PEOPLE.map(p=><button key={p} style={chip(who===p)} onClick={()=>setWho(p)}>{nm[p]}</button>)}
      </div>
      {rep.list.length>0&&<button style={{...S.btnGhost,padding:"5px 12px",fontSize:12}} onClick={csv} title="Download this month's payments as a spreadsheet file">⬇ Download CSV</button>}
    </div>
    {rep.list.length===0&&<div style={{color:S.T.sub,fontSize:13,padding:"12px 0"}}>Nothing marked paid in {month}.</div>}
    {(who==="all"?PEOPLE:[who]).map(p=>rep.by[p].list.length>0&&<div key={p} style={{marginBottom:14}}>
      <div style={{...S.row,padding:"6px 0",borderBottom:`2px solid ${PCOL[p]}`,marginBottom:4}}>
        <span style={{fontSize:14,color:PCOL[p],fontWeight:"bold"}}>{nm[p]}</span>
        <span style={{fontSize:13,color:S.T.text,fontFamily:"monospace"}}>{cents(rep.by[p].total)}</span>
      </div>
      {rep.by[p].list.map(r=><div key={r.key} style={{display:"grid",gridTemplateColumns:"58px 1fr auto",gap:8,alignItems:"baseline",padding:"6px 0",borderBottom:`1px solid ${S.T.border}`}}>
        <span style={{fontSize:12,color:S.T.sub,fontFamily:"monospace"}}>{day(r.iso)}</span>
        <div style={{minWidth:0}}>
          <span onClick={()=>onOpenYear&&onOpenYear(r.name)} title="See this bill month by month" style={{fontSize:14,color:S.T.text,cursor:"pointer",textDecoration:"underline dotted",textUnderlineOffset:3}}>{r.name}</span>
          <div style={{fontSize:11,color:S.T.sub,display:"flex",gap:8,flexWrap:"wrap"}}>
            {r.dueDate&&<span style={{color:r.iso>r.dueDate?"#FF9800":S.T.sub}}>due {day(r.dueDate,{month:"short",day:"numeric",year:r.dueDate.slice(0,4)===yr?undefined:"numeric"})}{r.iso>r.dueDate?" · paid late":""}</span>}
            {r.category&&<span>{r.category}</span>}
            {r.payee&&<span>{r.payee}</span>}
          </div>
        </div>
        <span style={{fontSize:14,fontFamily:"monospace",color:S.T.text}}>{cents(r.amount)}</span>
      </div>)}
    </div>)}
    {rep.payBacks.length>0&&<div style={{fontSize:12,color:S.T.sub,marginTop:4}}>Not counted above: {rep.payBacks.map((b,i)=><span key={i}>{i?" · ":""}💸 {nm[b.person]} paid {nm[b.person==="brad"?"maryBeth":"brad"]} back {cents(b.amount)} on {day(b.iso)}</span>)}</div>}
    <div style={{fontSize:11,color:S.T.sub,marginTop:10}}>Goes by the day each of you marked your part paid, not the due date. A shared bill counts half for each of you.{undated?` ${undated} older payment${undated===1?" has":"s have"} no date and ${undated===1?"isn't":"aren't"} shown.`:""}</div>
  </div>);
}

export { BillReports };
