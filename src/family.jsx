// ── Family features: chores, message board, settings, bills, meals, ledger ────
import { useState, useEffect, useRef } from "react";
import { store } from "./store";
import { rollForwardRecurring, DAYS, DSHORT, MEAL_TYPES, CHORE_MASTER, USERS, GOLD, BILL_CATS, SHOP_CATS, SHOP_STORES, POINT_VALUE, fmt, todayName, billPaid, weekKeyOf, weekKeyOffset, dateOfWeekDay, weekLabel, normalizeWeek, localISO, todayISO, isoDateForDayName, logChoreDone, unlogChoreDone, addMonthToDate, daysUntil, sortOpenTodos, shareTodo, completeLinkedTodo, syncLinkedPersonal, syncLinkedShared, canShowChoreRow } from "./constants";
import { DayPills, QuickAddChip, SavedListCard, ApprovalRow, EditFormCard, DueTag, ConfirmDelete } from "./shared";
import { DateField } from "./calendar";
import { ModalOverlay } from "./modalOverlay";
import { RECIPE_LIBRARY } from "./recipeLibrary";
import { searchBills } from "./billSearch";
import { BillReports } from "./billReports";

// ── CHORE LEADERBOARD — this week's points + a daily-completion streak ───────
function ChoreLeaderboard({chores,choreLog,S}){
  const now=new Date();
  const weekStart=new Date(now);weekStart.setDate(now.getDate()-now.getDay());
  const wsISO=`${weekStart.getFullYear()}-${String(weekStart.getMonth()+1).padStart(2,"0")}-${String(weekStart.getDate()).padStart(2,"0")}`;
  const log=choreLog||[];
  const active=USERS.filter(u=>(chores||[]).some(c=>c.assignee===u.key));
  if(active.length===0||log.length===0)return null;
  const rows=active.map(u=>{
    const mine=log.filter(e=>e.assignee===u.key);
    const weekPts=mine.filter(e=>e.date>=wsISO).reduce((s,e)=>s+(e.points||0),0);
    const days=new Set(mine.map(e=>e.date));
    let streak=0,cursor=new Date(now);
    while(true){
      const key=`${cursor.getFullYear()}-${String(cursor.getMonth()+1).padStart(2,"0")}-${String(cursor.getDate()).padStart(2,"0")}`;
      if(!days.has(key))break;
      streak++;cursor.setDate(cursor.getDate()-1);
    }
    return{u,weekPts,streak,count:mine.filter(e=>e.date>=wsISO).length};
  }).filter(r=>r.weekPts>0||r.streak>0).sort((a,b)=>b.weekPts-a.weekPts||b.streak-a.streak);
  if(rows.length===0)return null;
  return(<div style={{...S.card,padding:"14px 18px"}}>
    <div style={{...S.h2,fontSize:14,marginBottom:10,paddingBottom:8}}>🏆 This Week</div>
    <div style={{display:"flex",gap:10,flexWrap:"wrap"}}>
      {rows.map((r,i)=>(<div key={r.u.key} style={{display:"flex",alignItems:"center",gap:8,background:r.u.color+"14",border:`1px solid ${r.u.color}44`,borderRadius:10,padding:"8px 14px"}}>
        {i===0&&<span style={{fontSize:14}}>👑</span>}
        <span style={{fontSize:13,color:r.u.color,fontWeight:"bold"}}>{r.u.emoji} {r.u.label}</span>
        <span style={{fontSize:12,color:S.T.sub}}>{r.count} done</span>
        {r.streak>=2&&<span style={{fontSize:12,color:"#FF9800"}}>🔥{r.streak}d</span>}
      </div>))}
    </div>
  </div>);
}

// ── CHORES TAB ────────────────────────────────────────────────────────────────
function ChoresTab({chores,setChores,choreLog,setChoreLog,appSettings,S,currentUser}){
  const isParent=currentUser==="brad"||currentUser==="maryBeth";
  const [showAssign,setShowAssign]=useState(false);
  const [editingId,setEditingId]=useState(null);
  const [editForm,setEditForm]=useState({});
  const [form,setForm]=useState({assignee:"",task:"",customTask:"",points:5,due:"",days:[]});
  const save=u=>{setChores(u);store.save("fp2:chores",u);};
  const visibleUsers=USERS.filter(u=>canShowChoreRow(appSettings,u.key));
  const firstUser=visibleUsers.length>0?visibleUsers[0].key:"bradyn";
  const showPoints=appSettings.showPoints;
  const toggleDay=d=>setForm(f=>({...f,days:f.days.includes(d)?f.days.filter(x=>x!==d):[...f.days,d]}));
  const addChore=()=>{
    const task=(form.customTask||form.task||"").trim();
    if(!task)return;
    const assignee=form.assignee||firstUser;
    save([...chores,{id:Date.now(),assignee,task,points:form.points,due:form.due,days:form.days,done:false,donedays:{},createdAt:new Date().toLocaleDateString()}]);
    setForm({assignee:"",task:"",customTask:"",points:5,due:"",days:[]});
    setShowAssign(false);
  };
  const startEdit=c=>{setEditingId(c.id);setEditForm({assignee:c.assignee,task:c.task,points:c.points||5,due:c.due||"",days:c.days||[]});};
  const saveEdit=id=>{save(chores.map(c=>c.id===id?{...c,...editForm}:c));setEditingId(null);};
  const toggleDone=id=>{
    const c=chores.find(x=>x.id===id);
    if(!c)return;
    const nowDone=!c.done;
    save(chores.map(x=>x.id===id?{...x,done:nowDone,doneAt:nowDone?new Date().toLocaleDateString():null}:x));
    if(nowDone)logChoreDone(choreLog,setChoreLog,{choreId:c.id,assignee:c.assignee,points:c.points,task:c.task});
    else unlogChoreDone(choreLog,setChoreLog,c.id);
  };
  const del=id=>save(chores.filter(c=>c.id!==id));
  const tn=todayName();

  return(<div>
    <ChoreLeaderboard chores={chores} choreLog={choreLog} S={S}/>
    {isParent&&<div style={{...S.row,marginBottom:14,flexWrap:"wrap",gap:8}}>
      <div style={{fontSize:15,color:S.T.accent}}>Task Assignments</div>
      <button style={S.btn()} onClick={()=>{setShowAssign(!showAssign);if(!showAssign)setForm({assignee:firstUser,task:"",customTask:"",points:5,due:"",days:[]});}}>{showAssign?"Cancel":"Add Task"}</button>
    </div>}
    {showAssign&&isParent&&<div style={S.card}>
      <div style={S.h2}>Assign a Task</div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(150px,1fr))",gap:10,marginBottom:10}}>
        <div><div style={S.label}>Who</div><select style={S.select} value={form.assignee||firstUser} onChange={e=>setForm({...form,assignee:e.target.value})}>{visibleUsers.map(u=><option key={u.key} value={u.key}>{u.label}</option>)}</select></div>
        <div><div style={S.label}>Pick from List</div><select style={S.select} value={form.task} onChange={e=>setForm({...form,task:e.target.value,customTask:e.target.value})}><option value="">— select —</option>{CHORE_MASTER.map(c=><option key={c} value={c}>{c}</option>)}</select></div>
        <div><div style={S.label}>Or type custom</div><input style={S.input} placeholder="Custom task..." value={form.customTask} onChange={e=>setForm({...form,customTask:e.target.value})}/></div>
        {showPoints&&<div><div style={S.label}>Points</div><input style={S.input} type="number" value={form.points} onChange={e=>setForm({...form,points:+e.target.value})}/></div>}
        <div><div style={S.label}>One-time due date</div><input style={S.input} type="date" value={form.due} onChange={e=>setForm({...form,due:e.target.value})}/></div>
      </div>
      <div style={{marginBottom:10}}>
        <div style={S.label}>Recurring days (weekly) — pick which days it repeats</div>
        <DayPills selected={form.days} onToggle={toggleDay} S={S}/>
      </div>
      <div style={{fontSize:12,color:S.T.sub,marginBottom:10}}>Task: <strong style={{color:S.T.text}}>{form.customTask||form.task||"none yet"}</strong>{form.days.length>0?" — repeats: "+form.days.map((_,i2)=>DSHORT[DAYS.indexOf(_)]).join(", "):""}</div>
      <button style={S.btn()} onClick={addChore}>Assign Task</button>
    </div>}
    {visibleUsers.length===0&&<div style={{...S.card,textAlign:"center",padding:32,color:S.T.sub}}>No task lists active yet. Enable them in Settings.</div>}
    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(260px,1fr))",gap:14}}>
      {visibleUsers.map(u=>{
        const uc=chores.filter(c=>c.assignee===u.key);
        const recurring2=uc.filter(c=>c.days&&c.days.length>0);
        const oneoff=uc.filter(c=>!c.days||c.days.length===0);
        const done=oneoff.filter(c=>c.done),todo=oneoff.filter(c=>!c.done);
        const pts=done.reduce((s,c)=>s+(c.points||0),0);
        return(<div key={u.key} style={S.card}>
          <div style={{...S.h2,...S.row}}><span>{u.emoji} {u.label}</span><div style={{display:"flex",gap:6,alignItems:"center"}}>{showPoints&&<span style={{...S.tag(u.color),fontSize:10}}>{pts} pts</span>}<span style={{fontSize:11,color:S.T.sub}}>{done.length}/{oneoff.length}</span></div></div>
          {recurring2.length>0&&<div style={{marginBottom:10}}>
            <div style={{...S.label,marginBottom:4}}>RECURRING</div>
            {recurring2.map(c=>{
              if(editingId===c.id)return(<div key={c.id} style={{padding:"8px 0",borderBottom:`1px solid ${S.T.border}`}}>
                <EditFormCard S={S} compact columns="1fr 1fr" values={editForm} onChange={(k,v)=>setEditForm({...editForm,[k]:v})} onSave={()=>saveEdit(c.id)} onCancel={()=>setEditingId(null)}
                  fields={[
                    {key:"assignee",label:"Who",type:"select",options:visibleUsers.map(u2=>({value:u2.key,label:u2.label}))},
                    {key:"task",label:"Task"},
                    {key:"points",label:"Points",type:"number",hidden:()=>!showPoints},
                    {key:"days",label:"Days",type:"days",full:true},
                  ]}/>
              </div>);
              const doneToday=(c.donedays||{})[todayISO()];
              const schedToday=c.days.includes(tn);
              return(<div key={c.id} style={{display:"flex",gap:8,padding:"6px 0",borderBottom:`1px solid ${S.T.border}`,alignItems:"flex-start"}}>
                <div style={{flex:1}}>
                  <div style={{fontSize:12,color:S.T.text,marginBottom:3}}>{c.task}</div>
                  <div style={{display:"flex",gap:3,flexWrap:"wrap"}}>
                    {c.days.map((d2,i2)=><span key={d2} style={{...S.tag(schedToday&&d2===tn?(doneToday?"#4CAF50":S.T.accent):S.T.sub),fontSize:9,padding:"1px 5px"}}>{DSHORT[DAYS.indexOf(d2)]}</span>)}
                  </div>
                </div>
                {schedToday&&<div style={{fontSize:10,color:doneToday?"#4CAF50":"#FF9800",fontFamily:"monospace",whiteSpace:"nowrap"}}>{doneToday?"Done":"Today"}</div>}
                {isParent&&<div style={{display:"flex",gap:4}}><button style={{...S.btnGhost,padding:"2px 7px",fontSize:10}} onClick={()=>startEdit(c)}>Edit</button><button style={S.btnDanger} onClick={()=>del(c.id)}>X</button></div>}
              </div>);
            })}
          </div>}
          {oneoff.length>0&&<div>
            <div style={{...S.label,marginBottom:4}}>ONE-TIME TASKS</div>
            {todo.map(c=>{
              if(editingId===c.id)return(<div key={c.id} style={{padding:"8px 0",borderBottom:`1px solid ${S.T.border}`}}>
                <EditFormCard S={S} compact columns="1fr 1fr" values={editForm} onChange={(k,v)=>setEditForm({...editForm,[k]:v})} onSave={()=>saveEdit(c.id)} onCancel={()=>setEditingId(null)}
                  fields={[
                    {key:"assignee",label:"Who",type:"select",options:visibleUsers.map(u2=>({value:u2.key,label:u2.label}))},
                    {key:"task",label:"Task"},
                    {key:"due",label:"Due Date",type:"date"},
                    {key:"points",label:"Points",type:"number",hidden:()=>!showPoints},
                  ]}/>
              </div>);
              return(<div key={c.id} style={{display:"flex",gap:8,padding:"7px 0",borderBottom:`1px solid ${S.T.border}`,alignItems:"center"}}>
                <div onClick={()=>toggleDone(c.id)} style={{width:26,height:26,borderRadius:5,border:`2px solid ${S.T.border}`,cursor:"pointer",flexShrink:0}}/>
                <div style={{flex:1}}><div style={{fontSize:13,color:S.T.text}}>{c.task}</div>{c.due&&<div style={{fontSize:11,color:S.T.sub}}>Due: {c.due}</div>}{showPoints&&<div style={{fontSize:11,color:S.T.accent}}>{c.points} pts</div>}</div>
                {isParent&&<div style={{display:"flex",gap:4}}><button style={{...S.btnGhost,padding:"2px 7px",fontSize:10}} onClick={()=>startEdit(c)}>Edit</button><button style={S.btnDanger} onClick={()=>del(c.id)}>X</button></div>}
              </div>);
            })}
            {done.length>0&&<div style={{marginTop:6}}><div style={{...S.label,fontSize:10,marginBottom:3}}>DONE</div>{done.map(c=><div key={c.id} style={{display:"flex",gap:8,padding:"4px 0",alignItems:"center",opacity:0.45}}>
              <div onClick={()=>toggleDone(c.id)} style={{width:26,height:26,borderRadius:5,border:"2px solid #4CAF50",background:"#4CAF50",cursor:"pointer",flexShrink:0,display:"flex",alignItems:"center",justifyContent:"center",color:"#0d0d08",fontSize:14,fontWeight:"bold"}}>✓</div>
              <span style={{fontSize:12,color:S.T.sub,textDecoration:"line-through",flex:1}}>{c.task}</span>
              {isParent&&<button style={S.btnDanger} onClick={()=>del(c.id)}>X</button>}
            </div>)}</div>}
          </div>}
          {uc.length===0&&<div style={{fontSize:13,color:S.T.sub,textAlign:"center",padding:"12px 0"}}>No tasks assigned</div>}
        </div>);
      })}
    </div>
  </div>);
}

// ── KID CHORE VIEW ────────────────────────────────────────────────────────────
function KidChoreView({chores,setChores,choreLog,setChoreLog,userKey,userName,userColor,appSettings,S}){
  const myChores=(chores||[]).filter(c=>c.assignee===userKey);
  const recurring=myChores.filter(c=>c.days&&c.days.length>0);
  const oneoff=myChores.filter(c=>(!c.days||c.days.length===0)&&!c.done);
  const tn=todayName();
  const save=u=>{setChores(u);store.save("fp2:chores",u);};
  const toggleDayDone=(id,day)=>{
    const c=chores.find(x=>x.id===id);
    if(!c)return;
    const dateKey=isoDateForDayName(day);
    const nowDone=!(c.donedays||{})[dateKey];
    save(chores.map(x=>{
      if(x.id!==id)return x;
      const dd={...(x.donedays||{}),[dateKey]:nowDone};
      return{...x,donedays:dd};
    }));
    if(nowDone)logChoreDone(choreLog,setChoreLog,{choreId:c.id,assignee:c.assignee,points:c.points,task:c.task});
    else unlogChoreDone(choreLog,setChoreLog,c.id);
  };
  return(<div>
    <ChoreLeaderboard chores={chores} choreLog={choreLog} S={S}/>
    {recurring.length>0&&<div style={S.card}>
      <div style={S.h2}>My Weekly Chores</div>
      {recurring.map(c=>{
        const doneToday=(c.donedays||{})[todayISO()];
        const schedToday=c.days.includes(tn);
        return(<div key={c.id} style={{padding:"8px 0",borderBottom:`1px solid ${S.T.border}`}}>
          <div style={{...S.row,marginBottom:4}}>
            <div style={{fontSize:13,color:doneToday?"#4CAF50":S.T.text,textDecoration:doneToday?"line-through":"none"}}>{c.task}</div>
            {schedToday&&<button onClick={()=>toggleDayDone(c.id,tn)} style={{...S.btn(doneToday?"#4CAF50":userColor||S.T.accent),padding:"4px 12px",fontSize:11}}>{doneToday?"Done!":"Mark Done"}</button>}
          </div>
          <div style={{display:"flex",gap:3,flexWrap:"wrap"}}>
            {DAYS.map((d,i)=>c.days.includes(d)?<span key={d} style={{...S.tag((c.donedays||{})[isoDateForDayName(d)]?"#4CAF50":d===tn?S.T.accent:S.T.sub),fontSize:9,padding:"1px 5px"}}>{DSHORT[i]}</span>:null)}
          </div>
        </div>);
      })}
    </div>}
    {oneoff.length>0&&<div style={S.card}>
      <div style={S.h2}>My Tasks</div>
      <div style={{fontSize:12,color:S.T.sub,marginBottom:6}}>Mom or Dad checks these off.</div>
      {oneoff.map(c=><div key={c.id} style={{display:"flex",gap:8,padding:"6px 0",borderBottom:`1px solid ${S.T.border}`,alignItems:"center"}}>
        <div style={{color:S.T.sub,flexShrink:0}}>•</div>
        <div style={{flex:1}}><div style={{fontSize:13,color:S.T.text}}>{c.task}</div>{c.due&&<div style={{fontSize:11,color:S.T.sub}}>Due: {c.due}</div>}</div>
        {appSettings.showPoints&&<span style={{fontSize:10,color:userColor}}>{c.points||0} pts</span>}
      </div>)}
    </div>}
    {myChores.length===0&&<div style={{...S.card,textAlign:"center",padding:32,color:S.T.sub}}>No tasks assigned yet!</div>}
  </div>);
}
// ── MESSAGE BOARD ─────────────────────────────────────────────────────────────
function MessageBoard({messages,setMessages,currentUser,S}){
  const isParent=currentUser==="brad"||currentUser==="maryBeth";
  const [text,setText]=useState("");
  const save=u=>{setMessages(u);store.save("fp2:messages",u);};
  const post=()=>{
    if(!text.trim())return;
    const u=USERS.find(x=>x.key===currentUser);
    const msg={id:Date.now(),author:currentUser,authorLabel:u.label,authorEmoji:u.emoji,text:text.trim(),date:new Date().toLocaleDateString(),time:new Date().toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"}),approved:isParent,pinned:false};
    save([msg,...messages]);setText("");
  };
  const approve=id=>save(messages.map(m=>m.id===id?{...m,approved:true}:m));
  const pin=id=>save(messages.map(m=>m.id===id?{...m,pinned:!m.pinned}:m));
  const del=id=>save(messages.filter(m=>m.id!==id));
  const pending=messages.filter(m=>!m.approved);
  const approved=messages.filter(m=>m.approved);
  const pinned=approved.filter(m=>m.pinned);
  const rest=approved.filter(m=>!m.pinned);
  return(<div>
    {isParent&&pending.length>0&&<div style={{...S.alert(S.T.accent),marginBottom:14}}>
      <div style={{color:S.T.accent,fontWeight:"bold",marginBottom:8}}>Pending Approval ({pending.length})</div>
      {pending.map(m=><ApprovalRow key={m.id} S={S} title={<><span style={{fontSize:13,color:S.T.text}}>{m.authorEmoji} {m.authorLabel}: </span><span style={{fontSize:13,color:S.T.sub}}>{m.text}</span></>} approveLabel="✓ Approve" onApprove={()=>approve(m.id)} onReject={()=>del(m.id)}/>)}
    </div>}
    <div style={S.card}>
      <div style={S.h2}>Family Board</div>
      <div style={{display:"flex",gap:8,marginBottom:14}}>
        <input style={{...S.input,flex:1}} placeholder={isParent?"Post an announcement...":"Suggest something (needs parent approval)..."} value={text} onChange={e=>setText(e.target.value)} onKeyDown={e=>e.key==="Enter"&&post()}/>
        <button style={S.btn()} onClick={post}>Post</button>
      </div>
      {!isParent&&<div style={{fontSize:11,color:S.T.sub,marginBottom:12}}>Your posts need a parent to approve before everyone can see them.</div>}
      {pinned.length>0&&<div style={{marginBottom:12}}>{pinned.map(m=><div key={m.id} style={{...S.cardSm,borderLeft:`3px solid ${S.T.accent}`,marginBottom:8}}>
        <div style={{...S.row,marginBottom:4,flexWrap:"wrap",gap:4}}>
          <span style={{fontSize:12,color:S.T.accent}}>📌 {m.authorEmoji} {m.authorLabel}</span>
          <div style={{display:"flex",gap:6,alignItems:"center"}}><span style={{fontSize:10,color:S.T.sub}}>{m.date}</span>{isParent&&<><button style={{...S.btnGhost,padding:"2px 8px",fontSize:11}} onClick={()=>pin(m.id)}>Unpin</button><button style={S.btnDanger} onClick={()=>del(m.id)}>✕</button></>}</div>
        </div>
        <div style={{fontSize:14,color:S.T.text}}>{m.text}</div>
      </div>)}</div>}
      {rest.length===0&&pinned.length===0&&<div style={{textAlign:"center",padding:"24px 0",color:S.T.sub,fontSize:13}}>No announcements yet. Post something!</div>}
      {rest.map(m=><div key={m.id} style={{display:"flex",gap:10,padding:"10px 0",borderBottom:`1px solid ${S.T.border}`,alignItems:"flex-start"}}>
        <div style={{fontSize:22,flexShrink:0}}>{m.authorEmoji}</div>
        <div style={{flex:1}}>
          <div style={{...S.row,marginBottom:2,flexWrap:"wrap",gap:4}}>
            <span style={{fontSize:12,color:S.T.accent,fontWeight:"bold"}}>{m.authorLabel}</span>
            <span style={{fontSize:10,color:S.T.sub}}>{m.date} {m.time}</span>
          </div>
          <div style={{fontSize:13,color:S.T.text}}>{m.text}</div>
        </div>
        {isParent&&<div style={{display:"flex",gap:4,flexShrink:0}}><button style={{...S.btnGhost,padding:"2px 8px",fontSize:11}} onClick={()=>pin(m.id)}>📌</button><button style={S.btnDanger} onClick={()=>del(m.id)}>✕</button></div>}
      </div>)}
    </div>
  </div>);
}

// ── TO-DO TAB (personal, per-user list — separate from the shared Tasks/chores board) ─
function DueFields({f,setF,S}){
  return(<>
    <div style={{display:"flex",gap:6,flex:"1 1 200px",minWidth:0}}>
      <div style={{flex:1,minWidth:0}}><DateField S={S} compact value={f.due} onChange={due=>setF({...f,due})} placeholder="Due date (optional)"/></div>
      {f.due&&<button type="button" style={S.btnGhost} onClick={()=>setF({...f,due:""})}>Clear</button>}
    </div>
    {f.due&&<select style={{...S.select,flex:"1 1 200px",width:"auto",minWidth:0}} value={f.remind} onChange={e=>setF({...f,remind:e.target.value})}>
      <option value="">Day before + day of</option>
      <option value="week">Also a week ahead</option>
    </select>}
  </>);
}

function TodoTab({items,onSave,S,user,setTodos,setSharedTodos,sharedOn}){
  const blank={text:"",due:"",remind:""};
  const [f,setF]=useState(blank);
  const [editId,setEditId]=useState(null);
  const list=items||[];
  const reset=()=>{setF(blank);setEditId(null);};
  const submit=()=>{
    if(!f.text.trim())return;
    const clean={text:f.text.trim(),due:f.due,remind:f.due?f.remind:""};
    if(editId){const it=list.find(i=>i.id===editId);onSave(list.map(i=>i.id===editId?{...i,...clean}:i));if(it&&it.sharedId)syncLinkedShared(it.sharedId,clean,setSharedTodos);}
    else onSave([...list,{id:Date.now(),...clean,done:false}]);
    reset();
  };
  const startEdit=i=>{setF({text:i.text,due:i.due||"",remind:i.remind||""});setEditId(i.id);};
  const toggle=id=>{const it=list.find(i=>i.id===id);if(it&&!it.done&&it.sharedId)return completeLinkedTodo(user,id,it.sharedId,setTodos,setSharedTodos);onSave(list.map(i=>i.id===id?{...i,done:!i.done}:i));};
  const del=id=>{const it=list.find(i=>i.id===id);if(it&&it.sharedId)return completeLinkedTodo(user,id,it.sharedId,setTodos,setSharedTodos);onSave(list.filter(i=>i.id!==id));};
  const clearDone=()=>onSave(list.filter(i=>!i.done));
  const pending=sortOpenTodos(list),done=list.filter(i=>i.done);
  return(<div style={S.card}>
    <div style={S.h2}>✅ My To-Do List</div>
    <div style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:14}}>
      <input style={{...S.input,flex:"2 1 180px",minWidth:0}} placeholder="Add a task..." value={f.text} onChange={e=>setF({...f,text:e.target.value})} onKeyDown={e=>e.key==="Enter"&&submit()}/>
      <DueFields f={f} setF={setF} S={S}/>
      <button style={S.btn()} onClick={submit}>{editId?"Save":"+ Add"}</button>
      {editId&&<button style={S.btnGhost} onClick={reset}>Cancel</button>}
    </div>
    {pending.length===0&&done.length===0&&<div style={{fontSize:13,color:S.T.sub,textAlign:"center",padding:"12px 0"}}>Nothing on your list yet.</div>}
    {pending.map(i=><div key={i.id} style={{display:"flex",flexWrap:"wrap",gap:10,padding:"8px 0",borderBottom:`1px solid ${S.T.border}`,alignItems:"center"}}>
      <input type="checkbox" checked={false} onChange={()=>toggle(i.id)} style={{width:22,height:22,cursor:"pointer",flexShrink:0}}/>
      <div style={{flex:"1 1 160px",minWidth:0}}><div style={{fontSize:14,color:S.T.text}}>{i.text}</div>{i.due&&<div style={{marginTop:3}}><DueTag due={i.due} S={S}/></div>}</div>
      <div style={{display:"flex",gap:8,alignItems:"center",marginLeft:"auto"}}>
        <button onClick={()=>startEdit(i)} style={S.btnGhost}>Edit</button>
        {sharedOn&&(i.sharedId?<span style={{fontSize:11,color:S.T.sub}}>🤝 Shared</span>:<button onClick={()=>shareTodo(user,i,setTodos,setSharedTodos)} style={S.btnGhost}>🤝 Share</button>)}
        <button onClick={()=>del(i.id)} style={S.btnDanger}>X</button>
      </div>
    </div>)}
    {done.length>0&&<>
      <div style={{...S.label,marginTop:16}}>Done ({done.length})</div>
      {done.map(i=><div key={i.id} style={{display:"flex",gap:10,padding:"6px 0",alignItems:"center",opacity:0.55}}>
        <input type="checkbox" checked={true} onChange={()=>toggle(i.id)} style={{width:22,height:22,cursor:"pointer",flexShrink:0}}/>
        <div style={{flex:1,fontSize:13,color:S.T.text,textDecoration:"line-through"}}>{i.text}</div>
        <button onClick={()=>del(i.id)} style={S.btnDanger}>X</button>
      </div>)}
      <button style={{...S.btnGhost,marginTop:10,fontSize:12}} onClick={clearDone}>Clear completed</button>
    </>}
  </div>);
}

// ── SHARED TO-DO (Brad + Mary Beth) — one list both parents edit ─────────────
// Every change re-reads the stored list first and applies to that, so two
// people editing at once (or a stale tab) don't overwrite each other's items.
function SharedTodoTab({items,setItems,setTodos,currentUser,S}){
  const blank={text:"",notes:"",due:"",remind:""};
  const [f,setF]=useState(blank);
  const [editId,setEditId]=useState(null);
  const [showDone,setShowDone]=useState(false);
  const list=items||[];
  const mutate=async fn=>{try{const fresh=await store.load("fp2:sharedTodos",[]);const next=fn(fresh||[]);setItems(next);store.save("fp2:sharedTodos",next);return true;}catch(e){console.error("Shared list not saved:",e);return false;}};
  useEffect(()=>{store.load("fp2:sharedTodos",[]).then(l=>setItems(l||[])).catch(()=>{});},[]);
  const submit=()=>{
    if(!f.text.trim())return;
    const clean={text:f.text.trim(),notes:f.notes.trim(),due:f.due,remind:f.due?f.remind:""};
    if(editId){const it=list.find(i=>i.id===editId);mutate(l=>l.map(i=>i.id===editId?{...i,...clean}:i));if(it&&it.linkedUser)syncLinkedPersonal(it.linkedUser,it.linkedId,{text:clean.text,due:clean.due,remind:clean.remind},setTodos);}
    else mutate(l=>[...l,{id:Date.now(),...clean,done:false,addedBy:currentUser}]).then(ok=>{if(!ok)setF(f);});
    setF(blank);setEditId(null);
  };
  const startEdit=i=>{setF({text:i.text,notes:i.notes||"",due:i.due||"",remind:i.remind||""});setEditId(i.id);};
  const toggle=id=>{const it=list.find(i=>i.id===id);if(it&&!it.done&&it.linkedUser)return completeLinkedTodo(it.linkedUser,it.linkedId,id,setTodos,setItems);mutate(l=>l.map(i=>i.id===id?{...i,done:!i.done}:i));};
  const del=id=>{const it=list.find(i=>i.id===id);if(it&&it.linkedUser)return completeLinkedTodo(it.linkedUser,it.linkedId,id,setTodos,setItems);mutate(l=>l.filter(i=>i.id!==id));};
  const clearDone=()=>mutate(l=>l.filter(i=>!i.done));
  const pending=sortOpenTodos(list),done=list.filter(i=>i.done);
  const row=(i,isDone)=>(<div key={i.id} style={{display:"flex",gap:10,padding:"9px 0",borderBottom:`1px solid ${S.T.border}`,alignItems:"flex-start",opacity:isDone?0.55:1}}>
    <input type="checkbox" checked={isDone} onChange={()=>toggle(i.id)} style={{width:22,height:22,cursor:"pointer",flexShrink:0}}/>
    <div style={{flex:1,minWidth:0}}>
      <div style={{fontSize:14,color:S.T.text,textDecoration:isDone?"line-through":"none"}}>{i.text}</div>
      {i.notes&&<div style={{fontSize:12,color:S.T.sub,marginTop:3,whiteSpace:"pre-wrap"}}>{i.notes}</div>}
      {i.due&&!isDone&&<div style={{marginTop:3}}><DueTag due={i.due} S={S}/></div>}
    </div>
    {!isDone&&<button onClick={()=>startEdit(i)} style={S.btnGhost}>Edit</button>}
    <button onClick={()=>del(i.id)} style={S.btnDanger}>X</button>
  </div>);
  return(<div style={S.card}>
    <div style={S.h2}>🤝 Shared To-Do</div>
    <div style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:14}}>
      <input style={{...S.input,flex:"1 1 140px",minWidth:0}} placeholder="Task name" value={f.text} onChange={e=>setF({...f,text:e.target.value})} onKeyDown={e=>e.key==="Enter"&&submit()}/>
      <input style={{...S.input,flex:"2 1 180px",minWidth:0}} placeholder="Notes (optional)" value={f.notes} onChange={e=>setF({...f,notes:e.target.value})} onKeyDown={e=>e.key==="Enter"&&submit()}/>
      <DueFields f={f} setF={setF} S={S}/>
      <button style={S.btn()} onClick={submit}>{editId?"Save":"+ Add"}</button>
      {editId&&<button style={S.btnGhost} onClick={()=>{setF(blank);setEditId(null);}}>Cancel</button>}
    </div>
    {pending.length===0&&<div style={{fontSize:13,color:S.T.sub,textAlign:"center",padding:"12px 0"}}>{done.length>0?"All caught up!":"Nothing on the shared list yet."}</div>}
    {pending.map(i=>row(i,false))}
    {done.length>0&&<>
      <div onClick={()=>setShowDone(!showDone)} style={{...S.label,marginTop:16,cursor:"pointer"}}>{showDone?"▾":"▸"} Done ({done.length})</div>
      {showDone&&<>{done.map(i=>row(i,true))}<button style={{...S.btnGhost,marginTop:10,fontSize:12}} onClick={clearDone}>Clear completed</button></>}
    </>}
  </div>);
}

// ── RECIPE LIBRARY — browse the 100 curated weeknight recipes, pick which to import ─
function RecipeLibraryPanel({mealFavs,setMealFavs,S,onClose}){
  const [search,setSearch]=useState("");
  const [cat,setCat]=useState("All");
  const [selected,setSelected]=useState(new Set());
  const [expanded,setExpanded]=useState(null);
  const [addedCount,setAddedCount]=useState(null);
  const cats=["All",...new Set(RECIPE_LIBRARY.map(r=>r.cat))];
  const favNames=new Set((mealFavs||[]).map(f=>f.name.toLowerCase()));
  const filtered=RECIPE_LIBRARY.filter(r=>(cat==="All"||r.cat===cat)&&r.name.toLowerCase().includes(search.toLowerCase()));
  const toggle=name=>{
    if(favNames.has(name.toLowerCase()))return;
    setSelected(s=>{const n=new Set(s);n.has(name)?n.delete(name):n.add(name);return n;});
  };
  const selectAllFiltered=()=>{
    setSelected(s=>{
      const n=new Set(s);
      filtered.forEach(r=>{if(!favNames.has(r.name.toLowerCase()))n.add(r.name);});
      return n;
    });
  };
  const clearSelected=()=>setSelected(new Set());
  const addSelected=()=>{
    const toAdd=RECIPE_LIBRARY.filter(r=>selected.has(r.name)&&!favNames.has(r.name.toLowerCase()));
    if(toAdd.length===0)return;
    const newFavs=toAdd.map((r,i)=>({id:Date.now()+i,name:r.name,ingredients:r.ingredients.map((ing,ii)=>({id:Date.now()+i*100+ii,name:ing.name,qty:ing.qty})),recipe:r.recipe}));
    const merged=[...(mealFavs||[]),...newFavs];
    setMealFavs(merged);
    store.save("fp2:mealFavs",merged);
    setAddedCount(toAdd.length);
    setSelected(new Set());
  };
  return(<ModalOverlay onClose={onClose} maxWidth={720} maxHeight="88vh" innerStyle={{background:S.T.card,border:`1px solid ${S.T.border}`,borderRadius:14,padding:24,display:"flex",flexDirection:"column"}}>
      <div style={{...S.row,marginBottom:14,flexWrap:"wrap",gap:8}}>
        <div>
          <div style={{fontSize:18,color:S.T.text,fontWeight:"bold"}}>📖 Recipe Library</div>
          <div style={{fontSize:12,color:S.T.sub}}>100 easy weeknight recipes — pick the ones you want and add them to Favorites</div>
        </div>
        <button style={S.btnGhost} onClick={onClose}>Close</button>
      </div>
      {addedCount!=null&&<div style={{...S.alert("#4CAF50"),marginBottom:12}}><span style={{color:"#4CAF50",fontWeight:"bold"}}>✓ Added {addedCount} recipe{addedCount!==1?"s":""} to Favorites.</span></div>}
      <div style={{display:"flex",gap:8,marginBottom:10,flexWrap:"wrap"}}>
        <input style={{...S.input,flex:1,minWidth:160}} placeholder="Search recipes..." value={search} onChange={e=>setSearch(e.target.value)}/>
        <button style={S.btnGhost} onClick={selectAllFiltered}>Select All Shown</button>
        {selected.size>0&&<button style={S.btnGhost} onClick={clearSelected}>Clear ({selected.size})</button>}
      </div>
      <div style={{display:"flex",gap:5,flexWrap:"wrap",marginBottom:12}}>
        {cats.map(c=><button key={c} onClick={()=>setCat(c)} style={{padding:"3px 10px",borderRadius:8,fontSize:11,cursor:"pointer",fontFamily:"Georgia,serif",background:cat===c?GOLD+"33":"transparent",border:`1px solid ${cat===c?GOLD:S.T.border}`,color:cat===c?GOLD:S.T.sub}}>{c}</button>)}
      </div>
      <div style={{overflowY:"auto",flex:1,marginBottom:14}}>
        {filtered.length===0&&<div style={{fontSize:13,color:S.T.sub,textAlign:"center",padding:20}}>No recipes match.</div>}
        {filtered.map(r=>{
          const already=favNames.has(r.name.toLowerCase());
          const isSel=selected.has(r.name);
          const isExp=expanded===r.name;
          return(<div key={r.name} style={{borderBottom:`1px solid ${S.T.border}`,padding:"8px 0"}}>
            <div style={{display:"flex",gap:10,alignItems:"center"}}>
              <div onClick={()=>toggle(r.name)} style={{width:26,height:26,borderRadius:5,border:`2px solid ${already?"#4CAF50":S.T.border}`,background:isSel?S.T.accent:already?"#4CAF5022":"transparent",cursor:already?"default":"pointer",flexShrink:0,display:"flex",alignItems:"center",justifyContent:"center",fontSize:14,color:"#0d0d08"}}>{isSel?"✓":already?"✓":""}</div>
              <div style={{flex:1,cursor:"pointer",padding:"4px 0"}} onClick={()=>setExpanded(isExp?null:r.name)}>
                <div style={{fontSize:13,color:S.T.text}}>{r.name}</div>
                <div style={{fontSize:10,color:S.T.sub}}>{r.cat} · {r.ingredients.length} ingredients{already?" · Already in Favorites":""}</div>
              </div>
              <span style={{fontSize:14,color:S.T.sub,cursor:"pointer",padding:"6px 10px",lineHeight:1}} onClick={()=>setExpanded(isExp?null:r.name)}>{isExp?"▲":"▼"}</span>
            </div>
            {isExp&&<div style={{marginTop:8,marginLeft:28,fontSize:12,color:S.T.sub}}>
              <div style={{marginBottom:6}}><strong style={{color:S.T.text}}>Ingredients: </strong>{r.ingredients.map(ing=>`${ing.qty} ${ing.name}`).join(", ")}</div>
              <div style={{whiteSpace:"pre-line",lineHeight:1.5}}><strong style={{color:S.T.text}}>Instructions:</strong>{"\n"}{r.recipe}</div>
            </div>}
          </div>);
        })}
      </div>
      <div style={{display:"flex",gap:8,justifyContent:"flex-end",paddingTop:12,borderTop:`1px solid ${S.T.border}`}}>
        <button style={S.btnGhost} onClick={onClose}>Done</button>
        <button style={{...S.btn("#4CAF50"),padding:"9px 20px"}} onClick={addSelected} disabled={selected.size===0}>Add {selected.size>0?selected.size+" ":""}Selected to Favorites</button>
      </div>
  </ModalOverlay>);
}

// ── SETTINGS TAB ─────────────────────────────────────────────────────────────
function SettingsTab({profile,setProfile,appSettings,setAppSettings,shopSettings,setShopSettings,payAccounts,setPayAccounts,auth,setAuth,S,currentUser}){
  const [showAdmin,setShowAdmin]=useState(false);
  const [local,setLocal]=useState({...profile});
  const [opened,setOpened]=useState({...profile});
  const [saved,setSaved]=useState(false);
  const payKey=currentUser==="maryBeth"?"fTakeHome":"myTakeHome";
  const myFinanceOn=currentUser==="maryBeth"?appSettings.financeForMaryBeth===true:appSettings.financeEnabled!==false;
  // Only fields edited here: another device may have changed the rest since this form opened.
  const saveProfile=()=>{const u={...profile};["myName","fianceName",payKey].forEach(k=>{if(local[k]!==opened[k])u[k]=k===payKey?local[k]||0:local[k];});setOpened(local);setProfile(u);store.save("fp2:profile",u);setSaved(true);setTimeout(()=>setSaved(false),2000);};
  const saveSettings=u=>{setAppSettings(u);store.save("fp2:appSettings",u);};
  const toggleAdultChore=key=>{const u={...appSettings,showAdultChores:{...appSettings.showAdultChores,[key]:!appSettings.showAdultChores?.[key]}};saveSettings(u);};
  const saveShopSettings=u=>{setShopSettings(u);store.save("fp2:shopSettings",u);};
  const savePayAccounts=u=>{setPayAccounts(u);store.save("fp2:payAccounts",u);};
  const [newCat,setNewCat]=useState("");
  const [newStore,setNewStore]=useState("");
  const [newBradAcct,setNewBradAcct]=useState("");
  const [newMBAcct,setNewMBAcct]=useState("");
  const isParent=currentUser==="brad"||currentUser==="maryBeth";
  const [backupBusy,setBackupBusy]=useState(false);
  const downloadBackup=async()=>{
    setBackupBusy(true);
    try{
      const data=await store.dump();
      delete data["fp2:auth"];
      const blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"});
      const a=document.createElement("a");
      a.href=URL.createObjectURL(blob);
      a.download=`family-hub-backup-${new Date().toISOString().slice(0,10)}.json`;
      a.click();
      URL.revokeObjectURL(a.href);
    }catch(e){console.error("Backup failed:",e);}
    setBackupBusy(false);
  };
  const restoreInputRef=useRef(null);
  const [restoreBusy,setRestoreBusy]=useState(false);
  const [restorePreview,setRestorePreview]=useState(null);
  const [restoreConfirm,setRestoreConfirm]=useState(false);
  const [restoreDone,setRestoreDone]=useState(false);
  const [restoreError,setRestoreError]=useState("");
  const pickRestoreFile=()=>{setRestoreError("");setRestoreDone(false);restoreInputRef.current?.click();};
  const onRestoreFileChosen=e=>{
    const file=e.target.files?.[0];
    e.target.value="";
    if(!file)return;
    const reader=new FileReader();
    reader.onload=()=>{
      try{
        const parsed=JSON.parse(reader.result);
        const keys=Object.keys(parsed).filter(k=>k.startsWith("fp2:"));
        if(keys.length===0){setRestoreError("That file doesn't look like a Family Hub backup.");return;}
        setRestorePreview({fileName:file.name,keys,data:parsed});
        setRestoreConfirm(false);
      }catch(err){setRestoreError("Couldn't read that file — make sure it's a Family Hub backup JSON.");}
    };
    reader.readAsText(file);
  };
  const runRestore=async()=>{
    if(!restorePreview)return;
    setRestoreBusy(true);
    try{
      let failed=0;
      for(const k of restorePreview.keys)if(!await store.save(k,restorePreview.data[k]))failed++;
      if(failed)throw new Error(failed+" not saved");
      setRestoreDone(true);
      setRestorePreview(null);
      setRestoreConfirm(false);
    }catch(e){setRestoreError("Restore failed partway through — check your connection and try again.");}
    setRestoreBusy(false);
  };
  return(<div>
    {isParent&&<div style={S.card}>
      <div style={S.h2}>Profile</div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))",gap:12,marginBottom:14}}>
        <div><div style={S.label}>Brad's Display Name</div><input style={S.input} value={local.myName} onChange={e=>setLocal({...local,myName:e.target.value})}/></div>
        <div><div style={S.label}>Mary Beth's Display Name</div><input style={S.input} value={local.fianceName} onChange={e=>setLocal({...local,fianceName:e.target.value})}/></div>
        {myFinanceOn&&<div><div style={S.label}>Your Monthly Take-Home</div><input style={S.input} type="number" placeholder="After taxes and deductions" value={local[payKey]||""} onChange={e=>setLocal({...local,[payKey]:+e.target.value})}/></div>}
      </div>
      <button style={S.btn()} onClick={saveProfile}>{saved?"✓ Saved!":"Save Profile"}</button>
    </div>}
    {isParent&&<div style={S.card}>
      <div style={S.h2}>Shopping — Stores</div>
      <div style={{display:"flex",gap:8,marginBottom:10,flexWrap:"wrap"}}>
        <input style={{...S.input,flex:1}} placeholder="Add store (e.g. Walmart)" value={newStore} onChange={e=>setNewStore(e.target.value)}/>
        <button style={S.btn()} onClick={()=>{if(!newStore.trim())return;saveShopSettings({...shopSettings,stores:[...(shopSettings.stores||[]),newStore.trim()]});setNewStore("");}}>Add</button>
      </div>
      <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
        {(shopSettings.stores||[]).map(s=><div key={s} style={{display:"flex",gap:4,alignItems:"center",...S.tag(S.T.accent)}}><span>{s}</span><button onClick={()=>saveShopSettings({...shopSettings,stores:(shopSettings.stores||[]).filter(x=>x!==s)})} style={{background:"none",border:"none",color:"#f44336",cursor:"pointer",fontSize:14,padding:"4px 7px"}}>×</button></div>)}
      </div>
    </div>}
    {isParent&&<div style={S.card}>
      <div style={S.h2}>Shopping — Categories</div>
      <div style={{display:"flex",gap:8,marginBottom:10,flexWrap:"wrap"}}>
        <input style={{...S.input,flex:1}} placeholder="Add category (e.g. Frozen Foods)" value={newCat} onChange={e=>setNewCat(e.target.value)}/>
        <button style={S.btn()} onClick={()=>{if(!newCat.trim())return;saveShopSettings({...shopSettings,categories:[...(shopSettings.categories||[]),newCat.trim()]});setNewCat("");}}>Add</button>
      </div>
      <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
        {(shopSettings.categories||[]).map(c=><div key={c} style={{display:"flex",gap:4,alignItems:"center",...S.tag(S.T.accent)}}><span>{c}</span><button onClick={()=>saveShopSettings({...shopSettings,categories:(shopSettings.categories||[]).filter(x=>x!==c)})} style={{background:"none",border:"none",color:"#f44336",cursor:"pointer",fontSize:14,padding:"4px 7px"}}>×</button></div>)}
      </div>
    </div>}
    <div style={S.card}>
      <div style={S.h2}>{currentUser==="brad"?profile.myName:profile.fianceName} — Payment Accounts</div>
      <div style={{fontSize:12,color:S.T.sub,marginBottom:10}}>These are the accounts you pay expenses from.</div>
      <div style={{display:"flex",gap:8,marginBottom:10,flexWrap:"wrap"}}>
        <input style={{...S.input,flex:1}} placeholder="e.g. Chase Checking, Ally HYSA" value={currentUser==="brad"?newBradAcct:newMBAcct} onChange={e=>currentUser==="brad"?setNewBradAcct(e.target.value):setNewMBAcct(e.target.value)}/>
        <button style={S.btn()} onClick={()=>{
          const val=currentUser==="brad"?newBradAcct.trim():newMBAcct.trim();
          if(!val)return;
          const key=currentUser==="brad"?"brad":"maryBeth";
          savePayAccounts({...payAccounts,[key]:[...(payAccounts[key]||[]),val]});
          currentUser==="brad"?setNewBradAcct(""):setNewMBAcct("");
        }}>Add</button>
      </div>
      <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
        {(payAccounts[currentUser==="brad"?"brad":"maryBeth"]||[]).map(a=><div key={a} style={{display:"flex",gap:4,alignItems:"center",...S.tag("#2196F3")}}><span>{a}</span><button onClick={()=>{const key=currentUser==="brad"?"brad":"maryBeth";savePayAccounts({...payAccounts,[key]:(payAccounts[key]||[]).filter(x=>x!==a)});}} style={{background:"none",border:"none",color:"#f44336",cursor:"pointer",fontSize:14,padding:"4px 7px"}}>×</button></div>)}
      </div>
      {currentUser==="brad"&&payAccounts.maryBeth?.length>0&&<div style={{marginTop:14,paddingTop:14,borderTop:`1px solid ${S.T.border}`}}>
        <div style={{fontSize:11,color:S.T.sub,marginBottom:6}}>{profile.fianceName} accounts (view only)</div>
        <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>{(payAccounts.maryBeth||[]).map(a=><span key={a} style={{...S.tag("#E91E63"),opacity:0.7}}>{a}</span>)}</div>
      </div>}
      {currentUser==="maryBeth"&&payAccounts.brad?.length>0&&<div style={{marginTop:14,paddingTop:14,borderTop:`1px solid ${S.T.border}`}}>
        <div style={{fontSize:11,color:S.T.sub,marginBottom:6}}>{profile.myName} accounts (view only)</div>
        <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>{(payAccounts.brad||[]).map(a=><span key={a} style={{...S.tag("#2196F3"),opacity:0.7}}>{a}</span>)}</div>
      </div>}
    </div>
    {isParent&&<div style={S.card}>
      <div style={S.h2}>💾 Backup & Export</div>
      <div style={{fontSize:12,color:S.T.sub,marginBottom:12}}>Downloads everything — bills, meals, calendar, chores, messages, settings — as one JSON file. Keep one before big changes.</div>
      <button style={S.btn()} onClick={downloadBackup} disabled={backupBusy}>{backupBusy?"Preparing...":"⬇ Download Backup"}</button>
      <div style={{marginTop:18,paddingTop:16,borderTop:`1px solid ${S.T.border}`}}>
        <div style={{fontSize:13,color:S.T.text,marginBottom:6,fontWeight:"bold"}}>Restore from Backup</div>
        <div style={{fontSize:12,color:S.T.sub,marginBottom:10}}>Upload a backup JSON — from Download Backup above, or a pre-deploy snapshot — to overwrite the live data with it. Use this if something got lost or wiped by mistake.</div>
        <input ref={restoreInputRef} type="file" accept=".json,application/json" onChange={onRestoreFileChosen} style={{display:"none"}}/>
        <button style={S.btnGhost} onClick={pickRestoreFile}>Choose Backup File...</button>
        {restoreError&&<div style={{color:"#f44336",fontSize:12,marginTop:8}}>{restoreError}</div>}
        {restoreDone&&<div style={{color:"#4CAF50",fontSize:12,marginTop:8}}>✓ Restore complete. Reload the app to see the restored data everywhere.</div>}
        {restorePreview&&<div style={{marginTop:12,padding:12,background:S.T.bg,borderRadius:8}}>
          <div style={{fontSize:13,color:S.T.text,marginBottom:6}}>{restorePreview.fileName}</div>
          <div style={{fontSize:11,color:S.T.sub,marginBottom:10}}>Will overwrite {restorePreview.keys.length} field{restorePreview.keys.length!==1?"s":""}: {restorePreview.keys.map(k=>k.replace("fp2:","")).join(", ")}</div>
          {!restoreConfirm
            ?<button style={S.btn("#FF9800")} onClick={()=>setRestoreConfirm(true)}>Restore This File</button>
            :<div>
              <div style={{fontSize:12,color:"#f44336",marginBottom:8}}>This overwrites the current live data for these fields and can't be undone from here. Are you sure?</div>
              <div style={{display:"flex",gap:8}}>
                <button style={S.btn("#f44336")} onClick={runRestore} disabled={restoreBusy}>{restoreBusy?"Restoring...":"Yes, Overwrite"}</button>
                <button style={S.btnGhost} onClick={()=>{setRestoreConfirm(false);setRestorePreview(null);}}>Cancel</button>
              </div>
            </div>}
        </div>}
      </div>
    </div>}
    {isParent&&<div style={S.card}>
      <div style={S.h2}>Feature Toggles</div>
      <div style={{display:"flex",flexDirection:"column",gap:12}}>
        <div style={{...S.row,padding:"10px 0",borderBottom:`1px solid ${S.T.border}`}}>
          <div><div style={{fontSize:14,color:S.T.text}}>Points System for Chores</div><div style={{fontSize:12,color:S.T.sub}}>Show chore points on everyone's view</div></div>
          <button onClick={()=>saveSettings({...appSettings,showPoints:!appSettings.showPoints})} style={{...S.btn(appSettings.showPoints?"#4CAF50":S.T.border),padding:"7px 16px",fontSize:12}}>{appSettings.showPoints?"ON":"OFF"}</button>
        </div>
        {[{key:"brad",label:"Brad's Task List"},{key:"maryBeth",label:"Mary Beth's Task List"},{key:"bradyn",label:"Bradyn's Task List"}].map(({key,label})=><div key={key} style={{...S.row,padding:"10px 0",borderBottom:`1px solid ${S.T.border}`}}>
          <div><div style={{fontSize:14,color:S.T.text}}>{label}</div><div style={{fontSize:12,color:S.T.sub}}>Show task list for {label.split("'")[0]}</div></div>
          <button onClick={()=>toggleAdultChore(key)} style={{...S.btn(appSettings.showAdultChores?.[key]?"#4CAF50":S.T.border),padding:"7px 16px",fontSize:12}}>{appSettings.showAdultChores?.[key]?"ON":"OFF"}</button>
        </div>)}
        {currentUser==="brad"&&<div style={{...S.row,padding:"10px 0",borderBottom:`1px solid ${S.T.border}`}}>
          <div><div style={{fontSize:14,color:S.T.text}}>Shared To-Do List</div><div style={{fontSize:12,color:S.T.sub}}>One to-do list for Brad & Mary Beth — a tab, a home-screen card, and a TV panel. Turns on or off for both of you</div></div>
          <button onClick={()=>saveSettings({...appSettings,sharedTodoEnabled:!appSettings.sharedTodoEnabled})} style={{...S.btn(appSettings.sharedTodoEnabled?"#4CAF50":S.T.border),padding:"7px 16px",fontSize:12}}>{appSettings.sharedTodoEnabled?"ON":"OFF"}</button>
        </div>}
        {(currentUser==="brad"||currentUser==="maryBeth")&&<div style={{...S.row,padding:"10px 0",borderBottom:`1px solid ${S.T.border}`}}>
          <div><div style={{fontSize:14,color:S.T.text}}>My To-Do List</div><div style={{fontSize:12,color:S.T.sub}}>Show a personal to-do list tab on your own dashboard</div></div>
          <button onClick={()=>saveSettings({...appSettings,todoEnabled:{...appSettings.todoEnabled,[currentUser]:!(appSettings.todoEnabled?.[currentUser]!==false)}})} style={{...S.btn(appSettings.todoEnabled?.[currentUser]!==false?"#4CAF50":S.T.border),padding:"7px 16px",fontSize:12}}>{appSettings.todoEnabled?.[currentUser]!==false?"ON":"OFF"}</button>
        </div>}
        <div style={{padding:"10px 0"}}>
          <div style={{...S.row,marginBottom:appSettings.goodnightMode?.enabled?10:0}}>
            <div><div style={{fontSize:14,color:S.T.text}}>TV Goodnight Mode</div><div style={{fontSize:12,color:S.T.sub}}>Screen goes fully black overnight — tap to wake for 30 seconds</div></div>
            <button onClick={()=>saveSettings({...appSettings,goodnightMode:{...appSettings.goodnightMode,enabled:!appSettings.goodnightMode?.enabled}})} style={{...S.btn(appSettings.goodnightMode?.enabled?"#4CAF50":S.T.border),padding:"7px 16px",fontSize:12}}>{appSettings.goodnightMode?.enabled?"ON":"OFF"}</button>
          </div>
          {appSettings.goodnightMode?.enabled&&<div style={{display:"flex",gap:10,alignItems:"center",flexWrap:"wrap"}}>
            <div style={{fontSize:12,color:S.T.sub}}>Dim from</div>
            <select style={{...S.select,width:90}} value={appSettings.goodnightMode?.start??21} onChange={e=>saveSettings({...appSettings,goodnightMode:{...appSettings.goodnightMode,start:+e.target.value}})}>{Array.from({length:24},(_,h)=><option key={h} value={h}>{h===0?"12 AM":h<12?h+" AM":h===12?"12 PM":(h-12)+" PM"}</option>)}</select>
            <div style={{fontSize:12,color:S.T.sub}}>until</div>
            <select style={{...S.select,width:90}} value={appSettings.goodnightMode?.end??7} onChange={e=>saveSettings({...appSettings,goodnightMode:{...appSettings.goodnightMode,end:+e.target.value}})}>{Array.from({length:24},(_,h)=><option key={h} value={h}>{h===0?"12 AM":h<12?h+" AM":h===12?"12 PM":(h-12)+" PM"}</option>)}</select>
          </div>}
        </div>
        {currentUser==="brad"&&<div style={{...S.row,padding:"10px 0"}}>
          <div><div style={{fontSize:14,color:S.T.text}}>Finance Suite</div><div style={{fontSize:12,color:S.T.sub}}>Show your Finance tab (overview, accounts, debts, budget, goals)</div></div>
          <button onClick={()=>saveSettings({...appSettings,financeEnabled:!(appSettings.financeEnabled!==false)})} style={{...S.btn(appSettings.financeEnabled!==false?"#4CAF50":S.T.border),padding:"7px 16px",fontSize:12}}>{appSettings.financeEnabled!==false?"ON":"OFF"}</button>
        </div>}
        {currentUser==="brad"&&<div style={{...S.row,padding:"10px 0",borderTop:`1px solid ${S.T.border}`}}>
          <div><div style={{fontSize:14,color:S.T.text}}>Finance Suite for {profile.fianceName}</div><div style={{fontSize:12,color:S.T.sub}}>Adds the Finance tab and take-home pay to {profile.fianceName}'s sign-in. Everything in Finance is visible there, yours included.</div></div>
          <button onClick={()=>saveSettings({...appSettings,financeForMaryBeth:!appSettings.financeForMaryBeth})} style={{...S.btn(appSettings.financeForMaryBeth?"#4CAF50":S.T.border),padding:"7px 16px",fontSize:12}}>{appSettings.financeForMaryBeth?"ON":"OFF"}</button>
        </div>}
      </div>
    </div>}
    {currentUser==="brad"&&<div style={S.card}>
      <div style={{...S.h2,...S.row}}>
        <span>🔐 Admin</span>
        <button style={{...S.btnGhost,fontSize:12}} onClick={()=>setShowAdmin(!showAdmin)}>{showAdmin?"▲ Hide":"▼ Show"}</button>
      </div>
      {!showAdmin&&<div style={{fontSize:12,color:S.T.sub}}>Kids' PIN codes, password resets, and your own password.</div>}
      {showAdmin&&<AdminPanel auth={auth} setAuth={setAuth} S={S}/>}
    </div>}
  </div>);
}

// ── ADMIN PANEL ───────────────────────────────────────────────────────────────
function AdminPanel({auth,setAuth,S}){
  const [kidPins,setKidPins]=useState({parker:"",ryder:""});
  const [resetConfirm,setResetConfirm]=useState(null);
  const [ownPwd,setOwnPwd]=useState({curr:"",next:"",confirm:""});
  const [ownErr,setOwnErr]=useState(""),[pinOk,setPinOk]=useState({}),[ownOk,setOwnOk]=useState(false);
  const saveAuth=u=>{setAuth(u);store.save("fp2:auth",u);};
  const setPin=kid=>{const pin=kidPins[kid];if(!/^\d{4}$/.test(pin)){alert("PIN must be exactly 4 digits.");return;}saveAuth({...auth,[kid]:pin});setPinOk({...pinOk,[kid]:true});setTimeout(()=>setPinOk(p=>({...p,[kid]:false})),2000);setKidPins({...kidPins,[kid]:""});};
  const resetPwd=user=>{saveAuth({...auth,[user]:null});setResetConfirm(null);};
  const changeOwnPwd=()=>{if(ownPwd.curr!==auth.brad){setOwnErr("Current password is wrong.");return;}if(ownPwd.next.length<4){setOwnErr("New password needs at least 4 characters.");return;}if(ownPwd.next!==ownPwd.confirm){setOwnErr("New passwords don't match.");return;}saveAuth({...auth,brad:ownPwd.next});setOwnPwd({curr:"",next:"",confirm:""});setOwnErr("");setOwnOk(true);setTimeout(()=>setOwnOk(false),2500);};
  return(<>
    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(260px,1fr))",gap:14}}>
      <div style={S.card}><div style={S.h2}>Kids' PIN Codes</div>
        {["parker","ryder"].map(kid=>{const u=USERS.find(x=>x.key===kid);return(<div key={kid} style={{marginBottom:18}}><div style={{...S.row,marginBottom:8}}><div style={{fontSize:14,color:S.T.text}}>{u.emoji} {u.label}</div><span style={{...S.tag(auth[kid]?"#4CAF50":"#FF9800"),fontSize:10}}>{auth[kid]?"PIN SET":"NOT SET"}</span></div><div style={{display:"flex",gap:8}}><input style={{...S.input,flex:1,letterSpacing:"0.2em"}} maxLength={4} placeholder="New 4-digit PIN" value={kidPins[kid]} onChange={e=>setKidPins({...kidPins,[kid]:e.target.value.replace(/\D/g,"").slice(0,4)})}/><button style={{...S.btn(u.color),padding:"8px 16px"}} onClick={()=>setPin(kid)}>{pinOk[kid]?"✓ Saved!":"Set PIN"}</button></div></div>);})}
      </div>
      <div style={S.card}><div style={S.h2}>Reset Passwords</div>
        <div style={{fontSize:12,color:S.T.sub,marginBottom:14}}>Resetting clears their password so they can create a new one on next login.</div>
        {["maryBeth","bradyn"].map(user=>{const u=USERS.find(x=>x.key===user);return(<div key={user} style={{...S.row,padding:"10px 0",borderBottom:`1px solid ${S.T.border}`}}><div><div style={{fontSize:14,color:S.T.text}}>{u.emoji} {u.label}</div><div style={{fontSize:11,color:S.T.sub}}>{auth[user]?"Password set":"No password yet"}</div></div>{resetConfirm===user?<div style={{display:"flex",gap:6}}><button style={{...S.btn("#f44336"),padding:"6px 12px",fontSize:12}} onClick={()=>resetPwd(user)}>Confirm Reset</button><button style={{...S.btnGhost,padding:"6px 10px"}} onClick={()=>setResetConfirm(null)}>Cancel</button></div>:<button style={{...S.btnGhost,fontSize:12}} onClick={()=>setResetConfirm(user)}>Reset</button>}</div>);})}
      </div>
    </div>
    <div style={S.card}><div style={S.h2}>Change Your Password</div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(160px,1fr))",gap:10,alignItems:"flex-end"}}>
        <div><div style={S.label}>Current</div><input style={S.input} type="password" value={ownPwd.curr} onChange={e=>{setOwnPwd({...ownPwd,curr:e.target.value});setOwnErr("");}}/></div>
        <div><div style={S.label}>New Password</div><input style={S.input} type="password" value={ownPwd.next} onChange={e=>{setOwnPwd({...ownPwd,next:e.target.value});setOwnErr("");}}/></div>
        <div><div style={S.label}>Confirm New</div><input style={S.input} type="password" value={ownPwd.confirm} onChange={e=>{setOwnPwd({...ownPwd,confirm:e.target.value});setOwnErr("");}}/></div>
        <button style={S.btn()} onClick={changeOwnPwd}>{ownOk?"✓ Updated!":"Update"}</button>
      </div>
      {ownErr&&<div style={{color:"#f44336",fontSize:12,marginTop:8}}>{ownErr}</div>}
    </div>
  </>);
}

// ── BILLS — month-first view, saved bill list, per-bill year view ────────────
const PCOL={brad:"#2196F3",maryBeth:"#E91E63"};
const isSharedBill=b=>!b.owner||b.owner==="shared";
const billMonth=iso=>(iso||"").slice(0,7);
const monthLabel=(mk,opts={month:"long",year:"numeric"})=>mk?new Date(mk+"-01T12:00:00").toLocaleDateString("en-US",opts):"";
const shiftMonth=(mk,n)=>{const d=new Date(mk+"-01T12:00:00");d.setMonth(d.getMonth()+n);return localISO(d).slice(0,7);};
const monthsBetween=(from,to)=>{const [a,b]=from.split("-").map(Number),[c,d]=to.split("-").map(Number);return(c-a)*12+(d-b);};
// Day `day` of month `mk`, clamped so "the 31st" lands on Feb 28 / Apr 30.
const dateInMonth=(mk,day)=>{const [y,m]=mk.split("-").map(Number);return localISO(new Date(y,m-1,Math.min(day,new Date(y,m,0).getDate())));};
const nextDueFor=day=>{const cur=billMonth(todayISO()),d=dateInMonth(cur,day);return d>=todayISO()?d:dateInMonth(shiftMonth(cur,1),day);};
const ordinal=n=>{const s=["th","st","nd","rd"],v=n%100;return n+(s[(v-20)%10]||s[v]||s[0]);};
const cents=n=>"$"+Math.abs(n).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2});
const byDue=(a,b)=>a.dueDate<b.dueDate?-1:a.dueDate>b.dueDate?1:0;
const sameName=(a,b)=>(a||"").trim().toLowerCase()===(b||"").trim().toLowerCase();
const partOf=(b,p)=>isSharedBill(b)?b.amount/2:b.owner===p?b.amount:0;
const leftFor=(b,p)=>(p==="brad"?b.bradPaid:b.maryBethPaid)?0:partOf(b,p);
// v70 briefly let one person pay a shared bill "in full" (paidBy); keep
// crediting those to the payer so old history totals still read right.
const paidOutBy=(b,p)=>b.paidBy?(b.paidBy===p?b.amount:0):(p==="brad"?b.bradPaid:b.maryBethPaid)?partOf(b,p):0;
const coverOptions=(dueDate,cur)=>{
  const mk=billMonth(dueDate)||billMonth(todayISO());
  const o=[{value:"",label:"—"},...[-2,-1,0,1].map(n=>{const m=shiftMonth(mk,n);return{value:m,label:monthLabel(m)};})];
  return cur&&!o.some(x=>x.value===cur)?[...o,{value:cur,label:monthLabel(cur)}]:o;
};
const COVER_RULES=[{value:"",label:"—"},{value:"-2",label:"2 months before it's due"},{value:"-1",label:"Month before it's due"},{value:"0",label:"Same month it's due"},{value:"1",label:"Month after it's due"}];
const blankTpl={name:"",payee:"",category:"Utilities",owner:"shared",amount:"",dueDay:"",coversOffset:"",recurring:true};
const formFromTemplate=(t,dueDate)=>{
  const due=dueDate||(t.dueDay?nextDueFor(+t.dueDay):"");
  return{name:t.name,payee:t.payee||"",category:t.category||"Utilities",owner:t.owner||"shared",amount:t.amount?String(t.amount):"",dueDate:due,covers:due&&t.coversOffset!==""&&t.coversOffset!=null?shiftMonth(billMonth(due),+t.coversOffset):"",notes:"",recurring:!!t.recurring,paidFromBrad:"",paidFromMB:"",saveToList:false};
};
const templateFrom=v=>({name:v.name.trim(),payee:v.payee||"",category:v.category||"Utilities",owner:v.owner||"shared",amount:+v.amount||0,dueDay:v.dueDay?Math.min(31,Math.max(1,Math.round(+v.dueDay))):"",coversOffset:v.coversOffset??"",recurring:!!v.recurring});
const templateFromBill=b=>({...templateFrom({...b,dueDay:b.dueDate?+b.dueDate.slice(8,10):"",coversOffset:b.covers&&b.dueDate?String(monthsBetween(billMonth(b.dueDate),b.covers)):""}),id:Date.now()+Math.random(),createdOn:todayISO(),skipped:[]});

function BillYearView({name,bills,S,onClose}){
  const cur=billMonth(todayISO());
  const mine=bills.filter(b=>sameName(b.name,name));
  const last=mine.reduce((m,b)=>billMonth(b.dueDate)>m?billMonth(b.dueDate):m,cur);
  const rows=Array.from({length:12},(_,i)=>shiftMonth(last,i-11)).map(mk=>{const bs=mine.filter(b=>billMonth(b.dueDate)===mk);return{mk,amt:bs.reduce((s,b)=>s+b.amount,0),n:bs.length,open:bs.some(b=>!billPaid(b))};});
  const max=Math.max(1,...rows.map(r=>r.amt)),had=rows.filter(r=>r.n>0),total=had.reduce((s,r)=>s+r.amt,0);
  return(<ModalOverlay onClose={onClose} maxWidth={480} innerStyle={{background:S.T.card,border:`1px solid ${S.T.border}`,borderRadius:14,padding:22}}>
    <div style={{...S.row,marginBottom:4,gap:8}}><div style={{fontSize:17,color:S.T.text,fontWeight:"bold"}}>{name}</div><button style={{...S.btnGhost,padding:"4px 10px"}} onClick={onClose}>✕</button></div>
    <div style={{fontSize:12,color:S.T.sub,marginBottom:14}}>Month by month, {monthLabel(rows[0].mk,{month:"short",year:"numeric"})} – {monthLabel(last,{month:"short",year:"numeric"})}</div>
    {rows.map(r=><div key={r.mk} style={{display:"grid",gridTemplateColumns:"64px 1fr 70px",gap:8,alignItems:"center",padding:"4px 0"}}>
      <span style={{fontSize:12,color:r.mk===cur?S.T.accent:S.T.sub,fontWeight:r.mk===cur?"bold":"normal"}}>{monthLabel(r.mk,{month:"short",year:"2-digit"})}</span>
      <div style={{height:10,background:S.T.border,borderRadius:5,overflow:"hidden"}}>{r.n>0&&<div style={{width:`${Math.max(3,r.amt/max*100)}%`,height:"100%",background:r.open?"#FF9800":GOLD,borderRadius:5}}/>}</div>
      <span style={{fontSize:13,fontFamily:"monospace",textAlign:"right",color:r.n?S.T.text:S.T.sub}}>{r.n?fmt(r.amt):"—"}</span>
    </div>)}
    <div style={{...S.row,marginTop:12,paddingTop:10,borderTop:`1px solid ${S.T.border}`,fontSize:13,color:S.T.text,flexWrap:"wrap",gap:6}}>
      <span>12-month total <b style={{fontFamily:"monospace",color:GOLD}}>{fmt(total)}</b></span>
      {had.length>0&&<span style={{color:S.T.sub}}>avg {fmt(total/had.length)}/mo</span>}
    </div>
    <div style={{fontSize:11,color:S.T.sub,marginTop:8}}>Orange = not paid yet. Months removed with "Delete All Paid" don't show here.</div>
  </ModalOverlay>);
}

// Custom category lists can drop a category old bills still use; keep it selectable.
const catOptions=(cats,cur)=>[...cats,...(cur&&!cats.includes(cur)?[cur]:[])].map(c=>({value:c,label:c}));
const escHtml=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));

function BillMonthSummary({bills,nm,S,onClose}){
  const [mk,setMk]=useState(billMonth(todayISO())),[copied,setCopied]=useState(false);
  const list=bills.filter(b=>billMonth(b.dueDate)===mk).sort(byDue);
  const md=b=>new Date(b.dueDate+"T12:00:00").toLocaleDateString("en-US",{month:"short",day:"numeric"});
  const covers=b=>b.covers?` (covers ${monthLabel(b.covers,{month:"short"})})`:"";
  const st=(b,p)=>{const part=partOf(b,p);if(!part)return null;return{part,paid:p==="brad"?b.bradPaid:b.maryBethPaid,date:p==="brad"?b.bradPaidDate:b.maryBethPaidDate};};
  const cell=(b,p)=>{const x=st(b,p);return!x?"—":`${cents(x.part)} ${x.paid?"✓ "+(x.date||""):"not marked yet"}`;};
  const tot=list.reduce((s,b)=>s+b.amount,0),partSum=p=>list.reduce((s,b)=>s+partOf(b,p),0),nPaid=list.filter(billPaid).length;
  const title=`Bills — ${monthLabel(mk)}`;
  const text=[title,...list.map(b=>`${md(b)}  ${b.name}${covers(b)} — ${cents(b.amount)} · ${nm.brad} ${cell(b,"brad")} · ${nm.maryBeth} ${cell(b,"maryBeth")}`),`Total ${cents(tot)} · ${nm.brad} ${cents(partSum("brad"))} · ${nm.maryBeth} ${cents(partSum("maryBeth"))} · ${nPaid} of ${list.length} paid`].join("\n");
  const copy=()=>{navigator.clipboard?.writeText(text).then(()=>{setCopied(true);setTimeout(()=>setCopied(false),2000);}).catch(()=>{});};
  // Prints from a plain black-on-white window: the app's dark themes print badly.
  const print=()=>{const w=window.open("","_blank");if(!w)return;w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${escHtml(title)}</title><style>body{font-family:Georgia,serif;padding:24px;color:#111}table{border-collapse:collapse;width:100%}th,td{text-align:left;padding:6px 8px;border-bottom:1px solid #ccc;font-size:13px}th{font-size:11px;text-transform:uppercase;color:#555}td.n{text-align:right;font-family:monospace}tfoot td{font-weight:bold;border-top:2px solid #111}</style></head><body><h2>${escHtml(title)}</h2><table><thead><tr><th>Due</th><th>Bill</th><th>Amount</th><th>${escHtml(nm.brad)}</th><th>${escHtml(nm.maryBeth)}</th></tr></thead><tbody>${list.map(b=>`<tr><td>${md(b)}</td><td>${escHtml(b.name+covers(b))}</td><td class="n">${cents(b.amount)}</td><td>${escHtml(cell(b,"brad"))}</td><td>${escHtml(cell(b,"maryBeth"))}</td></tr>`).join("")}</tbody><tfoot><tr><td></td><td>${nPaid} of ${list.length} paid</td><td class="n">${cents(tot)}</td><td>${cents(partSum("brad"))}</td><td>${cents(partSum("maryBeth"))}</td></tr></tfoot></table></body></html>`);w.document.close();w.focus();w.print();};
  const nav={...S.btnGhost,padding:"4px 12px"};
  return(<ModalOverlay onClose={onClose} maxWidth={620} innerStyle={{background:S.T.card,border:`1px solid ${S.T.border}`,borderRadius:14,padding:22}}>
    <div style={{display:"flex",gap:8,alignItems:"center",marginBottom:14}}>
      <button style={nav} onClick={()=>setMk(shiftMonth(mk,-1))} aria-label="Previous month">◀</button>
      <div style={{fontSize:17,color:S.T.text,fontWeight:"bold",textAlign:"center",flex:1}}>{monthLabel(mk)}</div>
      <button style={nav} onClick={()=>setMk(shiftMonth(mk,1))} aria-label="Next month">▶</button>
      <button style={nav} onClick={onClose}>✕</button>
    </div>
    {list.length===0&&<div style={{color:S.T.sub,fontSize:13,padding:"20px 0",textAlign:"center"}}>No bills due in {monthLabel(mk,{month:"long"})}.</div>}
    {list.map(b=><div key={b.id} style={{padding:"8px 0",borderBottom:`1px solid ${S.T.border}`}}>
      <div style={{...S.row,gap:8,alignItems:"baseline"}}>
        <span style={{fontSize:14,color:S.T.text,minWidth:0}}><span style={{color:S.T.sub,fontFamily:"monospace",fontSize:12,marginRight:8}}>{md(b)}</span><b>{b.name}</b><span style={{color:S.T.sub,fontSize:12}}>{covers(b)}</span></span>
        <span style={{fontFamily:"monospace",color:GOLD,fontWeight:"bold",flexShrink:0}}>{cents(b.amount)}</span>
      </div>
      <div style={{display:"flex",gap:14,fontSize:12,marginTop:3,flexWrap:"wrap"}}>{["brad","maryBeth"].map(p=>{const x=st(b,p);return x&&<span key={p} style={{color:x.paid?"#4CAF50":S.T.sub}}><span style={{color:PCOL[p]}}>{nm[p]}</span> {cents(x.part)} {x.paid?`✓ ${x.date||""}`:"· not marked yet"}</span>;})}</div>
    </div>)}
    {list.length>0&&<div style={{...S.row,marginTop:12,fontSize:13,color:S.T.text,flexWrap:"wrap",gap:8}}>
      <span><b style={{fontFamily:"monospace",color:GOLD}}>{cents(tot)}</b> total · {nPaid} of {list.length} paid</span>
      <span><span style={{color:PCOL.brad}}>{nm.brad} {cents(partSum("brad"))}</span> · <span style={{color:PCOL.maryBeth}}>{nm.maryBeth} {cents(partSum("maryBeth"))}</span></span>
    </div>}
    {list.length>0&&<div style={{display:"flex",gap:8,marginTop:16,flexWrap:"wrap",alignItems:"center"}}>
      <button style={S.btn()} onClick={copy}>{copied?"✓ Copied":"Copy as text"}</button>
      <button style={S.btnGhost} onClick={print}>🖨 Print</button>
      <span style={{fontSize:11,color:S.T.sub}}>Copy, then paste into a text or email.</span>
    </div>}
  </ModalOverlay>);
}

// Dropdown of known payees with a "+ New payee…" escape hatch to type one.
// A <select> rather than a datalist because phone browsers show datalist
// suggestions unreliably.
function PayeePicker({value,onChange,payees,S}){
  const [typing,setTyping]=useState(false);
  if(typing||(value&&!payees.includes(value)))return(<div style={{display:"flex",gap:6}}>
    <input style={{...S.input,minWidth:0}} autoFocus={typing} placeholder="New payee name" value={value||""} onChange={e=>onChange(e.target.value)}/>
    {payees.length>0&&<button style={{...S.btnGhost,padding:"4px 10px",fontSize:12}} title="Pick from the list instead" onClick={()=>{setTyping(false);onChange("");}}>▾</button>}
  </div>);
  return(<select style={S.select} value={value||""} onChange={e=>{if(e.target.value==="__new"){setTyping(true);onChange("");}else onChange(e.target.value);}}>
    <option value="">—</option>{payees.map(p=><option key={p} value={p}>{p}</option>)}<option value="__new">+ New payee…</option>
  </select>);
}

// ── BILL CARD (top-level — must not be inside BillsTab) ──────────────────────
function BillCard({bill,cats,payees,today,profile,payAccounts,S,paying,payAccts,setPayAccts,startPay,confirmPay,cancelPay,onOpenYear,del,editingId,editForm,setEditForm,startEdit,saveEdit,cancelEdit}){
  const nm={brad:profile.myName,maryBeth:profile.fianceName};
  if(editingId===bill.id)return(<div style={{...S.card,borderLeft:`4px solid ${S.T.accent}`,marginBottom:8}}>
    <EditFormCard S={S} title="Edit Bill" values={editForm} onChange={(k,v)=>setEditForm({...editForm,[k]:v})} onSave={()=>saveEdit(bill.id)} onCancel={cancelEdit}
      fields={[
        {key:"name",label:"Bill Name"},
        {key:"payee",label:"Payee",render:(v,set)=><PayeePicker value={v} onChange={set} payees={payees} S={S}/>},
        {key:"category",label:"Category",type:"select",options:catOptions(cats,editForm.category)},
        {key:"owner",label:"Who Pays",type:"select",options:[{value:"shared",label:"Shared 50/50"},{value:"brad",label:nm.brad+" Only"},{value:"maryBeth",label:nm.maryBeth+" Only"}]},
        {key:"amount",label:"Amount",type:"number"},
        {key:"dueDate",label:"Due Date",type:"date"},
        {key:"covers",label:"Covers (service month)",type:"select",options:coverOptions(editForm.dueDate,editForm.covers)},
        {key:"notes",label:"Notes"},
        {key:"recurring",label:"Repeats monthly — auto-create next month's bill once this one's paid",type:"checkbox",full:true},
      ]}/>
  </div>);
  const due=new Date(bill.dueDate+"T12:00:00"),dl=daysUntil(bill.dueDate,today);
  const isOver=dl<0,isSoon=dl>=0&&dl<=3,shared=isSharedBill(bill);
  const chipC=isOver?S.T.sub:isSoon?"#FF9800":S.T.accent;
  const halfDone=shared&&(bill.bradPaid||bill.maryBethPaid);
  const pbtn=c=>({padding:"7px 12px",borderRadius:7,border:`2px solid ${c}`,background:"transparent",color:c,fontSize:12,cursor:"pointer",fontFamily:"Georgia,serif",fontWeight:"bold"});
  const isPaying=paying&&paying.id===bill.id,mode=isPaying&&paying.mode;
  const who=!isPaying?[]:mode==="split"?["brad","maryBeth"]:[mode];
  const finishes=isPaying&&(!shared||mode==="split"||halfDone);
  const sentence=!isPaying?"":(mode==="split"?`Mark both halves (${cents(bill.amount/2)} each) as paid.`:shared?`Mark ${nm[mode]}'s half (${cents(bill.amount/2)}) as paid.`:`Mark ${nm[mode]}'s ${cents(bill.amount)} as paid.`)+(finishes?" That finishes this bill — it moves to History.":"");
  return(<div style={{...S.card,borderLeft:`4px solid ${isSoon?"#FF9800":S.T.border}`,marginBottom:8,display:"flex",gap:12,alignItems:"flex-start"}}>
    <div style={{flexShrink:0,width:50,textAlign:"center",border:`1px solid ${chipC}66`,borderRadius:8,overflow:"hidden"}}>
      <div style={{background:chipC+"22",color:chipC,fontSize:11,fontWeight:"bold",fontFamily:"monospace",padding:"2px 0",letterSpacing:"0.08em"}}>{due.toLocaleDateString("en-US",{month:"short"}).toUpperCase()}</div>
      <div style={{fontSize:20,color:S.T.text,fontWeight:"bold",padding:"3px 0"}}>{due.getDate()}</div>
    </div>
    <div style={{flex:1,minWidth:0}}>
      <div style={{display:"flex",justifyContent:"space-between",gap:8,alignItems:"flex-start"}}>
        <div style={{minWidth:0}}>
          <div style={{display:"flex",gap:6,alignItems:"center",flexWrap:"wrap",marginBottom:4}}>
            <span onClick={()=>onOpenYear(bill.name)} title="See this bill month by month" style={{fontSize:15,color:S.T.text,fontWeight:"bold",cursor:"pointer",textDecoration:"underline dotted",textUnderlineOffset:3}}>{bill.name}</span>
            {shared?<span style={S.tag(GOLD)}>Shared 50/50</span>:<span style={S.tag(PCOL[bill.owner])}>{nm[bill.owner]} only</span>}
            {bill.recurring&&<span style={S.tag("#9C27B0")}>⟳ Monthly</span>}
            {isSoon&&<span style={S.tag("#FF9800")}>{dl===0?"Due today":dl===1?"Due tomorrow":`Due in ${dl} days`}</span>}
          </div>
          <div style={{display:"flex",gap:10,fontSize:12,color:S.T.sub,flexWrap:"wrap"}}>
            {bill.covers&&<span style={{color:S.T.text}}>covers {monthLabel(bill.covers,{month:"long"})}</span>}
            {isOver?<span>was due {due.toLocaleDateString("en-US",{month:"short",day:"numeric"})}</span>:!isSoon&&<span>due in {dl} days</span>}
            {bill.payee&&<span>{bill.payee}</span>}
            <span>{bill.category}</span>
            {bill.notes&&<span>{bill.notes}</span>}
          </div>
        </div>
        <div style={{textAlign:"right",flexShrink:0}}><div style={{fontSize:20,color:GOLD,fontFamily:"monospace",fontWeight:"bold"}}>{fmt(bill.amount)}</div>{shared&&<div style={{fontSize:11,color:S.T.sub}}>{fmt(bill.amount/2)} each</div>}</div>
      </div>
      <div style={{marginTop:10,paddingTop:10,borderTop:`1px solid ${S.T.border}`}}>
        {isPaying?<>
          <div style={{fontSize:13,color:S.T.text,marginBottom:8}}>{sentence}</div>
          <div style={{display:"flex",gap:8,alignItems:"center",flexWrap:"wrap"}}>
            {who.map(p=>(payAccounts?.[p]||[]).length>0&&<select key={p} style={{...S.select,maxWidth:180,fontSize:12}} value={payAccts[p]||""} onChange={e=>setPayAccts({...payAccts,[p]:e.target.value})}><option value="">{nm[p]} paid from…</option>{payAccounts[p].map(a=><option key={a} value={a}>{a}</option>)}</select>)}
            <button style={{...S.btn("#4CAF50"),padding:"7px 16px",fontSize:12}} onClick={confirmPay}>✓ Confirm</button>
            <button style={{...S.btnGhost,padding:"6px 12px",fontSize:12}} onClick={cancelPay}>Cancel</button>
          </div>
        </>:<div style={{display:"flex",gap:8,alignItems:"center",flexWrap:"wrap"}}>
          {shared&&["brad","maryBeth"].map(p=>(p==="brad"?bill.bradPaid:bill.maryBethPaid)
            ?<span key={p} style={{fontSize:12,color:"#4CAF50"}}>✓ {nm[p]}'s half paid {p==="brad"?bill.bradPaidDate:bill.maryBethPaidDate}</span>
            :<button key={p} style={pbtn(PCOL[p])} onClick={()=>startPay(bill.id,p)}>{nm[p]}'s half — {fmt(bill.amount/2)}</button>)}
          {shared&&!halfDone&&<button style={pbtn(S.T.sub)} onClick={()=>startPay(bill.id,"split")}>Both paid</button>}
          {!shared&&<button style={pbtn(PCOL[bill.owner])} onClick={()=>startPay(bill.id,bill.owner)}>Mark paid — {fmt(bill.amount)}</button>}
          <div style={{marginLeft:"auto",display:"flex",gap:6}}>
            <button style={{...S.btnGhost,padding:"5px 12px",fontSize:12}} onClick={()=>startEdit(bill)}>✏ Edit</button>
            <ConfirmDelete S={S} label="X" onConfirm={()=>del(bill.id)}/>
          </div>
        </div>}
      </div>
    </div>
  </div>);
}

// ── BILLS TAB ─────────────────────────────────────────────────────────────────
function BillsTab({bills,setBills,billHistory,setBillHistory,billTemplates,setBillTemplates,appSettings,setAppSettings,me,profile,payAccounts,S}){
  const cats=appSettings?.billCats?.length?appSettings.billCats:BILL_CATS;
  // Until someone edits the payee list it's just every payee already in use;
  // the first edit (or new payee typed) saves it as appSettings.billPayees.
  const payees=[...(appSettings?.billPayees||new Set([...(billTemplates||[]).map(t=>t.payee),...bills.map(b=>b.payee)].map(p=>(p||"").trim()).filter(Boolean)))].sort((a,b)=>a.localeCompare(b));
  const [newPayee,setNewPayee]=useState(""),[payeeEdit,setPayeeEdit]=useState(null);
  const blank={name:"",payee:"",category:cats[0],amount:"",dueDate:"",covers:"",notes:"",owner:"shared",paidFromBrad:"",paidFromMB:"",recurring:false,saveToList:true,alreadyPaid:false};
  const nm={brad:profile.myName,maryBeth:profile.fianceName};
  const [newCat,setNewCat]=useState(""),[catEdit,setCatEdit]=useState(null),[markMonth,setMarkMonth]=useState(null),[showSummary,setShowSummary]=useState(false);
  const templates=[...(billTemplates||[])].sort((a,b)=>a.name.localeCompare(b.name));
  const [form,setForm]=useState(blank),[showForm,setShowForm]=useState(false),[showHistory,setShowHistory]=useState(false),[clearConfirm,setClearConfirm]=useState(false);
  const [editingId,setEditingId]=useState(null),[editForm,setEditForm]=useState({});
  const [paying,setPaying]=useState(null),[payAccts,setPayAccts]=useState({});
  const [yearOf,setYearOf]=useState(null),[onlyMine,setOnlyMine]=useState(false);
  const [showList,setShowList]=useState(false),[tplEdit,setTplEdit]=useState(null);
  const [openMonths,setOpenMonths]=useState({}),[openHist,setOpenHist]=useState({});
  const [showSearch,setShowSearch]=useState(false),[showReports,setShowReports]=useState(false),[sq,setSq]=useState({q:"",from:"",to:""});
  const save=u=>{setBills(u);store.save("fp2:bills",u);};
  const saveHistory=u=>{setBillHistory(u);store.save("fp2:billHistory",u);};
  const saveTpls=u=>{setBillTemplates(u);store.save("fp2:billTemplates",u);};
  const startEdit=b=>{setEditingId(b.id);setPaying(null);setEditForm({name:b.name,payee:b.payee||"",category:b.category,owner:b.owner||"shared",amount:String(b.amount),dueDate:b.dueDate,covers:b.covers||"",notes:b.notes||"",recurring:!!b.recurring});};
  const saveEdit=id=>{
    if(!editForm.name||!editForm.amount||!editForm.dueDate)return;
    save(bills.map(b=>b.id===id?{...b,name:editForm.name,payee:editForm.payee,category:editForm.category,owner:editForm.owner,amount:+editForm.amount,dueDate:editForm.dueDate,covers:editForm.covers||"",notes:editForm.notes,recurring:!!editForm.recurring,anchorDay:editForm.dueDate===b.dueDate?b.anchorDay:undefined}:b));
    rememberPayee(editForm.payee);
    setEditingId(null);
  };
  const cancelEdit=()=>setEditingId(null);
  const inList=n=>templates.some(t=>sameName(t.name,n));
  const addBill=()=>{
    if(!form.name||!form.amount||!form.dueDate)return;
    const {saveToList,alreadyPaid,...f}=form;
    const nb={...f,id:Date.now(),amount:+f.amount,bradPaid:false,bradPaidDate:null,maryBethPaid:false,maryBethPaidDate:null};
    if(alreadyPaid)payMany([...bills,nb],[{bill:nb,marks:unpaidMarks(nb)}]);else save([...bills,nb]);
    if(saveToList&&!inList(f.name))saveTpls([...(billTemplates||[]),templateFromBill(f)]);
    rememberPayee(f.payee);
    setForm(blank);setShowForm(false);
  };
  const saveCats=u=>{if(!setAppSettings)return;const s={...(appSettings||{}),billCats:u};setAppSettings(s);store.save("fp2:appSettings",s);};
  const savePayees=u=>{if(!setAppSettings)return;const s={...(appSettings||{}),billPayees:u};setAppSettings(s);store.save("fp2:appSettings",s);};
  const rememberPayee=p=>{const v=(p||"").trim();if(v&&!payees.some(x=>sameName(x,v)))savePayees([...payees,v]);};
  const addPayee=()=>{rememberPayee(newPayee);setNewPayee("");};
  const renamePayee=()=>{
    const {old,val}=payeeEdit,v=val.trim();setPayeeEdit(null);
    if(!v||v===old||payees.some(p=>p!==old&&sameName(p,v)))return;
    savePayees(payees.map(p=>p===old?v:p));
    save(bills.map(b=>b.payee===old?{...b,payee:v}:b));
    saveTpls((billTemplates||[]).map(t=>t.payee===old?{...t,payee:v}:t));
  };
  const addCat=()=>{const v=newCat.trim();if(v&&!cats.some(c=>sameName(c,v)))saveCats([...cats,v]);setNewCat("");};
  const renameCat=()=>{
    const {old,val}=catEdit,v=val.trim();setCatEdit(null);
    if(!v||v===old||cats.some(c=>c!==old&&sameName(c,v)))return;
    saveCats(cats.map(c=>c===old?v:c));
    save(bills.map(b=>b.category===old?{...b,category:v}:b));
    saveTpls((billTemplates||[]).map(t=>t.category===old?{...t,category:v}:t));
  };
  const openAddFrom=(t,due)=>{setForm(formFromTemplate(t,due));setShowForm(true);setShowList(false);};
  // Picking a saved name from the suggestions fills the rest of the form, but
  // only while it's still blank so it never overwrites something typed.
  const setName=v=>{const t=templates.find(x=>sameName(x.name,v));setForm(t&&!form.payee&&!form.amount&&!form.dueDate?formFromTemplate(t):{...form,name:v});};
  // Runs both on load (catches bills paid in a prior session) and right when a
  // bill gets marked paid (payMany).
  useEffect(()=>{
    const rolled=rollForwardRecurring(bills);
    if(rolled!==bills)save(rolled);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[]);
  const startPay=(id,mode)=>{setPaying({id,mode});setPayAccts({});setEditingId(null);};
  const cancelPay=()=>{setPaying(null);setPayAccts({});};
  const unpaidMarks=b=>(isSharedBill(b)?["brad","maryBeth"]:[b.owner]).filter(p=>!(p==="brad"?b.bradPaid:b.maryBethPaid));
  // Marks the listed people's parts of each bill paid today, logs each part,
  // and rolls recurring bills forward — one save for the whole batch.
  const payMany=(list,items,accts={})=>{
    const d=new Date().toLocaleDateString(),byId={},entries=[];let n=0;
    items.forEach(({bill,marks})=>{
      let nb={...bill};
      marks.forEach(p=>{nb=p==="brad"?{...nb,bradPaid:true,bradPaidDate:d,paidFromBrad:accts.brad||nb.paidFromBrad||""}:{...nb,maryBethPaid:true,maryBethPaidDate:d,paidFromMB:accts.maryBeth||nb.paidFromMB||""};
        entries.push({id:Date.now()+n++,billName:bill.name,person:p,amount:partOf(bill,p),date:d,billId:bill.id,dueDate:bill.dueDate,covers:bill.covers||""});});
      byId[bill.id]=nb;
    });
    save(rollForwardRecurring(list.map(b=>byId[b.id]||b)));
    saveHistory([...entries.reverse(),...billHistory]);
  };
  const confirmPay=()=>{
    const bill=bills.find(b=>b.id===paying?.id);if(!bill){cancelPay();return;}
    payMany(bills,[{bill,marks:paying.mode==="split"?["brad","maryBeth"]:[paying.mode]}],payAccts);
    cancelPay();
  };
  const undoPay=id=>{
    save(bills.map(b=>b.id===id?{...b,rolled:false,bradPaid:false,bradPaidDate:null,maryBethPaid:false,maryBethPaidDate:null,paidBy:null,paidFromBrad:"",paidFromMB:""}:b));
    saveHistory(billHistory.filter(h=>h.billId!==id));
  };
  const del=id=>save(bills.filter(b=>b.id!==id));
  const saveTplEdit=()=>{
    const v=tplEdit.v;if(!v.name?.trim())return;
    const t=templateFrom(v);
    rememberPayee(t.payee);
    saveTpls(tplEdit.id==="new"?[...(billTemplates||[]),{...t,id:Date.now(),createdOn:todayISO(),skipped:[]}]:(billTemplates||[]).map(x=>x.id===tplEdit.id?{...x,...t}:x));
    setTplEdit(null);
  };
  const importable=[...new Map([...bills].sort(byDue).filter(b=>b.name&&!inList(b.name)).map(b=>[b.name.trim().toLowerCase(),b])).values()];
  const today=new Date(),curMk=billMonth(todayISO());
  // Monthly saved bills with nothing entered for this month (or next month,
  // once it's within 2 weeks). Checks the payment log too so bills cleared by
  // "Delete All Paid" don't get flagged as missing.
  const missing=templates.filter(t=>t.recurring&&t.dueDay).flatMap(t=>[curMk,shiftMonth(curMk,1)]
    .filter(mk=>!(t.skipped||[]).includes(mk))
    .map(mk=>({t,mk,due:dateInMonth(mk,+t.dueDay)}))
    .filter(x=>x.due>=(t.createdOn||"")&&daysUntil(x.due,today)<=14&&!bills.some(b=>sameName(b.name,t.name)&&billMonth(b.dueDate)===x.mk)&&!billHistory.some(h=>sameName(h.billName,t.name)&&billMonth(h.dueDate)===x.mk)));
  const skipMissing=x=>saveTpls((billTemplates||[]).map(t=>t.id===x.t.id?{...t,skipped:[...(t.skipped||[]),x.mk]}:t));
  // Fully paid bills are archived: they only appear in History, and never count
  // toward the open lists or the still-to-pay totals.
  const active=bills.filter(b=>!billPaid(b)).sort(byDue);
  const shown=onlyMine&&me?active.filter(b=>leftFor(b,me)>0):active;
  const paidBills=bills.filter(billPaid).sort((a,b)=>byDue(b,a));
  const thisMonth=bills.filter(b=>billMonth(b.dueDate)===curMk),thisPaid=thisMonth.filter(billPaid);
  const thisTotal=thisMonth.reduce((s,b)=>s+b.amount,0),thisPaidAmt=thisPaid.reduce((s,b)=>s+b.amount,0);
  const openNow=active.filter(b=>billMonth(b.dueDate)<=curMk);
  const earlier=active.filter(b=>billMonth(b.dueDate)<curMk);
  const next=active.find(b=>daysUntil(b.dueDate,today)>=0);
  const leftNow=p=>openNow.reduce((s,b)=>s+leftFor(b,p),0);
  const months=[...new Set(shown.map(b=>billMonth(b.dueDate)))].sort();
  const isOpenMonth=mk=>openMonths[mk]??(mk<=curMk||shown.some(b=>billMonth(b.dueDate)===mk&&daysUntil(b.dueDate,today)<=14));
  const histMonths=[...new Set(paidBills.map(b=>billMonth(b.dueDate)))].sort().reverse();
  const logMonth=h=>billMonth(h.dueDate||bills.find(b=>b.id===h.billId)?.dueDate);
  const cardProps={cats,payees,today,profile,payAccounts,S,paying,payAccts,setPayAccts,startPay,confirmPay,cancelPay,onOpenYear:setYearOf,del,editingId,editForm,setEditForm,startEdit,saveEdit,cancelEdit};
  const curName=monthLabel(curMk,{month:"long"});
  const ownerOpts=[{value:"shared",label:"Shared 50/50"},{value:"brad",label:nm.brad+" Only"},{value:"maryBeth",label:nm.maryBeth+" Only"}];
  const tplFields=[
    {key:"name",label:"Bill Name"},
    {key:"payee",label:"Payee",render:(v,set)=><PayeePicker value={v} onChange={set} payees={payees} S={S}/>},
    {key:"category",label:"Category",type:"select",options:catOptions(cats,tplEdit?.v?.category)},
    {key:"owner",label:"Who Pays",type:"select",options:ownerOpts},
    {key:"amount",label:"Usual Amount",type:"number"},
    {key:"dueDay",label:"Usually Due (day of month)",type:"number"},
    {key:"coversOffset",label:"Covers",type:"select",options:COVER_RULES},
    {key:"recurring",label:"Monthly — remind us if it hasn't been entered, and auto-create next month's bill once paid",type:"checkbox",full:true},
  ];
  const tplForm=<div style={{...S.cardSm,borderLeft:`4px solid ${S.T.accent}`}}><EditFormCard S={S} compact title={tplEdit?.id==="new"?"Add to My Bill List":"Edit Saved Bill"} values={tplEdit?.v||{}} onChange={(k,v)=>setTplEdit({...tplEdit,v:{...tplEdit.v,[k]:v}})} onSave={saveTplEdit} onCancel={()=>setTplEdit(null)} fields={tplFields}/></div>;
  const chip={padding:"5px 11px",borderRadius:16,border:`1px solid ${S.T.border}`,background:"transparent",color:S.T.text,fontSize:12,cursor:"pointer",fontFamily:"Georgia,serif"};
  return(<>
    {yearOf&&<BillYearView name={yearOf} bills={bills} S={S} onClose={()=>setYearOf(null)}/>}
    {showSummary&&<BillMonthSummary bills={bills} nm={nm} S={S} onClose={()=>setShowSummary(false)}/>}
    <datalist id="bill-names">{[...new Set([...templates.map(t=>t.name),...bills.map(b=>b.name)].filter(Boolean))].map(n=><option key={n} value={n}/>)}</datalist>
    <div style={{...S.alert(S.T.accent),fontSize:14,color:S.T.text,lineHeight:1.6}}>
      <b>{curName}:</b> {thisPaid.length} of {thisMonth.length} bill{thisMonth.length===1?"":"s"} paid · {fmt(leftNow("brad")+leftNow("maryBeth"))} still to pay
      {earlier.length>0&&<span style={{color:S.T.sub}}> · {earlier.length} from earlier months not marked paid yet</span>}
      {next&&<div style={{fontSize:12,color:S.T.sub}}>Next up: <b style={{color:S.T.text}}>{next.name}</b> {fmt(next.amount)} on {new Date(next.dueDate+"T12:00:00").toLocaleDateString("en-US",{weekday:"short",month:"short",day:"numeric"})}</div>}
    </div>
    {missing.length>0&&<div style={{...S.alert("#9C27B0")}}>
      <div style={{fontSize:14,fontWeight:"bold",color:S.T.text,marginBottom:4}}>📭 Not entered yet</div>
      {missing.map(x=><div key={x.t.id+x.mk} style={{...S.row,flexWrap:"wrap",gap:8,padding:"5px 0",borderTop:`1px solid #9C27B033`}}>
        <span style={{fontSize:13,color:S.T.text}}><b>{x.t.name}</b> for {monthLabel(x.mk,{month:"long"})} <span style={{color:S.T.sub}}>— usually due the {ordinal(+x.t.dueDay)}{x.t.amount?`, about ${fmt(x.t.amount)}`:""}</span></span>
        <div style={{display:"flex",gap:6}}>
          <button style={{...S.btn("#9C27B0"),padding:"5px 12px",fontSize:12}} onClick={()=>openAddFrom(x.t,x.due)}>+ Add</button>
          <button style={{...S.btnGhost,padding:"4px 10px",fontSize:12}} onClick={()=>skipMissing(x)} title="No bill this month — stop reminding">Skip {monthLabel(x.mk,{month:"short"})}</button>
        </div>
      </div>)}
    </div>}
    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(150px,1fr))",gap:10,marginBottom:14}}>
      <div style={{...S.card,marginBottom:0,borderTop:`3px solid ${GOLD}`}}>
        <div style={S.label}>{curName} bills</div>
        <div style={{fontSize:16,color:GOLD,fontFamily:"monospace",fontWeight:"bold"}}>{fmt(thisTotal)}</div>
        <div style={{height:6,background:S.T.border,borderRadius:3,overflow:"hidden",margin:"6px 0 4px"}}><div style={{width:`${thisTotal?thisPaidAmt/thisTotal*100:0}%`,height:"100%",background:"#4CAF50"}}/></div>
        <div style={{fontSize:11,color:S.T.sub}}>{thisPaid.length} of {thisMonth.length} paid</div>
      </div>
      {["brad","maryBeth"].map(p=><div key={p} style={{...S.card,marginBottom:0,borderTop:`3px solid ${PCOL[p]}`}}>
        <div style={S.label}>{nm[p]} still to pay</div>
        <div style={{fontSize:16,color:PCOL[p],fontFamily:"monospace",fontWeight:"bold"}}>{fmt(leftNow(p))}</div>
        <div style={{fontSize:11,color:S.T.sub}}>{curName}{earlier.length?" + earlier":""}</div>
      </div>)}
    </div>
    <div style={{...S.row,margin:"4px 0 8px",flexWrap:"wrap",gap:8}}>
      <div style={{fontSize:15,color:S.T.accent}}>Open Bills</div>
      <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
        {me&&<button style={onlyMine?{...S.btn(PCOL[me])}:S.btnGhost} onClick={()=>setOnlyMine(!onlyMine)}>{onlyMine?`✓ Only ${nm[me]}'s`:"Only mine"}</button>}
        <button style={S.btnGhost} onClick={()=>{setShowList(!showList);setTplEdit(null);}}>{showList?"Hide List":`📋 My Bill List${templates.length?` (${templates.length})`:""}`}</button>
        <button style={S.btnGhost} onClick={()=>setShowHistory(!showHistory)}>{showHistory?"Hide History":`History${paidBills.length>0?` (${paidBills.length})`:""}`}</button>
        <button style={showReports?S.btn():S.btnGhost} onClick={()=>setShowReports(!showReports)}>{showReports?"Hide Reports":"📊 Reports"}</button>
        <button style={showSearch?S.btn():S.btnGhost} onClick={()=>setShowSearch(!showSearch)}>{showSearch?"Hide Search":"🔍 Search"}</button>
        <button style={S.btnGhost} onClick={()=>setShowSummary(true)}>🧾 Month Summary</button>
        <button style={S.btn()} onClick={()=>{setForm(blank);setShowForm(!showForm);}}>{showForm?"Cancel":"+ Add Bill"}</button>
      </div>
    </div>
    {!showForm&&templates.length>0&&<div style={{display:"flex",gap:6,flexWrap:"wrap",alignItems:"center",marginBottom:12}}>
      <span style={{fontSize:12,color:S.T.sub,marginRight:2}}>Quick add:</span>
      {templates.map(t=><button key={t.id} style={chip} onClick={()=>openAddFrom(t)}>+ {t.name}</button>)}
    </div>}
    {showReports&&<BillReports bills={bills} billHistory={billHistory} billTemplates={billTemplates} nm={nm} S={S} onOpenYear={setYearOf}/>}
    {showSearch&&(()=>{
      const on=sq.q.trim()||sq.from||sq.to,found=on?searchBills({bills,history:billHistory,...sq}):[],top=found.slice(0,50);
      const day=iso=>iso?new Date(iso+"T12:00:00").toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"}):"";
      const t=new Date(),y=t.getFullYear(),m=t.getMonth(),span=(a,b)=>({from:localISO(a),to:localISO(b)});
      const quick=[["This month",span(new Date(y,m,1),new Date(y,m+1,0))],["Last month",span(new Date(y,m-1,1),new Date(y,m,0))],["This year",span(new Date(y,0,1),new Date(y,11,31))]];
      return(<div style={S.card}>
        <div style={{...S.h2,...S.row,flexWrap:"wrap",gap:8}}><span>🔍 Search Bills</span>{on&&<button style={{...S.btnGhost,padding:"4px 10px",fontSize:12}} onClick={()=>setSq({q:"",from:"",to:""})}>Clear</button>}</div>
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(150px,1fr))",gap:10,marginBottom:6}}>
          <div><div style={S.label}>Bill name or payee</div><input style={S.input} list="bill-names" placeholder="e.g. Electric" value={sq.q} onChange={e=>setSq({...sq,q:e.target.value})}/></div>
          <div><div style={S.label}>Paid on or after</div><input style={S.input} type="date" value={sq.from} onChange={e=>setSq({...sq,from:e.target.value})}/></div>
          <div><div style={S.label}>Paid on or before</div><input style={S.input} type="date" value={sq.to} onChange={e=>setSq({...sq,to:e.target.value})}/></div>
        </div>
        <div style={{display:"flex",gap:6,flexWrap:"wrap",alignItems:"center",marginBottom:6}}>
          <span style={{fontSize:12,color:S.T.sub}}>Paid:</span>
          {quick.map(([l,r])=>{const on=sq.from===r.from&&sq.to===r.to;return <button key={l} style={{padding:"4px 11px",borderRadius:16,border:`1px solid ${on?S.T.accent:S.T.border}`,background:on?S.T.accent+"22":"transparent",color:on?S.T.text:S.T.sub,fontSize:12,cursor:"pointer",fontFamily:"Georgia,serif"}} onClick={()=>setSq({...sq,...(on?{from:"",to:""}:r)})}>{l}</button>;})}
        </div>
        <div style={{fontSize:11,color:S.T.sub,marginBottom:10}}>Fill in one date to see bills paid that day, or both for a range. With a date, only paid bills show.</div>
        {!on?<div style={{color:S.T.sub,fontSize:13}}>Type a bill name or pick a date paid.</div>
        :found.length===0?<div style={{color:S.T.sub,fontSize:13}}>No bills match.</div>
        :<>
          <div style={{fontSize:12,color:S.T.sub,marginBottom:6}}>{found.length} bill{found.length===1?"":"s"} · <b style={{color:GOLD,fontFamily:"monospace"}}>{fmt(found.reduce((s,r)=>s+r.amount,0))}</b>{found.length>top.length?` · showing the newest ${top.length}`:""}</div>
          {top.map(r=>{const paid=r.bill?billPaid(r.bill):true;return(<div key={r.key} style={{...S.row,flexWrap:"wrap",gap:8,padding:"7px 0",borderBottom:`1px solid ${S.T.border}`,alignItems:"flex-start"}}>
            <div style={{flex:1,minWidth:0}}>
              <div style={{display:"flex",gap:6,alignItems:"center",flexWrap:"wrap"}}>
                <span onClick={()=>setYearOf(r.name)} title="See this bill month by month" style={{fontSize:14,color:S.T.text,fontWeight:"bold",cursor:"pointer",textDecoration:"underline dotted",textUnderlineOffset:3}}>{r.name}</span>
                {paid?<span style={S.tag("#4CAF50")}>PAID</span>:<span style={S.tag("#FF9800")}>{r.pays.length?"PART PAID":"OPEN"}</span>}
                {!r.bill&&<span style={{fontSize:11,color:S.T.sub}}>from Payment Log</span>}
              </div>
              <div style={{fontSize:11,color:S.T.sub,display:"flex",gap:10,flexWrap:"wrap",marginTop:2}}>
                {r.dueDate&&<span>Due {day(r.dueDate)}</span>}
                {r.payee&&<span>{r.payee}</span>}
                {r.pays.map((p,i)=><span key={i} style={{color:PCOL[p.person]}}>{nm[p.person]} paid {day(p.iso)||"(no date)"}</span>)}
              </div>
            </div>
            <span style={{fontSize:15,color:paid?"#4CAF50":GOLD,fontFamily:"monospace",fontWeight:"bold",flexShrink:0}}>{fmt(r.amount)}</span>
          </div>);})}
        </>}
      </div>);
    })()}
    {showList&&<div style={S.card}>
      <div style={{...S.h2,...S.row,flexWrap:"wrap",gap:8}}>
        <span>My Bill List ({templates.length})</span>
        <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
          {importable.length>0&&<button style={{...S.btnGhost,padding:"5px 12px",fontSize:12}} onClick={()=>saveTpls([...(billTemplates||[]),...importable.map(templateFromBill)])}>Import {importable.length} from existing bills</button>}
          <button style={{...S.btn(),padding:"6px 14px",fontSize:12}} onClick={()=>setTplEdit({id:"new",v:{...blankTpl}})}>+ Add to List</button>
        </div>
      </div>
      <div style={{fontSize:12,color:S.T.sub,marginBottom:12}}>Bills you pay regularly. Picking one fills in the Add Bill form (you can still change the amount and date). Monthly ones get a "not entered yet" reminder. Your payee and category lists are at the bottom.</div>
      {tplEdit?.id==="new"&&tplForm}
      {templates.length===0&&tplEdit?.id!=="new"&&<div style={{color:S.T.sub,fontSize:13}}>Nothing saved yet.{importable.length>0?" Use Import to pull in the bills you already have.":""}</div>}
      {templates.map(t=>tplEdit?.id===t.id?<div key={t.id}>{tplForm}</div>:<div key={t.id} style={{...S.row,flexWrap:"wrap",gap:8,padding:"8px 0",borderBottom:`1px solid ${S.T.border}`}}>
        <div style={{minWidth:0}}>
          <div style={{display:"flex",gap:6,alignItems:"center",flexWrap:"wrap"}}>
            <span style={{fontSize:14,color:S.T.text,fontWeight:"bold"}}>{t.name}</span>
            {isSharedBill(t)?<span style={S.tag(GOLD)}>Shared 50/50</span>:<span style={S.tag(PCOL[t.owner])}>{nm[t.owner]} only</span>}
            {t.recurring&&<span style={S.tag("#9C27B0")}>⟳ Monthly</span>}
          </div>
          <div style={{fontSize:11,color:S.T.sub,marginTop:3,display:"flex",gap:10,flexWrap:"wrap"}}>
            {t.payee&&<span>{t.payee}</span>}<span>{t.category}</span>
            {t.amount>0&&<span>usually {fmt(t.amount)}</span>}
            {t.dueDay&&<span>due the {ordinal(+t.dueDay)}</span>}
            {t.coversOffset!==""&&t.coversOffset!=null&&<span>covers {(COVER_RULES.find(r=>r.value===String(t.coversOffset))?.label||"").toLowerCase()}</span>}
          </div>
        </div>
        <div style={{display:"flex",gap:6}}>
          <button style={{...S.btn(),padding:"5px 12px",fontSize:12}} onClick={()=>openAddFrom(t)}>+ Add Bill</button>
          <button style={{...S.btnGhost,padding:"5px 10px",fontSize:12}} onClick={()=>setTplEdit({id:t.id,v:{...t,amount:t.amount?String(t.amount):"",dueDay:t.dueDay?String(t.dueDay):"",coversOffset:t.coversOffset==null?"":String(t.coversOffset)}})}>✏</button>
          <ConfirmDelete S={S} onConfirm={()=>saveTpls((billTemplates||[]).filter(x=>x.id!==t.id))}/>
        </div>
      </div>)}
      <div style={{marginTop:18}}>
        <div style={S.label}>Payees</div>
        <div style={{display:"flex",gap:6,flexWrap:"wrap",alignItems:"center"}}>
          {payees.map(p=>payeeEdit?.old===p
            ?<span key={p} style={{display:"inline-flex",gap:4,alignItems:"center"}}><input style={{...S.input,width:150,padding:"4px 8px",fontSize:12}} value={payeeEdit.val} autoFocus onChange={e=>setPayeeEdit({...payeeEdit,val:e.target.value})} onKeyDown={e=>e.key==="Enter"&&renamePayee()}/><button style={{...S.btn("#4CAF50"),padding:"4px 10px",fontSize:12}} onClick={renamePayee}>✓</button><button style={{...S.btnGhost,padding:"3px 8px",fontSize:12}} onClick={()=>setPayeeEdit(null)}>✕</button></span>
            :<span key={p} style={{...chip,display:"inline-flex",gap:8,alignItems:"center",cursor:"default"}}><span style={{cursor:"pointer"}} title="Rename" onClick={()=>setPayeeEdit({old:p,val:p})}>{p}</span><span style={{cursor:"pointer",color:S.T.sub}} title="Remove" onClick={()=>savePayees(payees.filter(x=>x!==p))}>×</span></span>)}
          <input style={{...S.input,width:150,padding:"4px 8px",fontSize:12}} placeholder="New payee" value={newPayee} onChange={e=>setNewPayee(e.target.value)} onKeyDown={e=>e.key==="Enter"&&addPayee()}/>
          <button style={{...S.btnGhost,padding:"4px 10px",fontSize:12}} onClick={addPayee}>+ Add</button>
        </div>
        <div style={{fontSize:11,color:S.T.sub,marginTop:6}}>Tap a payee to rename it (bills already using it update too). Removing one only takes it off the dropdown.</div>
      </div>
      <div style={{marginTop:18}}>
        <div style={S.label}>Categories</div>
        <div style={{display:"flex",gap:6,flexWrap:"wrap",alignItems:"center"}}>
          {cats.map(c=>catEdit?.old===c
            ?<span key={c} style={{display:"inline-flex",gap:4,alignItems:"center"}}><input style={{...S.input,width:130,padding:"4px 8px",fontSize:12}} value={catEdit.val} autoFocus onChange={e=>setCatEdit({...catEdit,val:e.target.value})} onKeyDown={e=>e.key==="Enter"&&renameCat()}/><button style={{...S.btn("#4CAF50"),padding:"4px 10px",fontSize:12}} onClick={renameCat}>✓</button><button style={{...S.btnGhost,padding:"3px 8px",fontSize:12}} onClick={()=>setCatEdit(null)}>✕</button></span>
            :<span key={c} style={{...chip,display:"inline-flex",gap:8,alignItems:"center",cursor:"default"}}><span style={{cursor:"pointer"}} title="Rename" onClick={()=>setCatEdit({old:c,val:c})}>{c}</span>{cats.length>1&&<span style={{cursor:"pointer",color:S.T.sub}} title="Remove" onClick={()=>saveCats(cats.filter(x=>x!==c))}>×</span>}</span>)}
          <input style={{...S.input,width:140,padding:"4px 8px",fontSize:12}} placeholder="New category" value={newCat} onChange={e=>setNewCat(e.target.value)} onKeyDown={e=>e.key==="Enter"&&addCat()}/>
          <button style={{...S.btnGhost,padding:"4px 10px",fontSize:12}} onClick={addCat}>+ Add</button>
        </div>
        <div style={{fontSize:11,color:S.T.sub,marginTop:6}}>Tap a category to rename it (bills already using it update too). Removing one leaves existing bills as they are.</div>
      </div>
    </div>}
    {showForm&&<div style={S.card}><div style={S.h2}>New Bill</div>
      {templates.length>0&&<div style={{marginBottom:12}}><div style={S.label}>Fill in from My Bill List</div><select style={{...S.select,maxWidth:320}} value="" onChange={e=>{const t=templates.find(x=>String(x.id)===e.target.value);if(t)setForm(formFromTemplate(t));}}><option value="">Choose a saved bill…</option>{templates.map(t=><option key={t.id} value={t.id}>{t.name}{t.payee?` — ${t.payee}`:""}</option>)}</select></div>}
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(150px,1fr))",gap:10,marginBottom:12}}>
        <div><div style={S.label}>Bill Name</div><input style={S.input} list="bill-names" placeholder="e.g. Electric Bill" value={form.name} onChange={e=>setName(e.target.value)}/></div>
        <div><div style={S.label}>Payee</div><PayeePicker value={form.payee} onChange={v=>setForm({...form,payee:v})} payees={payees} S={S}/></div>
        <div><div style={S.label}>Category</div><select style={S.select} value={form.category} onChange={e=>setForm({...form,category:e.target.value})}>{catOptions(cats,form.category).map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select></div>
        <div><div style={S.label}>Who Pays</div><select style={S.select} value={form.owner} onChange={e=>setForm({...form,owner:e.target.value})}>{ownerOpts.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select></div>
        <div><div style={S.label}>Amount</div><input style={S.input} type="number" placeholder="0.00" value={form.amount} onChange={e=>setForm({...form,amount:e.target.value})}/></div>
        <div><div style={S.label}>Due Date</div><input style={S.input} type="date" value={form.dueDate} onChange={e=>setForm({...form,dueDate:e.target.value})}/></div>
        <div><div style={S.label}>Covers (service month)</div><select style={S.select} value={form.covers} onChange={e=>setForm({...form,covers:e.target.value})}>{coverOptions(form.dueDate,form.covers).map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select></div>
        <div><div style={S.label}>Notes</div><input style={S.input} placeholder="Any notes..." value={form.notes} onChange={e=>setForm({...form,notes:e.target.value})}/></div>
      </div>
      <label style={{display:"flex",gap:8,alignItems:"center",marginBottom:8,cursor:"pointer",fontSize:13,color:S.T.text}}>
        <input type="checkbox" checked={form.recurring} onChange={e=>setForm({...form,recurring:e.target.checked})} style={{width:16,height:16,cursor:"pointer"}}/>
        Repeats monthly — auto-create next month's bill once this one's paid
      </label>
      {form.name.trim()&&!inList(form.name)&&<label style={{display:"flex",gap:8,alignItems:"center",marginBottom:8,cursor:"pointer",fontSize:13,color:S.T.text}}>
        <input type="checkbox" checked={form.saveToList} onChange={e=>setForm({...form,saveToList:e.target.checked})} style={{width:16,height:16,cursor:"pointer"}}/>
        Save "{form.name.trim()}" to My Bill List for next time
      </label>}
      <label style={{display:"flex",gap:8,alignItems:"center",marginBottom:8,cursor:"pointer",fontSize:13,color:S.T.text}}>
        <input type="checkbox" checked={!!form.alreadyPaid} onChange={e=>setForm({...form,alreadyPaid:e.target.checked})} style={{width:16,height:16,cursor:"pointer"}}/>
        Already paid — just recording it (goes straight to History)
      </label>
      <button style={{...S.btn(),padding:"9px 22px",marginTop:6}} onClick={addBill}>Add Bill</button>
    </div>}
    {showHistory&&<div style={S.card}>
      <div style={{...S.h2,...S.row,flexWrap:"wrap",gap:8}}>
        <span>Paid Bills by Month ({paidBills.length})</span>
        {paidBills.length>0&&(clearConfirm
          ?<div style={{display:"flex",gap:6,alignItems:"center",flexWrap:"wrap"}}><span style={{fontSize:11,color:S.T.sub}}>Also empties the month-by-month view.</span><button style={{...S.btn("#f44336"),padding:"5px 12px",fontSize:12}} onClick={()=>{save(bills.filter(b=>!billPaid(b)));setClearConfirm(false);}}>Confirm Delete All</button><button style={{...S.btnGhost,padding:"5px 10px",fontSize:12}} onClick={()=>setClearConfirm(false)}>Cancel</button></div>
          :<button style={{...S.btnDanger,fontSize:11}} onClick={()=>setClearConfirm(true)}>Delete All Paid</button>)}
      </div>
      {paidBills.length===0&&<div style={{color:S.T.sub,fontSize:13,marginBottom:12}}>Nothing fully paid yet. When a bill is marked paid by everyone responsible, it moves here automatically.</div>}
      {histMonths.map((mk,mi)=>{
        const list=paidBills.filter(b=>billMonth(b.dueDate)===mk),open=openHist[mk]??mi===0;
        return(<div key={mk} style={{marginBottom:10}}>
          <div onClick={()=>setOpenHist({...openHist,[mk]:!open})} style={{...S.row,flexWrap:"wrap",gap:6,cursor:"pointer",padding:"8px 0",borderBottom:`1px solid ${S.T.border}`,marginBottom:open?8:0}}>
            <span style={{fontSize:15,color:S.T.text,fontWeight:"bold"}}>{open?"▾":"▸"} {monthLabel(mk)}</span>
            <span style={{fontSize:12,color:S.T.sub}}>{list.length} bill{list.length===1?"":"s"} · <b style={{color:"#4CAF50",fontFamily:"monospace"}}>{fmt(list.reduce((s,b)=>s+b.amount,0))}</b> · <span style={{color:PCOL.brad}}>{nm.brad} paid {fmt(list.reduce((s,b)=>s+paidOutBy(b,"brad"),0))}</span> · <span style={{color:PCOL.maryBeth}}>{nm.maryBeth} paid {fmt(list.reduce((s,b)=>s+paidOutBy(b,"maryBeth"),0))}</span></span>
          </div>
          {open&&list.map(b=>{
            const sh=isSharedBill(b);
            return(<div key={b.id} style={{...S.cardSm,borderLeft:"4px solid #4CAF50",marginBottom:6}}>
              <div style={{...S.row,flexWrap:"wrap",gap:8,alignItems:"flex-start"}}>
                <div style={{flex:1,minWidth:0}}>
                  <div style={{display:"flex",gap:6,alignItems:"center",flexWrap:"wrap",marginBottom:3}}>
                    <span onClick={()=>setYearOf(b.name)} style={{fontSize:14,color:S.T.text,fontWeight:"bold",cursor:"pointer",textDecoration:"underline dotted",textUnderlineOffset:3}}>{b.name}</span>
                    <span style={S.tag("#4CAF50")}>PAID</span>
                    {!sh&&<span style={S.tag(PCOL[b.owner])}>{nm[b.owner]} only</span>}
                  </div>
                  <div style={{fontSize:11,color:S.T.sub,display:"flex",gap:10,flexWrap:"wrap"}}>
                    <span>Due {new Date(b.dueDate+"T12:00:00").toLocaleDateString("en-US",{month:"short",day:"numeric"})}</span>
                    {b.covers&&<span>covers {monthLabel(b.covers,{month:"long"})}</span>}
                    {b.paidBy
                      ?<span style={{color:PCOL[b.paidBy]}}>{nm[b.paidBy]} paid it all {b.paidBy==="brad"?b.bradPaidDate:b.maryBethPaidDate}{(b.paidBy==="brad"?b.paidFromBrad:b.paidFromMB)?` · ${b.paidBy==="brad"?b.paidFromBrad:b.paidFromMB}`:""}</span>
                      :<>{(sh||b.owner==="brad")&&b.bradPaid&&<span style={{color:PCOL.brad}}>{nm.brad}: {b.bradPaidDate}{b.paidFromBrad?` · ${b.paidFromBrad}`:""}</span>}
                        {(sh||b.owner==="maryBeth")&&b.maryBethPaid&&<span style={{color:PCOL.maryBeth}}>{nm.maryBeth}: {b.maryBethPaidDate}{b.paidFromMB?` · ${b.paidFromMB}`:""}</span>}</>}
                  </div>
                </div>
                <div style={{display:"flex",gap:6,alignItems:"center",flexWrap:"wrap"}}>
                  <span style={{fontSize:15,color:"#4CAF50",fontFamily:"monospace",fontWeight:"bold"}}>{fmt(b.amount)}</span>
                  <button style={{...S.btnGhost,padding:"3px 9px",fontSize:11}} onClick={()=>undoPay(b.id)} title="Move back to open bills">↩ Undo</button>
                  <ConfirmDelete S={S} onConfirm={()=>del(b.id)}/>
                </div>
              </div>
            </div>);
          })}
        </div>);
      })}
      <div style={{...S.h2,marginTop:paidBills.length>0?16:0}}>Payment Log</div>
      {billHistory.length===0?<div style={{color:S.T.sub,fontSize:13}}>No payments logged yet.</div>:<div style={{maxHeight:340,overflowY:"auto"}}>{billHistory.map((h,i)=>{
        const pm=localISO(new Date(Math.floor(h.id))).slice(0,7),prev=i>0&&localISO(new Date(Math.floor(billHistory[i-1].id))).slice(0,7);
        const o=h.person==="brad"?"maryBeth":"brad",bm=logMonth(h);
        return(<div key={h.id}>
          {pm!==prev&&<div style={{...S.label,marginTop:i?10:0,marginBottom:2}}>Paid in {monthLabel(pm)}</div>}
          <div style={{...S.row,padding:"5px 0",borderBottom:`1px solid ${S.T.border}`,gap:8}}>
            <div style={{minWidth:0}}>
              <div style={{fontSize:13,color:S.T.text}}>{h.type==="settle"?`💸 ${nm[h.person]} paid ${nm[o]} back`:<>{h.billName}{bm&&<span style={{color:S.T.sub}}> ({monthLabel(bm,{month:"short"})} bill{h.covers?`, covers ${monthLabel(h.covers,{month:"short"})}`:""})</span>}</>}</div>
              <div style={{fontSize:11,color:S.T.sub}}>{h.date}{h.type!=="settle"&&<> · <span style={{color:PCOL[h.person]}}>{nm[h.person]}</span>{h.owed?" paid it all":""}</>}</div>
            </div>
            <span style={{color:"#4CAF50",fontFamily:"monospace",fontWeight:"bold",flexShrink:0}}>{fmt(h.amount)}</span>
          </div>
        </div>);
      })}</div>}
    </div>}
    {active.length===0&&<div style={{...S.card,textAlign:"center",padding:40,color:S.T.sub}}>{bills.length===0?"No bills yet. Click + Add Bill to start.":"All caught up! 🎉 Every bill is paid — see History for the details."}</div>}
    {active.length>0&&shown.length===0&&<div style={{...S.card,textAlign:"center",padding:30,color:S.T.sub}}>Nothing left for {nm[me]} to pay 🎉 <button style={{...S.btnGhost,marginLeft:8,padding:"4px 10px",fontSize:12}} onClick={()=>setOnlyMine(false)}>Show all</button></div>}
    {months.map(mk=>{
      const list=shown.filter(b=>billMonth(b.dueDate)===mk),open=isOpenMonth(mk);
      const c=mk===curMk?S.T.accent:S.T.sub,monthOpen=active.filter(b=>billMonth(b.dueDate)===mk);
      return(<div key={mk}>
        <div onClick={()=>setOpenMonths({...openMonths,[mk]:!open})} style={{display:"flex",justifyContent:"space-between",alignItems:"baseline",flexWrap:"wrap",gap:6,margin:"16px 0 8px",paddingBottom:6,borderBottom:`2px solid ${c}`,cursor:"pointer"}}>
          <div style={{fontSize:17,color:c,fontWeight:"bold",letterSpacing:"0.04em"}}>{open?"▾":"▸"} {monthLabel(mk).toUpperCase()}{mk===curMk?" · THIS MONTH":""}</div>
          <div style={{fontSize:12,color:S.T.sub}}>{list.length} bill{list.length===1?"":"s"} · <b style={{color:GOLD,fontFamily:"monospace"}}>{fmt(list.reduce((s,b)=>s+b.amount,0))}</b> · <span style={{color:PCOL.brad}}>{nm.brad}'s part {fmt(list.reduce((s,b)=>s+leftFor(b,"brad"),0))}</span> · <span style={{color:PCOL.maryBeth}}>{nm.maryBeth}'s part {fmt(list.reduce((s,b)=>s+leftFor(b,"maryBeth"),0))}</span></div>
        </div>
        {mk<curMk&&<div style={{display:"flex",gap:8,alignItems:"center",flexWrap:"wrap",fontSize:12,color:S.T.sub,marginBottom:8}}>
          {markMonth===mk
            ?<>Mark all {monthOpen.length} {monthLabel(mk,{month:"long"})} bill{monthOpen.length===1?"":"s"} as fully paid?<button style={{...S.btn("#4CAF50"),padding:"5px 12px",fontSize:12}} onClick={()=>{payMany(bills,monthOpen.map(b=>({bill:b,marks:unpaidMarks(b)})));setMarkMonth(null);}}>Yes, mark paid</button><button style={{...S.btnGhost,padding:"4px 10px",fontSize:12}} onClick={()=>setMarkMonth(null)}>Cancel</button></>
            :<>Already took care of these?<button style={{...S.btnGhost,padding:"4px 10px",fontSize:12}} onClick={()=>setMarkMonth(mk)}>✓ Mark all paid</button></>}
        </div>}
        {open&&list.map(b=><BillCard key={b.id} bill={b} {...cardProps}/>)}
      </div>);
    })}
  </>);
}

// ── MEALS TAB ─────────────────────────────────────────────────────────────────
// ── MEAL DETAIL MODAL (top-level component — must NOT be inside MealsTab) ─────
function MealDetailModal({detailSlot,setDetailSlot,mealPlan,mealDetails,wk,shopList,saveDetails,saveShop,onClearMeal,onSaveFavorite,onMoveMeal,shopSettings,S}){
  const [newIngs,setNewIngs]=useState([{id:1,name:"",qty:"1"},{id:2,name:"",qty:"1"},{id:3,name:"",qty:"1"},{id:4,name:"",qty:"1"},{id:5,name:"",qty:"1"}]);
  const [favSaved,setFavSaved]=useState(false);
  const stores=shopSettings?.stores||SHOP_STORES;
  const [ingStore,setIngStore]=useState("");
  const [nameVal,setNameVal]=useState("");
  const [showMove,setShowMove]=useState(false);
  const [moveDate,setMoveDate]=useState("");
  const [moveMt,setMoveMt]=useState("");
  useEffect(()=>{
    if(!detailSlot)return;
    setNameVal(detailSlot.label||(detailSlot.day?mealPlan[detailSlot.day]?.[detailSlot.mt]:"")||"");
    setShowMove(false);
  },[detailSlot?.day,detailSlot?.mt,detailSlot?.label]);
  const blankIng=()=>({id:Date.now()+Math.random(),name:"",qty:"1"});
  const updateNewIng=(i,field,val)=>setNewIngs(rows=>rows.map((r,ri)=>ri===i?{...r,[field]:val}:r));
  const addNewIngRow=()=>setNewIngs(rows=>[...rows,blankIng()]);
  const removeNewIngRow=i=>setNewIngs(rows=>rows.filter((_,ri)=>ri!==i));
  // Named distinctly from MealsTab's own slotKey() below — that one is
  // week-prefixed (detailKeyFor) with a legacy-key fallback; this one is a
  // plain day+mealtype pair. Same name, different scheme, was a trap for a
  // future edit moving code between the two components.
  const rawSlotKey=(day,mt)=>day+"__"+mt;
  const getDetail=(key)=>mealDetails[key]||{ingredients:[],recipe:""};
  const updateDetail=(key,patch)=>{saveDetails({...mealDetails,[key]:{...getDetail(key),...patch}});};
  const addIngredient=(key,ing)=>{const d=getDetail(key);updateDetail(key,{ingredients:[...d.ingredients,{id:Date.now(),...ing}]});};
  const delIngredient=(key,id)=>{const d=getDetail(key);updateDetail(key,{ingredients:d.ingredients.filter(i=>i.id!==id)});};
  const addIngToShop=(ing)=>{
    if(!shopList.find(i=>i.name.toLowerCase()===ing.name.toLowerCase()&&!i.checked)){
      saveShop([...shopList,{id:Date.now(),name:ing.name,qty:ing.qty||"1",category:"Grocery",store:ingStore,addedBy:"Meal Plan",checked:false,notes:""}]);
    }
  };
  // Builds the whole batch against one snapshot of shopList and saves once —
  // calling addIngToShop() per ingredient in a loop used to have each call
  // read the same stale shopList prop and overwrite the previous call's save,
  // so only the last ingredient ever actually got added.
  const addAllIngsToShop=(key)=>{
    const d=getDetail(key);
    const seen=new Set(shopList.filter(i=>!i.checked).map(i=>i.name.toLowerCase()));
    const toAdd=[];
    d.ingredients.forEach(ing=>{
      const nl=ing.name.toLowerCase();
      if(seen.has(nl))return;
      seen.add(nl);toAdd.push(ing);
    });
    if(!toAdd.length)return;
    saveShop([...shopList,...toAdd.map(ing=>({id:Date.now()+Math.random(),name:ing.name,qty:ing.qty||"1",category:"Grocery",store:ingStore,addedBy:"Meal Plan",checked:false,notes:""}))]);
  };
  const saveNewIngs=(key)=>{
    const valid=newIngs.filter(r=>r.name.trim());
    if(!valid.length)return;
    const d=getDetail(key);
    updateDetail(key,{ingredients:[...d.ingredients,...valid.map(r=>({id:Date.now()+Math.random(),name:r.name.trim(),qty:r.qty||"1"}))]});
    setNewIngs([blankIng(),blankIng(),blankIng(),blankIng(),blankIng()]);
  };
  if(!detailSlot)return null;
  const key=detailSlot.key||rawSlotKey(detailSlot.day,detailSlot.mt);
  const headerTop=detailSlot.day?detailSlot.day.toUpperCase()+" — "+detailSlot.mt.toUpperCase():(detailSlot.sublabel||"MEAL SUGGESTION");
  const mealName=detailSlot.label||(detailSlot.day?mealPlan[detailSlot.day]?.[detailSlot.mt]:"")||"";
  const slotDateISO=detailSlot.day?localISO(dateOfWeekDay(wk,DAYS.indexOf(detailSlot.day))):"";
  const detail=getDetail(key);
  const shopNames=new Set(shopList.filter(i=>!i.checked).map(i=>i.name.toLowerCase()));
  const close=()=>{setDetailSlot(null);setNewIngs([blankIng(),blankIng(),blankIng(),blankIng(),blankIng()]);};
  const currentRecipe=detail.recipe||"";
  const readyCount=newIngs.filter(r=>r.name.trim()).length;
  return(<ModalOverlay onClose={close} maxWidth={580} maxHeight="90vh" innerStyle={{background:S.T.card,border:`1px solid ${S.T.border}`,borderRadius:14,padding:24}}>
      <div style={{...S.row,marginBottom:16,flexWrap:"wrap",gap:8}}>
        <div style={{flex:1,minWidth:220}}>
          <div style={{fontSize:10,color:S.T.sub,fontFamily:"monospace",letterSpacing:"0.15em",marginBottom:4}}>{headerTop}</div>
          {detailSlot.day&&onMoveMeal
            ?<>
              <input style={{...S.input,fontSize:16,fontWeight:"bold",padding:"6px 9px",marginBottom:6,maxWidth:320}} value={nameVal} onChange={e=>setNameVal(e.target.value)} onBlur={()=>{if(nameVal!==mealName)onMoveMeal(detailSlot.day,detailSlot.mt,nameVal,slotDateISO,detailSlot.mt);}} onKeyDown={e=>{if(e.key==="Enter")e.target.blur();}} placeholder="Meal name"/>
              <div>
                <span onClick={()=>{if(!showMove){setMoveDate(slotDateISO);setMoveMt(detailSlot.mt);}setShowMove(v=>!v);}} style={{fontSize:13,color:S.T.accent,cursor:"pointer",textDecoration:"underline",textDecorationStyle:"dotted",padding:"6px 4px",display:"inline-block"}}>📅 {showMove?"Cancel":"Change Date"}</span>
                {showMove&&<div style={{marginTop:8,padding:10,background:S.T.bg,borderRadius:8,display:"flex",gap:8,flexWrap:"wrap",alignItems:"flex-end"}} onClick={e=>e.stopPropagation()}>
                  <div>
                    <div style={{...S.label,marginBottom:4}}>New Date</div>
                    <input autoFocus style={{...S.input,padding:"6px 8px",width:160}} type="date" value={moveDate} onChange={e=>setMoveDate(e.target.value)}/>
                  </div>
                  <div>
                    <div style={{...S.label,marginBottom:4}}>Meal</div>
                    <select style={{...S.select,padding:"6px 8px",width:120}} value={moveMt} onChange={e=>setMoveMt(e.target.value)}>{MEAL_TYPES.map(m=><option key={m} value={m}>{m}</option>)}</select>
                  </div>
                  <button style={{...S.btn(),padding:"6px 14px",fontSize:12}} disabled={!moveDate} onClick={()=>{onMoveMeal(detailSlot.day,detailSlot.mt,nameVal,moveDate,moveMt);setShowMove(false);}}>Move</button>
                </div>}
              </div>
            </>
            :<div style={{fontSize:18,color:S.T.text,fontWeight:"bold"}}>{mealName||"No meal set"}</div>
          }
        </div>
        <div style={{display:"flex",gap:8,flexWrap:"wrap",alignItems:"center"}}>
          <select style={{...S.select,padding:"6px 8px",fontSize:12}} value={ingStore} onChange={e=>setIngStore(e.target.value)} title="Store for items added from this recipe">
            <option value="">Any store</option>
            {stores.map(s=><option key={s}>{s}</option>)}
          </select>
          <button style={{...S.btn("#4CAF50"),padding:"6px 12px",fontSize:12}} onClick={()=>addAllIngsToShop(key)} disabled={detail.ingredients.length===0}>Add All to List</button>
          {onSaveFavorite&&mealName&&<button style={{...S.btn(),padding:"6px 12px",fontSize:12}} onClick={()=>{onSaveFavorite(mealName,detail);setFavSaved(true);setTimeout(()=>setFavSaved(false),2000);}}>{favSaved?"✓ Saved!":"★ Save Favorite"}</button>}
          {onClearMeal&&detailSlot.day&&mealName&&<button style={{...S.btnDanger,padding:"6px 12px",fontSize:12}} onClick={()=>{onClearMeal(detailSlot.day,detailSlot.mt);close();}}>Clear Meal</button>}
          <button style={{...S.btnGhost,padding:"6px 12px",fontSize:12}} onClick={close}>Close</button>
        </div>
      </div>
      <div style={{marginBottom:16}}>
        <div style={S.h2}>Saved Ingredients</div>
        {detail.ingredients.length===0&&<div style={{fontSize:13,color:S.T.sub,marginBottom:8}}>None saved yet.</div>}
        {detail.ingredients.map(ing=>{
          const onList=shopNames.has(ing.name.toLowerCase());
          return(<div key={ing.id} style={{display:"flex",gap:8,padding:"6px 0",borderBottom:`1px solid ${S.T.border}`,alignItems:"center"}}>
            <div style={{flex:1,fontSize:13,color:S.T.text}}>{ing.qty&&ing.qty!=="1"?ing.qty+" ":""}{ing.name}</div>
            <button onClick={()=>addIngToShop(ing)} style={{...S.btn(onList?"#4CAF50":S.T.accent),padding:"3px 10px",fontSize:11,opacity:onList?0.6:1}}>{onList?"On List":"+ List"}</button>
            <button onClick={()=>delIngredient(key,ing.id)} style={S.btnDanger}>X</button>
          </div>);
        })}
        <div style={{marginTop:12}}>
          <div style={{...S.h2,marginBottom:8}}>Add Ingredients</div>
          <table style={{width:"100%",borderCollapse:"collapse"}}>
            <thead><tr style={{borderBottom:`1px solid ${S.T.border}`}}>
              <th style={{...S.label,textAlign:"left",padding:"3px 4px",fontWeight:"normal"}}>Ingredient</th>
              <th style={{...S.label,textAlign:"left",padding:"3px 4px",fontWeight:"normal",width:70}}>Qty</th>
              <th style={{width:26}}></th>
            </tr></thead>
            <tbody>{newIngs.map((row,i)=><tr key={row.id}>
              <td style={{padding:"3px 4px 3px 0"}}><input style={{...S.input,padding:"5px 8px"}} placeholder="e.g. Chicken breast" value={row.name} onChange={e=>updateNewIng(i,"name",e.target.value)}/></td>
              <td style={{padding:"3px 4px"}}><input style={{...S.input,padding:"5px 8px"}} placeholder="1" value={row.qty} onChange={e=>updateNewIng(i,"qty",e.target.value)}/></td>
              <td style={{padding:"3px 0 3px 4px"}}><button onClick={()=>removeNewIngRow(i)} style={{...S.btnDanger,padding:"4px 6px"}}>×</button></td>
            </tr>)}</tbody>
          </table>
          <div style={{display:"flex",gap:8,marginTop:8,justifyContent:"space-between",alignItems:"center"}}>
            <button style={{...S.btnGhost,fontSize:12,padding:"5px 10px"}} onClick={addNewIngRow}>+ Add Row</button>
            <div style={{display:"flex",gap:8,alignItems:"center"}}>
              {readyCount>0&&<span style={{fontSize:11,color:S.T.sub}}>{readyCount} ingredient{readyCount!==1?"s":""} ready</span>}
              <button style={{...S.btn(),padding:"7px 16px",fontSize:12}} onClick={()=>saveNewIngs(key)} disabled={readyCount===0}>Save Ingredients</button>
            </div>
          </div>
        </div>
      </div>
      <div>
        <div style={S.h2}>Recipe / Instructions</div>
        <textarea style={{...S.input,height:160,resize:"vertical",lineHeight:1.5}} placeholder="Type or paste your recipe steps here..." defaultValue={currentRecipe} onBlur={e=>updateDetail(key,{recipe:e.target.value})}/>
        <div style={{fontSize:11,color:S.T.sub,marginTop:4}}>Changes save automatically when you click away.</div>
      </div>
  </ModalOverlay>);
}

// ── MEALS TAB ─────────────────────────────────────────────────────────────────
function MealsTab({mealPlans,setMealPlans,shopList,setShopList,mealSuggestions,setMealSuggestions,shopRequests,setShopRequests,mealDetails,setMealDetails,mealFavs,setMealFavs,shopStaples,setShopStaples,shopSettings,profile,S}){
  // Week navigation: plans are stored per week (keyed by Monday's date), so the
  // family can plan next week and look back at past menus.
  const curWk=weekKeyOf();
  const [wk,setWk]=useState(curWk);
  // Meals had grown into the single most overloaded tab (grid + staples +
  // shopping list + approvals + favorites + a 100-recipe library all on one
  // scrolling page) — split into sub-sections instead.
  const [mealScreen,setMealScreen]=useState("week");
  const mealPlan=normalizeWeek(mealPlans[wk]);
  const isCur=wk===curWk,isNext=wk===weekKeyOffset(curWk,1),isPast=wk<curWk;
  const weekTitle=isCur?"This Week":isNext?"Next Week":isPast?"Past Week":"Week of "+weekLabel(wk).split(" – ")[0];
  const [editCell,setEditCell]=useState(null),[cellVal,setCellVal]=useState("");
  const [showAdd,setShowAdd]=useState(false),[newItem,setNewItem]=useState({name:"",qty:"1",category:"Grocery",store:"",notes:"",price:""});
  const [addMode,setAddMode]=useState("single");
  const cats=shopSettings?.categories||SHOP_CATS;
  const stores=shopSettings?.stores||SHOP_STORES;
  const blankRow=()=>({id:Date.now()+Math.random(),name:"",qty:"1",category:cats[0]||"Grocery",store:"",price:""});
  const [bulkRows,setBulkRows]=useState([blankRow(),blankRow(),blankRow(),blankRow(),blankRow()]);
  const updateRow=(i,field,val)=>setBulkRows(rows=>rows.map((r,ri)=>ri===i?{...r,[field]:val}:r));
  const addRow=()=>setBulkRows(rows=>[...rows,blankRow()]);
  const removeRow=i=>setBulkRows(rows=>rows.filter((_,ri)=>ri!==i));
  const addBulk=()=>{
    const valid=bulkRows.filter(r=>r.name.trim());
    if(!valid.length)return;
    saveShop([...shopList,...valid.map(r=>({...r,name:r.name.trim(),price:+r.price||0,id:Date.now()+Math.random(),addedBy:"Parents",checked:false,notes:""}))]);
    setBulkRows([blankRow(),blankRow(),blankRow(),blankRow(),blankRow()]);
    setShowAdd(false);
  };
  const [filterCat,setFilterCat]=useState("All");
  const [filterStore,setFilterStore]=useState("All");
  const [detailSlot,setDetailSlot]=useState(null);
  const saveWeek=(wkKey,weekPlan)=>{const u={...mealPlans,[wkKey]:weekPlan};setMealPlans(u);store.save("fp2:mealPlans",u);};
  const saveMeals=u=>saveWeek(wk,u);
  const saveShop=u=>{setShopList(u);store.save("fp2:shopList",u);};
  // Favorites: reusable meals with their ingredients/recipe attached.
  const favs=mealFavs||[];
  const saveFavs=u=>{setMealFavs(u);store.save("fp2:mealFavs",u);};
  const saveFavorite=(name,detail)=>saveFavs([...favs.filter(x=>x.name.toLowerCase()!==name.toLowerCase()),{id:Date.now(),name,ingredients:detail?.ingredients||[],recipe:detail?.recipe||""}]);
  const [favTarget,setFavTarget]=useState({day:"Monday",mt:"Dinner"});
  const [copyConfirm,setCopyConfirm]=useState(false);
  const [showFavs,setShowFavs]=useState(false);
  const [showRecipeLibrary,setShowRecipeLibrary]=useState(false);
  const placeFav=f=>{
    saveMeals({...mealPlan,[favTarget.day]:{...mealPlan[favTarget.day],[favTarget.mt]:f.name}});
    if((f.ingredients&&f.ingredients.length)||f.recipe)saveDetails({...mealDetails,[wk+"__"+favTarget.day+"__"+favTarget.mt]:{ingredients:f.ingredients||[],recipe:f.recipe||""}});
  };
  // "Surprise me" — fill one empty slot with a random favorite, ingredients and all.
  const surpriseSlot=(day,mt)=>{
    if(favs.length===0)return;
    const f=favs[Math.floor(Math.random()*favs.length)];
    saveMeals({...mealPlan,[day]:{...mealPlan[day],[mt]:f.name}});
    if((f.ingredients&&f.ingredients.length)||f.recipe)saveDetails({...mealDetails,[wk+"__"+day+"__"+mt]:{ingredients:f.ingredients||[],recipe:f.recipe||""}});
  };
  const copyLastWeek=()=>{saveWeek(wk,normalizeWeek(mealPlans[weekKeyOffset(wk,-1)]));setCopyConfirm(false);};
  // Staples: things bought every week (milk, eggs...) that can be added with one tap.
  const staples=shopStaples||[];
  const saveStaples=u=>{setShopStaples(u);store.save("fp2:shopStaples",u);};
  const [newStaple,setNewStaple]=useState({name:"",category:cats[0]||"Grocery",store:""});
  const onStapleList=name=>shopList.some(i=>!i.checked&&i.name.toLowerCase()===name.toLowerCase());
  const addStaple=()=>{
    if(!newStaple.name.trim())return;
    saveStaples([...staples,{id:Date.now(),name:newStaple.name.trim(),category:newStaple.category,store:newStaple.store}]);
    setNewStaple({name:"",category:cats[0]||"Grocery",store:""});
  };
  const removeStaple=id=>saveStaples(staples.filter(s=>s.id!==id));
  const addStapleToList=s=>{
    if(onStapleList(s.name))return;
    saveShop([...shopList,{id:Date.now()+Math.random(),name:s.name,qty:"1",category:s.category,store:s.store||"",addedBy:"Staples",checked:false,notes:""}]);
  };
  const addAllStaples=()=>{
    const toAdd=staples.filter(s=>!onStapleList(s.name));
    if(!toAdd.length)return;
    saveShop([...shopList,...toAdd.map(s=>({id:Date.now()+Math.random(),name:s.name,qty:"1",category:s.category,store:s.store||"",addedBy:"Staples",checked:false,notes:""}))]);
  };
  const saveSugg=u=>{setMealSuggestions(u);store.save("fp2:mealSuggestions",u);};
  const saveReqs=u=>{setShopRequests(u);store.save("fp2:shopRequests",u);};
  const saveDetails=u=>{setMealDetails(u);store.save("fp2:mealDetails",u);};
  const saveCell=()=>{if(!editCell)return;saveMeals({...mealPlan,[editCell.day]:{...mealPlan[editCell.day],[editCell.mt]:cellVal}});setEditCell(null);setCellVal("");};
  const clearCell=(day,mt)=>{saveMeals({...mealPlan,[day]:{...mealPlan[day],[mt]:""}});};
  // Rename and/or move a meal to a new calendar date (and optionally meal type) in
  // one step, used by the "Change Date" picker in the detail modal. A date outside
  // the currently viewed week moves the meal into that week's plan and switches the
  // grid over to it. If the destination slot is already occupied, swap the two
  // meals instead of silently overwriting so nothing gets lost; recipe/ingredient
  // details travel along with whichever slot they belong to.
  const moveMealToDate=(day,mt,newName,targetDateISO,targetMt)=>{
    if(!targetDateISO)return;
    const targetDateObj=new Date(targetDateISO+"T12:00:00");
    const targetDay=DAYS[targetDateObj.getDay()===0?6:targetDateObj.getDay()-1];
    const targetWk=weekKeyOf(targetDateObj);
    const sameWeek=targetWk===wk;
    if(sameWeek&&targetDay===day&&targetMt===mt){
      saveMeals({...mealPlan,[day]:{...mealPlan[day],[mt]:newName}});
      setDetailSlot({day,mt,key:slotKey(day,mt)});
      return;
    }
    const targetWeekPlan=sameWeek?mealPlan:normalizeWeek(mealPlans[targetWk]);
    const destVal=targetWeekPlan[targetDay]?.[targetMt]||"";
    if(destVal&&!window.confirm(`${targetDay} ${targetMt} (${targetDateObj.toLocaleDateString("en-US",{month:"short",day:"numeric"})}) already has "${destVal}". Swap the two meals?`))return;
    if(sameWeek){
      let updatedPlan={...mealPlan};
      if(day===targetDay){
        updatedPlan[day]={...mealPlan[day],[mt]:destVal,[targetMt]:newName};
      }else{
        updatedPlan[day]={...mealPlan[day],[mt]:destVal};
        updatedPlan[targetDay]={...mealPlan[targetDay],[targetMt]:newName};
      }
      saveMeals(updatedPlan);
    }else{
      const u={...mealPlans,
        [wk]:{...mealPlan,[day]:{...mealPlan[day],[mt]:destVal}},
        [targetWk]:{...targetWeekPlan,[targetDay]:{...targetWeekPlan[targetDay],[targetMt]:newName}},
      };
      setMealPlans(u);store.save("fp2:mealPlans",u);
    }
    const oldKey=detailKeyFor(wk,day,mt),destKey=detailKeyFor(targetWk,targetDay,targetMt),newKey=targetWk+"__"+targetDay+"__"+targetMt,backKey=wk+"__"+day+"__"+mt;
    const oldDetail=mealDetails[oldKey],destDetail=mealDetails[destKey];
    const updatedDetails={...mealDetails};
    delete updatedDetails[oldKey];
    if(destKey!==oldKey)delete updatedDetails[destKey];
    if(oldDetail)updatedDetails[newKey]=oldDetail;else delete updatedDetails[newKey];
    if(destDetail)updatedDetails[backKey]=destDetail;else delete updatedDetails[backKey];
    saveDetails(updatedDetails);
    setDetailSlot({day:targetDay,mt:targetMt,key:newKey});
    if(!sameWeek)setWk(targetWk);
  };
  const addItem=()=>{if(!newItem.name)return;saveShop([...shopList,{...newItem,price:+newItem.price||0,id:Date.now(),addedBy:"Parents",checked:false}]);setNewItem({name:"",qty:"1",category:"Grocery",store:"",notes:"",price:""});setShowAdd(false);};
  const toggleItem=id=>saveShop(shopList.map(i=>i.id===id?{...i,checked:!i.checked}:i));
  const delItem=id=>saveShop(shopList.filter(i=>i.id!==id));
  const approveSugg=id=>{
    const s=mealSuggestions.find(x=>x.id===id);
    if(!s)return;
    // Suggestions from Parker/Ryder use dayPreference (a day name → this week).
    // Suggestions from Bradyn use suggestDate (an actual date → its own week).
    let targetDay=s.dayPreference&&s.dayPreference!=="Any day"?s.dayPreference:null;
    let targetWk=curWk;
    if(!targetDay&&s.suggestDate){
      const d=new Date(s.suggestDate+"T12:00:00");
      targetDay=DAYS[d.getDay()===0?6:d.getDay()-1];
      targetWk=weekKeyOf(d);
    }
    // A day name that has already gone by means next week; with no day at all,
    // take the first open slot from today on.
    const ti=DAYS.indexOf(todayName());
    if(targetDay&&!s.suggestDate&&DAYS.indexOf(targetDay)<ti)targetWk=weekKeyOffset(curWk,1);
    if(!targetDay){
      const open=[curWk,weekKeyOffset(curWk,1)].flatMap((w,n)=>DAYS.slice(n?0:ti).map(d=>[w,d])).find(([w,d])=>!normalizeWeek(mealPlans[w])[d][s.mealType]);
      if(open)[targetWk,targetDay]=open;
    }
    if(!targetDay)return;
    {
      const plan=normalizeWeek(mealPlans[targetWk]);
      const cur=plan[targetDay][s.mealType];
      if(cur&&cur!==s.meal&&!window.confirm(`${targetDay} ${s.mealType} already has "${cur}". Replace it with "${s.meal}"?`))return;
      saveWeek(targetWk,{...plan,[targetDay]:{...plan[targetDay],[s.mealType]:s.meal}});
      // Carry over any ingredients/recipe the kid attached to their suggestion onto the real grid slot
      const suggKey="sugg_"+s.id;
      const suggDetail=mealDetails[suggKey];
      if(suggDetail&&(suggDetail.ingredients?.length>0||suggDetail.recipe?.trim())){
        const gridKey=targetWk+"__"+targetDay+"__"+s.mealType;
        saveDetails({...mealDetails,[gridKey]:suggDetail});
      }
    }
    saveSugg(mealSuggestions.map(x=>x.id===id?{...x,status:"approved"}:x));
  };
  const declineSugg=id=>saveSugg(mealSuggestions.map(s=>s.id===id?{...s,status:"declined"}:s));
  const approveReq=id=>{const r=shopRequests.find(x=>x.id===id);if(r){saveShop([...shopList,{id:Date.now(),name:r.item,qty:r.qty||"1",category:"Grocery",addedBy:r.kidName,checked:false,notes:r.notes||""}]);saveReqs(shopRequests.map(x=>x.id===id?{...x,status:"added"}:x));}};
  const declineReq=id=>saveReqs(shopRequests.map(r=>r.id===id?{...r,status:"declined"}:r));
  const pendS=mealSuggestions.filter(s=>s.status==="pending"),pendR=shopRequests.filter(r=>r.status==="pending");
  const unchecked=shopList.filter(i=>!i.checked),checked=shopList.filter(i=>i.checked);
  const listEstTotal=unchecked.reduce((s,i)=>s+(+i.price||0),0);
  const filteredItems=unchecked.filter(i=>(filterStore==="All"||i.store===filterStore)&&(filterCat==="All"||i.category===filterCat));
  const groupedByStore=filterStore==="All"
    ?[...new Set(filteredItems.map(i=>i.store||"No Store"))].reduce((acc,s)=>{const items=filteredItems.filter(i=>(i.store||"No Store")===s);if(items.length>0)acc[s]=items;return acc;},{})
    :{[filterStore]:filteredItems};
  const groupedUnchecked=Object.fromEntries(Object.entries(groupedByStore).map(([s,items])=>[s,[...new Set([...cats,...items.map(i=>i.category)])].reduce((acc,cat)=>{const ci=items.filter(i=>i.category===cat);if(ci.length>0)acc[cat]=ci;return acc;},{})]));
  // Recipe/ingredient details are stored per week. Recipes saved before dated
  // weeks existed used day-only keys — keep using those until a weeked one exists.
  const detailKeyFor=(weekKey,day,mt)=>{const wkKey=weekKey+"__"+day+"__"+mt;if(mealDetails[wkKey])return wkKey;const legacy=day+"__"+mt;return mealDetails[legacy]?legacy:wkKey;};
  const slotKey=(day,mt)=>detailKeyFor(wk,day,mt);
  const hasDetail=(day,mt)=>{const d=mealDetails[slotKey(day,mt)];return d&&(d.ingredients?.length>0||d.recipe?.trim());};
  // Every ingredient saved against a planned meal this week, minus anything
  // already unchecked on the shopping list — so "Add This Week's Ingredients"
  // doesn't require opening each meal's modal one at a time.
  const weekIngredientsToAdd=(()=>{
    const seen=new Set(shopList.filter(i=>!i.checked).map(i=>i.name.toLowerCase()));
    const result=[];
    DAYS.forEach(day=>MEAL_TYPES.forEach(mt=>{
      if(!mealPlan[day]?.[mt])return;
      (mealDetails[slotKey(day,mt)]?.ingredients||[]).forEach(ing=>{
        const nl=ing.name.toLowerCase();
        if(seen.has(nl))return;
        seen.add(nl);result.push(ing);
      });
    }));
    return result;
  })();
  const addWeekIngredientsToShop=()=>{
    if(weekIngredientsToAdd.length===0)return;
    saveShop([...shopList,...weekIngredientsToAdd.map(ing=>({id:Date.now()+Math.random(),name:ing.name,qty:ing.qty||"1",category:"Grocery",store:"",addedBy:"Meal Plan",checked:false,notes:""}))]);
  };
  return(<>
    <MealDetailModal detailSlot={detailSlot} setDetailSlot={setDetailSlot} mealPlan={mealPlan} mealDetails={mealDetails} wk={wk} shopList={shopList} saveDetails={saveDetails} saveShop={saveShop} onClearMeal={clearCell} onSaveFavorite={saveFavorite} onMoveMeal={moveMealToDate} shopSettings={shopSettings} S={S}/>
    {showRecipeLibrary&&<RecipeLibraryPanel mealFavs={mealFavs} setMealFavs={setMealFavs} S={S} onClose={()=>setShowRecipeLibrary(false)}/>}
    <div style={{display:"flex",gap:6,flexWrap:"wrap",marginBottom:16}}>
      {[{id:"week",label:"This Week",icon:"📅"},{id:"shopping",label:"Shopping",icon:"🛒"},{id:"favorites",label:"Favorites & Recipes",icon:"★"}].map(sec=><button key={sec.id} onClick={()=>setMealScreen(sec.id)} style={{padding:"7px 14px",borderRadius:8,fontSize:12,cursor:"pointer",fontFamily:"Georgia,serif",background:mealScreen===sec.id?GOLD+"22":"transparent",border:`1px solid ${mealScreen===sec.id?GOLD:S.T.border}`,color:mealScreen===sec.id?GOLD:S.T.sub,fontWeight:mealScreen===sec.id?"bold":"normal"}}>{sec.icon} {sec.label}{sec.id==="week"&&(pendS.length+pendR.length)>0?` (${pendS.length+pendR.length})`:""}</button>)}
    </div>
    {mealScreen==="week"&&<>
    {(pendS.length>0||pendR.length>0)&&<div style={{...S.alert(GOLD),marginBottom:14}}><span style={{color:GOLD,fontWeight:"bold"}}>★ {pendS.length+pendR.length} pending request{pendS.length+pendR.length!==1?"s":""} from the kids — </span><span style={{color:S.T.sub,fontSize:13}}>review below</span></div>}
    <div style={S.card}>
      <div style={{...S.row,flexWrap:"wrap",gap:8,marginBottom:10}}>
        <div style={{display:"flex",gap:8,alignItems:"center"}}>
          <button style={{...S.btnGhost,padding:"7px 14px",fontSize:15,lineHeight:1}} onClick={()=>setWk(weekKeyOffset(wk,-1))}>‹</button>
          <div style={{textAlign:"center",minWidth:130}}>
            <div style={{fontSize:15,color:isPast?S.T.sub:S.T.accent,fontWeight:"bold"}}>{weekTitle}</div>
            <div style={{fontSize:11,color:S.T.sub,fontFamily:"monospace"}}>{weekLabel(wk)}</div>
          </div>
          <button style={{...S.btnGhost,padding:"7px 14px",fontSize:15,lineHeight:1}} onClick={()=>setWk(weekKeyOffset(wk,1))}>›</button>
          {!isCur&&<button style={{...S.btnGhost,padding:"7px 12px",fontSize:12}} onClick={()=>setWk(curWk)}>Back to Today</button>}
        </div>
        <button style={{...S.btn("#4CAF50"),padding:"7px 14px",fontSize:12}} onClick={addWeekIngredientsToShop} disabled={weekIngredientsToAdd.length===0}>🛒 Add This Week's Ingredients{weekIngredientsToAdd.length>0?` (${weekIngredientsToAdd.length})`:""}</button>
        <div style={{fontSize:11,color:S.T.sub}}>{isPast?"Browsing past menus — edits still save":"Click a meal name to add ingredients or a recipe"}</div>
      </div>
      <div style={{overflowX:"auto"}}><table style={{width:"100%",borderCollapse:"collapse",minWidth:620}}>
        <thead><tr><th style={{width:90,padding:"8px 8px",textAlign:"left",color:S.T.sub,fontSize:11,fontFamily:"monospace",borderBottom:`1px solid ${S.T.border}`}}></th>{DAYS.map((d,di)=>{const isToday=isCur&&d===todayName();return(<th key={d} style={{padding:"6px 4px",textAlign:"center",borderBottom:`1px solid ${S.T.border}`,fontFamily:"Georgia,serif",fontWeight:"normal",minWidth:80,background:isToday?GOLD+"14":"transparent"}}><div style={{fontSize:9,color:isToday?GOLD:S.T.sub,fontFamily:"monospace",letterSpacing:"0.1em"}}>{d.slice(0,3).toUpperCase()}</div><div style={{fontSize:12,color:isToday?GOLD:S.T.text,fontWeight:isToday?"bold":"normal"}}>{dateOfWeekDay(wk,di).toLocaleDateString("en-US",{month:"numeric",day:"numeric"})}</div></th>);})}</tr></thead>
        <tbody>{MEAL_TYPES.map(mt=><tr key={mt}><td style={{padding:"6px 8px",fontSize:10,color:S.T.sub,fontFamily:"monospace",borderRight:`1px solid ${S.T.border}`,whiteSpace:"nowrap",minWidth:90}}>{mt==="Breakfast"?"🌅":mt==="Lunch"?"☀️":"🌙"} {mt}</td>{DAYS.map(day=>{const val=mealPlan[day]?.[mt]||"",isEdit=editCell?.day===day&&editCell?.mt===mt,hasDet=hasDetail(day,mt);return(<td key={day} style={{padding:3,borderBottom:`1px solid #1a1a0f`,verticalAlign:"top"}}>
          {isEdit
            ?<div><input autoFocus style={{...S.input,fontSize:12,padding:"5px 7px"}} value={cellVal} onChange={e=>setCellVal(e.target.value)} onKeyDown={e=>{if(e.key==="Enter")saveCell();if(e.key==="Escape"){setEditCell(null);setCellVal("");}}}/><div style={{display:"flex",gap:4,marginTop:3}}><button style={{...S.btn(),padding:"3px 8px",fontSize:11}} onClick={saveCell}>OK</button><button style={{...S.btnGhost,padding:"3px 8px",fontSize:11}} onClick={()=>{setEditCell(null);setCellVal("");}}>X</button></div></div>
            :<div style={{minHeight:38,padding:"5px 6px",borderRadius:5}}>
              {val
                ?<div>
                  <div onClick={()=>setDetailSlot({day,mt,key:slotKey(day,mt)})} style={{fontSize:11,color:S.T.text,cursor:"pointer",marginBottom:2,textDecoration:"underline",textDecorationStyle:"dotted"}}>{val}</div>
                  <div style={{display:"flex",gap:2,alignItems:"center"}}>
                    {hasDet&&<span style={{fontSize:9,color:"#4CAF50",fontFamily:"monospace"}}>📋</span>}
                    <span onClick={()=>{setEditCell({day,mt});setCellVal(val);}} style={{fontSize:12,color:S.T.sub,cursor:"pointer",padding:"5px 6px",lineHeight:1}}>✏ edit</span>
                    <span onClick={()=>clearCell(day,mt)} style={{fontSize:12,color:"#f44336",cursor:"pointer",padding:"5px 6px",lineHeight:1}}>✕ del</span>
                  </div>
                </div>
                :<div style={{display:"flex",gap:2,justifyContent:"center",alignItems:"center",paddingTop:2}}>
                  <span onClick={()=>{setEditCell({day,mt});setCellVal("");}} style={{cursor:"pointer",color:"#5a5a3a",fontSize:22,padding:"6px 12px",lineHeight:1}} title="Add meal">+</span>
                  {favs.length>0&&<span onClick={()=>surpriseSlot(day,mt)} style={{cursor:"pointer",fontSize:18,opacity:0.7,padding:"6px 10px",lineHeight:1}} title="Surprise me — random favorite">🎲</span>}
                </div>
              }
            </div>
          }
        </td>);})}</tr>)}</tbody>
      </table></div>
    </div>
    {pendS.length>0&&<div style={S.card}><div style={S.h2}>Meal Suggestions from Kids</div>{pendS.map(s=><ApprovalRow key={s.id} S={S} title={<div style={{fontSize:14,color:S.T.text,fontWeight:"bold"}}>{s.meal}</div>} subtitle={`${s.kidName} — ${s.suggestDate?new Date(s.suggestDate+"T12:00:00").toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"}):s.dayPreference} ${s.mealType}${s.notes?" — "+s.notes:""}`} approveLabel="Add" onApprove={()=>approveSugg(s.id)} onReject={()=>declineSugg(s.id)}/>)}</div>}
    {pendR.length>0&&<div style={S.card}><div style={S.h2}>Shopping Requests from Kids</div>{pendR.map(r=><ApprovalRow key={r.id} S={S} title={<div style={{fontSize:14,color:S.T.text,fontWeight:"bold"}}>{r.qty&&r.qty!=="1"?r.qty+"x ":""}{r.item}</div>} subtitle={`${r.kidName}${r.notes?" — "+r.notes:""}`} approveLabel="Add" onApprove={()=>approveReq(r.id)} onReject={()=>declineReq(r.id)}/>)}</div>}
    {pendS.length===0&&pendR.length===0&&<div style={{...S.card,textAlign:"center",padding:28,color:S.T.sub}}><div style={{fontSize:22,marginBottom:6}}>All clear!</div><div style={{fontSize:13}}>No pending requests from the kids.</div></div>}
    </>}
    {mealScreen==="shopping"&&<>
    <SavedListCard icon="⭐" title="Shopping Staples" S={S}
      headerExtra={staples.length>0&&<button style={{...S.btn("#4CAF50"),padding:"5px 12px",fontSize:12}} onClick={addAllStaples}>+ Add All to List</button>}
      emptyText="No staples saved yet — add the things you buy every week (milk, eggs, bread...) so you can add them all to the list with one tap."
      items={[...staples].sort((a,b)=>a.name.localeCompare(b.name))}
      renderItem={s=>{
        const onList=onStapleList(s.name);
        return <QuickAddChip key={s.id} S={S} label={s.name} sublabel={`${s.category}${s.store?" · "+s.store:""}`} actionLabel={onList?"On List":"+ Add"} actionColor={onList?"#4CAF50":S.T.accent} actionDisabled={onList} onAction={()=>addStapleToList(s)} onRemove={()=>removeStaple(s.id)}/>;
      }}>
      <div style={{display:"flex",gap:8,marginBottom:10,flexWrap:"wrap"}}>
        <input style={{...S.input,flex:1,minWidth:120}} placeholder="e.g. Milk" value={newStaple.name} onChange={e=>setNewStaple({...newStaple,name:e.target.value})} onKeyDown={e=>e.key==="Enter"&&addStaple()}/>
        <select style={{...S.select,width:130}} value={newStaple.category} onChange={e=>setNewStaple({...newStaple,category:e.target.value})}>{cats.map(c=><option key={c}>{c}</option>)}</select>
        <select style={{...S.select,width:130}} value={newStaple.store} onChange={e=>setNewStaple({...newStaple,store:e.target.value})}><option value="">Any store</option>{stores.map(s=><option key={s}>{s}</option>)}</select>
        <button style={S.btn()} onClick={addStaple}>+ Save Staple</button>
      </div>
    </SavedListCard>
      <div style={S.card}>
        <div style={{...S.h2,...S.row,flexWrap:"wrap",gap:8}}>
          <span>Shopping List</span>
          <div style={{display:"flex",gap:6}}>
            {showAdd&&<div style={{display:"flex",gap:4,background:S.T.bg,borderRadius:8,padding:3}}>
              <button onClick={()=>setAddMode("single")} style={{padding:"4px 10px",borderRadius:6,border:"none",cursor:"pointer",fontSize:11,fontFamily:"Georgia,serif",background:addMode==="single"?GOLD:"transparent",color:addMode==="single"?"#0d0d08":S.T.sub}}>Single</button>
              <button onClick={()=>setAddMode("bulk")} style={{padding:"4px 10px",borderRadius:6,border:"none",cursor:"pointer",fontSize:11,fontFamily:"Georgia,serif",background:addMode==="bulk"?GOLD:"transparent",color:addMode==="bulk"?"#0d0d08":S.T.sub}}>Bulk</button>
            </div>}
            <button style={S.btn()} onClick={()=>{setShowAdd(!showAdd);setBulkRows([blankRow(),blankRow(),blankRow(),blankRow(),blankRow()])}}>{showAdd?"Cancel":"Add Item"}</button>
          </div>
        </div>
        {listEstTotal>0&&<div style={{fontSize:12,color:S.T.sub,marginBottom:10}}>Est. total: <strong style={{color:S.T.text}}>{fmt(listEstTotal)}</strong></div>}
        {showAdd&&addMode==="single"&&<div style={{marginBottom:14,padding:12,background:S.T.bg,borderRadius:8}}>
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(120px,1fr))",gap:8,marginBottom:8}}>
            <div><div style={S.label}>Item</div><input style={S.input} placeholder="e.g. Milk" value={newItem.name} onChange={e=>setNewItem({...newItem,name:e.target.value})}/></div>
            <div><div style={S.label}>Qty</div><input style={S.input} value={newItem.qty} onChange={e=>setNewItem({...newItem,qty:e.target.value})}/></div>
            <div><div style={S.label}>Category</div><select style={S.select} value={newItem.category} onChange={e=>setNewItem({...newItem,category:e.target.value})}>{cats.map(c=><option key={c}>{c}</option>)}</select></div>
            <div><div style={S.label}>Store</div><select style={S.select} value={newItem.store} onChange={e=>setNewItem({...newItem,store:e.target.value})}><option value="">Any store</option>{stores.map(s=><option key={s}>{s}</option>)}</select></div>
            <div><div style={S.label}>Est. Price (optional)</div><input style={S.input} type="number" placeholder="0.00" value={newItem.price} onChange={e=>setNewItem({...newItem,price:e.target.value})}/></div>
          </div>
          <div style={{display:"flex",gap:8}}><input style={{...S.input,flex:1}} placeholder="Notes" value={newItem.notes} onChange={e=>setNewItem({...newItem,notes:e.target.value})}/><button style={S.btn()} onClick={addItem}>Add</button></div>
        </div>}
        {showAdd&&addMode==="bulk"&&<div style={{marginBottom:14,padding:12,background:S.T.bg,borderRadius:8}}>
          <div style={{overflowX:"auto"}}>
            <table style={{width:"100%",borderCollapse:"collapse",minWidth:420}}>
              <thead><tr style={{borderBottom:`1px solid ${S.T.border}`}}><th style={{...S.label,textAlign:"left",padding:"4px 6px",fontWeight:"normal"}}>Item *</th><th style={{...S.label,textAlign:"left",padding:"4px 6px",fontWeight:"normal",width:60}}>Qty</th><th style={{...S.label,textAlign:"left",padding:"4px 6px",fontWeight:"normal",width:120}}>Category</th><th style={{...S.label,textAlign:"left",padding:"4px 6px",fontWeight:"normal",width:120}}>Store</th><th style={{...S.label,textAlign:"left",padding:"4px 6px",fontWeight:"normal",width:80}}>Price</th><th style={{width:28}}></th></tr></thead>
              <tbody>
                {bulkRows.map((row,i)=><tr key={row.id}>
                  <td style={{padding:"4px 4px 4px 0"}}><input style={{...S.input,padding:"6px 8px"}} placeholder="Item name" value={row.name} onChange={e=>updateRow(i,"name",e.target.value)}/></td>
                  <td style={{padding:"4px 4px"}}><input style={{...S.input,padding:"6px 8px"}} value={row.qty} onChange={e=>updateRow(i,"qty",e.target.value)}/></td>
                  <td style={{padding:"4px 4px"}}><select style={{...S.select,padding:"6px 8px"}} value={row.category} onChange={e=>updateRow(i,"category",e.target.value)}>{cats.map(c=><option key={c}>{c}</option>)}</select></td>
                  <td style={{padding:"4px 4px"}}><select style={{...S.select,padding:"6px 8px"}} value={row.store} onChange={e=>updateRow(i,"store",e.target.value)}><option value="">Any</option>{stores.map(s=><option key={s}>{s}</option>)}</select></td>
                  <td style={{padding:"4px 4px"}}><input style={{...S.input,padding:"6px 8px"}} type="number" placeholder="0.00" value={row.price} onChange={e=>updateRow(i,"price",e.target.value)}/></td>
                  <td style={{padding:"4px 0 4px 4px"}}><button onClick={()=>removeRow(i)} style={{...S.btnDanger,padding:"5px 7px"}}>×</button></td>
                </tr>)}
              </tbody>
            </table>
          </div>
          <div style={{display:"flex",gap:8,marginTop:10,justifyContent:"space-between",alignItems:"center"}}>
            <button style={{...S.btnGhost,fontSize:12,padding:"6px 12px"}} onClick={addRow}>+ Add Row</button>
            <div style={{display:"flex",gap:8}}>
              <div style={{fontSize:11,color:S.T.sub,alignSelf:"center"}}>{bulkRows.filter(r=>r.name.trim()).length} item{bulkRows.filter(r=>r.name.trim()).length!==1?"s":""} ready</div>
              <button style={{...S.btn("#4CAF50"),padding:"8px 18px"}} onClick={addBulk}>Add All to List</button>
            </div>
          </div>
        </div>}
        <div style={{marginBottom:8}}>
          <div style={{...S.label,marginBottom:4}}>Filter by Store</div>
          <div style={{display:"flex",gap:5,flexWrap:"wrap",marginBottom:6}}>
            {["All",...stores].map(s=><button key={s} onClick={()=>setFilterStore(s)} style={{padding:"2px 8px",borderRadius:8,fontSize:10,cursor:"pointer",fontFamily:"Georgia,serif",background:filterStore===s?"#2196F333":"transparent",border:`1px solid ${filterStore===s?"#2196F3":S.T.border}`,color:filterStore===s?"#2196F3":S.T.sub}}>{s}</button>)}
          </div>
          <div style={{...S.label,marginBottom:4}}>Filter by Category</div>
          <div style={{display:"flex",gap:5,flexWrap:"wrap"}}>
            {["All",...cats].map(c=><button key={c} onClick={()=>setFilterCat(c)} style={{padding:"2px 8px",borderRadius:8,fontSize:10,cursor:"pointer",fontFamily:"Georgia,serif",background:filterCat===c?GOLD+"33":"transparent",border:`1px solid ${filterCat===c?GOLD:S.T.border}`,color:filterCat===c?GOLD:S.T.sub}}>{c}</button>)}
          </div>
        </div>
        {unchecked.length===0&&checked.length===0&&<div style={{color:S.T.sub,fontSize:13,padding:"10px 0",textAlign:"center"}}>List is empty.</div>}
        {Object.entries(groupedUnchecked).map(([storeName,catGroups])=><div key={storeName} style={{marginBottom:12}}>
          <div style={{fontSize:12,color:"#2196F3",fontWeight:"bold",fontFamily:"monospace",letterSpacing:"0.1em",padding:"6px 0 4px",borderBottom:`2px solid #2196F333`,marginBottom:6}}>🛒 {storeName}</div>
          {Object.entries(catGroups).map(([cat,items])=>items.length>0&&<div key={cat}><div style={{...S.label,marginTop:6,marginBottom:3,fontSize:10}}>{cat}</div>{items.map(item=><div key={item.id} style={{display:"flex",gap:8,padding:"5px 0",borderBottom:`1px solid #1a1a0f`,alignItems:"center"}}><div onClick={()=>toggleItem(item.id)} style={{width:17,height:17,borderRadius:3,border:`2px solid ${S.T.border}`,cursor:"pointer",flexShrink:0}}/><div style={{flex:1}}><div style={{fontSize:13,color:S.T.text}}>{item.qty&&item.qty!=="1"?item.qty+"x ":""}{item.name}{item.price>0&&<span style={{color:S.T.sub}}> · {fmt(item.price)}</span>}</div>{(item.addedBy&&item.addedBy!=="Parents"||item.notes)?<div style={{fontSize:10,color:S.T.sub}}>{item.addedBy&&item.addedBy!=="Parents"?item.addedBy:""}{item.notes?" — "+item.notes:""}</div>:null}</div><button style={S.btnDanger} onClick={()=>delItem(item.id)}>X</button></div>)}</div>)}
        </div>)}
        {checked.length>0&&<div style={{marginTop:8}}><div style={{...S.label,marginBottom:4}}>DONE</div>{checked.map(item=><div key={item.id} style={{display:"flex",gap:8,padding:"4px 0",alignItems:"center",opacity:0.45}}><div onClick={()=>toggleItem(item.id)} style={{width:17,height:17,borderRadius:3,border:"2px solid #4CAF50",background:"#4CAF50",cursor:"pointer",flexShrink:0,display:"flex",alignItems:"center",justifyContent:"center",color:"#0d0d08",fontSize:10,fontWeight:"bold"}}>✓</div><span style={{fontSize:12,color:S.T.sub,textDecoration:"line-through",flex:1}}>{item.name}</span><button style={S.btnDanger} onClick={()=>delItem(item.id)}>X</button></div>)}<button style={{...S.btnGhost,marginTop:6,fontSize:11}} onClick={()=>saveShop(shopList.filter(i=>!i.checked))}>Clear Done</button></div>}
      </div>
    </>}
    {mealScreen==="favorites"&&<>
    <SavedListCard icon="★" title="Meal Favorites" count={favs.length} S={S} collapsed={!showFavs}
      headerExtra={<div style={{display:"flex",gap:6}}>
        <button style={{...S.btnGhost,fontSize:12}} onClick={()=>setShowRecipeLibrary(true)}>📖 Browse Recipe Library</button>
        <button style={{...S.btnGhost,fontSize:12}} onClick={()=>setShowFavs(!showFavs)}>{showFavs?"▲ Hide":"▼ Show"}</button>
      </div>}
      emptyText={<>No favorites yet — open any meal on the grid and tap <strong style={{color:S.T.text}}>★ Save Favorite</strong>, or browse the Recipe Library above.</>}
      items={[...favs].sort((a,b)=>a.name.localeCompare(b.name))}
      renderItem={f=><QuickAddChip key={f.id} S={S} label={f.name} sublabel={(f.ingredients?.length>0||f.recipe)?`${f.ingredients?.length||0} ingredients${f.recipe?" · recipe":""}`:null} actionLabel="+ Add" onAction={()=>placeFav(f)} onRemove={()=>saveFavs(favs.filter(x=>x.id!==f.id))}/>}>
      <div style={{display:"flex",justifyContent:"flex-end",marginBottom:10}}>
        {copyConfirm
          ?<div style={{display:"flex",gap:6}}><button style={{...S.btn("#FF9800"),padding:"5px 12px",fontSize:12}} onClick={copyLastWeek}>Yes, overwrite {weekTitle.toLowerCase()}</button><button style={{...S.btnGhost,padding:"5px 10px",fontSize:12}} onClick={()=>setCopyConfirm(false)}>Cancel</button></div>
          :<button style={{...S.btnGhost,fontSize:12}} onClick={()=>setCopyConfirm(true)}>⟳ Copy Last Week's Menu</button>}
      </div>
      {favs.length>0&&<div style={{display:"flex",gap:8,alignItems:"center",flexWrap:"wrap",marginBottom:10}}>
        <span style={{fontSize:12,color:S.T.sub}}>Add to:</span>
        <select style={{...S.select,width:130}} value={favTarget.day} onChange={e=>setFavTarget({...favTarget,day:e.target.value})}>{DAYS.map(d=><option key={d}>{d}</option>)}</select>
        <select style={{...S.select,width:120}} value={favTarget.mt} onChange={e=>setFavTarget({...favTarget,mt:e.target.value})}>{MEAL_TYPES.map(m=><option key={m}>{m}</option>)}</select>
        <span style={{fontSize:11,color:S.T.sub}}>({weekTitle.toLowerCase()})</span>
      </div>}
    </SavedListCard>
    </>}
  </>);
}

// ── BRADYN LEDGER (Brad <-> Bradyn private tracking, not part of shared Expenses) ─
function BradynLedger({ledger,setLedger,currentUser,S}){
  const isParent=currentUser==="brad";
  const [showAdd,setShowAdd]=useState(false);
  const [showHistory,setShowHistory]=useState(false);
  const [form,setForm]=useState({name:"",type:"recurring",defaultAmount:"",paymentsRemaining:"",dueDate:"",notes:""});
  const [editingId,setEditingId]=useState(null),[editForm,setEditForm]=useState({});
  const save=u=>{setLedger(u);store.save("fp2:bradynLedger",u);};
  const startEdit=item=>{setEditingId(item.id);setEditForm({name:item.name,type:item.type,defaultAmount:String(item.defaultAmount),paymentsRemaining:item.paymentsRemaining!=null?String(item.paymentsRemaining):"",dueDate:item.dueDate||"",notes:item.notes||""});};
  const cancelEdit=()=>setEditingId(null);
  const editFields=[
    {key:"name",label:"Name"},
    {key:"type",label:"Type",type:"select",options:[{value:"recurring",label:"Recurring Monthly"},{value:"oneTime",label:"One-Time"}]},
    {key:"defaultAmount",label:v=>v.type==="recurring"?"Default Monthly Amount":"Amount",type:"number"},
    {key:"paymentsRemaining",label:"Payments Remaining (optional)",type:"number",hidden:v=>v.type!=="recurring"},
    {key:"dueDate",label:"Due Date",type:"date"},
    {key:"notes",label:"Notes"},
  ];
  const saveEdit=id=>{
    if(!editForm.name||!editForm.defaultAmount)return;
    const newDefault=+editForm.defaultAmount;
    save(ledger.map(i=>i.id!==id?i:{
      ...i,name:editForm.name,type:editForm.type,defaultAmount:newDefault,
      paymentsRemaining:editForm.type==="recurring"&&editForm.paymentsRemaining?+editForm.paymentsRemaining:null,
      dueDate:editForm.dueDate,notes:editForm.notes,
      // Unpaid items pick up the new default right away; once paid this cycle,
      // the amount already logged shouldn't retroactively change.
      currentMonthAmount:i.paid?i.currentMonthAmount:newDefault,
    }));
    setEditingId(null);
  };
  // Every payment across every item, newest first — the ledger equivalent of
  // BillsTab's Payment Log, since each item only kept its own mini-history before.
  const paymentLog=ledger.flatMap(i=>(i.history||[]).map(h=>({...h,itemName:i.name})))
    .sort((a,b)=>new Date(b.date)-new Date(a.date));
  const monthKey=()=>{const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0");};
  const addItem=()=>{
    if(!form.name||!form.defaultAmount)return;
    const item={
      id:Date.now(),
      name:form.name,
      type:form.type,
      defaultAmount:+form.defaultAmount,
      paymentsRemaining:form.type==="recurring"&&form.paymentsRemaining?+form.paymentsRemaining:null,
      dueDate:form.dueDate||"",
      notes:form.notes,
      history:[],
      currentMonthAmount:+form.defaultAmount,
      currentMonthKey:monthKey(),
      paid:false,
    };
    save([...ledger,item]);
    setForm({name:"",type:"recurring",defaultAmount:"",paymentsRemaining:"",dueDate:"",notes:""});
    setShowAdd(false);
  };
  const del=id=>save(ledger.filter(i=>i.id!==id));
  const updateAmount=(id,val)=>save(ledger.map(i=>i.id===id?{...i,currentMonthAmount:+val}:i));
  const updateDueDate=(id,val)=>save(ledger.map(i=>i.id===id?{...i,dueDate:val}:i));
  const markPaid=id=>{
    save(ledger.map(i=>{
      if(i.id!==id)return i;
      const entry={amount:i.currentMonthAmount,date:new Date().toLocaleDateString(),monthKey:i.currentMonthKey,dueDate:i.dueDate};
      const newRemaining=i.type==="recurring"&&i.paymentsRemaining!=null?Math.max(0,i.paymentsRemaining-1):i.paymentsRemaining;
      return{...i,paid:true,history:[entry,...(i.history||[])],paymentsRemaining:newRemaining};
    }));
  };
  const resetForNewMonth=id=>{
    save(ledger.map(i=>i.id===id?{...i,paid:false,currentMonthAmount:i.defaultAmount,currentMonthKey:monthKey(),dueDate:i.type==="recurring"?addMonthToDate(i.dueDate):i.dueDate}:i));
  };
  // Auto-detect month rollover: if currentMonthKey differs from this month and item was paid, reset it
  useEffect(()=>{
    const mk=monthKey();
    const needsReset=ledger.filter(i=>i.type==="recurring"&&i.currentMonthKey!==mk&&i.paid);
    if(needsReset.length>0){
      save(ledger.map(i=>(i.type==="recurring"&&i.currentMonthKey!==mk&&i.paid)?{...i,paid:false,currentMonthAmount:i.defaultAmount,currentMonthKey:mk,dueDate:addMonthToDate(i.dueDate)}:i));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[]);
  const totalOwed=ledger.filter(i=>!i.paid).reduce((s,i)=>s+i.currentMonthAmount,0);
  const recurring=ledger.filter(i=>i.type==="recurring");
  const oneTime=ledger.filter(i=>i.type==="oneTime");
  return(<div>
    <div style={{...S.alert(totalOwed>0?"#FF9800":"#4CAF50"),marginBottom:14}}>
      <span style={{color:totalOwed>0?"#FF9800":"#4CAF50",fontWeight:"bold"}}>Bradyn currently owes Brad: {fmt(totalOwed)}</span>
    </div>
    <div style={{...S.row,marginBottom:14,flexWrap:"wrap",gap:8}}>
      <div style={{fontSize:15,color:S.T.accent}}>Bradyn & Brad Ledger</div>
      <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
        <button style={S.btnGhost} onClick={()=>setShowHistory(!showHistory)}>{showHistory?"Hide History":`History${paymentLog.length>0?` (${paymentLog.length})`:""}`}</button>
        {isParent&&<button style={S.btn()} onClick={()=>setShowAdd(!showAdd)}>{showAdd?"Cancel":"Add Item"}</button>}
      </div>
    </div>
    {showHistory&&<div style={S.card}>
      <div style={S.h2}>Payment History{paymentLog.length>0?` (${paymentLog.length})`:""}</div>
      {paymentLog.length===0
        ?<div style={{color:S.T.sub,fontSize:13}}>No payments logged yet.</div>
        :<div style={{maxHeight:360,overflowY:"auto"}}>{paymentLog.map((h,i)=><div key={i} style={{...S.row,padding:"6px 0",borderBottom:`1px solid ${S.T.border}`}}><div><div style={{fontSize:13,color:S.T.text}}>{h.itemName}</div><div style={{fontSize:11,color:S.T.sub}}>{h.date}</div></div><span style={{color:"#4CAF50",fontFamily:"monospace",fontWeight:"bold"}}>{fmt(h.amount)}</span></div>)}</div>}
    </div>}
    {showAdd&&isParent&&<div style={S.card}>
      <div style={S.h2}>New Item</div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(150px,1fr))",gap:10,marginBottom:12}}>
        <div><div style={S.label}>Name</div><input style={S.input} placeholder="e.g. Car Insurance" value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></div>
        <div><div style={S.label}>Type</div><select style={S.select} value={form.type} onChange={e=>setForm({...form,type:e.target.value})}><option value="recurring">Recurring Monthly</option><option value="oneTime">One-Time</option></select></div>
        <div><div style={S.label}>{form.type==="recurring"?"Default Monthly Amount":"Amount"}</div><input style={S.input} type="number" placeholder="0.00" value={form.defaultAmount} onChange={e=>setForm({...form,defaultAmount:e.target.value})}/></div>
        {form.type==="recurring"&&<div><div style={S.label}>Payments Remaining (optional)</div><input style={S.input} type="number" placeholder="e.g. 36" value={form.paymentsRemaining} onChange={e=>setForm({...form,paymentsRemaining:e.target.value})}/></div>}
        <div><div style={S.label}>Due Date</div><input style={S.input} type="date" value={form.dueDate} onChange={e=>setForm({...form,dueDate:e.target.value})}/></div>
        <div><div style={S.label}>Notes</div><input style={S.input} placeholder="Any notes..." value={form.notes} onChange={e=>setForm({...form,notes:e.target.value})}/></div>
      </div>
      <button style={{...S.btn(),padding:"9px 22px"}} onClick={addItem}>Add Item</button>
    </div>}
    {ledger.length===0&&<div style={{...S.card,textAlign:"center",padding:40,color:S.T.sub}}>Nothing tracked yet.{isParent?" Click Add Item to start.":""}</div>}
    {recurring.length>0&&<div style={{marginBottom:14}}>
      <div style={{fontSize:13,color:S.T.sub,fontFamily:"monospace",letterSpacing:"0.1em",marginBottom:8,borderLeft:`3px solid ${S.T.accent}`,paddingLeft:10}}>RECURRING MONTHLY</div>
      {recurring.map(item=>{
        const dl=item.dueDate?daysUntil(item.dueDate):null;
        const isOver=dl!=null&&dl<0&&!item.paid;
        const isSoon=dl!=null&&dl>=0&&dl<=3&&!item.paid;
        if(editingId===item.id)return(<div key={item.id} style={{...S.card,borderLeft:`4px solid ${S.T.accent}`,marginBottom:8}}>
          <EditFormCard S={S} title="Edit Item" values={editForm} onChange={(k,v)=>setEditForm({...editForm,[k]:v})} onSave={()=>saveEdit(item.id)} onCancel={cancelEdit} fields={editFields}/>
        </div>);
        return(
        <div key={item.id} style={{...S.card,borderLeft:`4px solid ${item.paid?"#4CAF50":isOver?"#f44336":isSoon?"#FF9800":S.T.border}`,marginBottom:8}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",flexWrap:"wrap",gap:8}}>
            <div style={{flex:1}}>
              <div style={{display:"flex",gap:8,alignItems:"center",marginBottom:4,flexWrap:"wrap"}}>
                <span style={{fontSize:15,color:S.T.text,fontWeight:"bold"}}>{item.name}</span>
                {item.paid&&<span style={S.tag("#4CAF50")}>PAID THIS MONTH</span>}
                {isOver&&<span style={S.tag("#f44336")}>OVERDUE</span>}
                {isSoon&&<span style={S.tag("#FF9800")}>DUE SOON</span>}
                {item.paymentsRemaining!=null&&<span style={S.tag("#2196F3")}>{item.paymentsRemaining} left</span>}
              </div>
              {item.notes&&<div style={{fontSize:12,color:S.T.sub}}>{item.notes}</div>}
              <div style={{fontSize:11,color:S.T.sub,marginTop:2}}>Default: {fmt(item.defaultAmount)}/mo</div>
              {item.dueDate&&<div style={{fontSize:11,marginTop:2,color:isOver?"#f44336":isSoon?"#FF9800":S.T.sub}}>Due {new Date(item.dueDate+"T12:00:00").toLocaleDateString("en-US",{month:"short",day:"numeric"})}{!item.paid&&dl!=null?` — ${isOver?Math.abs(dl)+"d overdue":dl===0?"today":dl===1?"tomorrow":dl+" days"}`:""}</div>}
            </div>
            <div style={{display:"flex",gap:6,flexShrink:0}}>
              <button style={{...S.btnGhost,padding:"5px 12px",fontSize:12}} onClick={()=>startEdit(item)}>✏ Edit</button>
              <button style={S.btnDanger} onClick={()=>del(item.id)}>X</button>
            </div>
          </div>
          <div style={{display:"flex",gap:8,marginTop:10,paddingTop:10,borderTop:`1px solid ${S.T.border}`,alignItems:"center",flexWrap:"wrap"}}>
            <div style={{display:"flex",gap:6,alignItems:"center"}}>
              <span style={{fontSize:11,color:S.T.sub}}>This month:</span>
              <input style={{...S.input,width:90,padding:"5px 8px",fontSize:13}} type="number" value={item.currentMonthAmount} onChange={e=>updateAmount(item.id,e.target.value)} disabled={item.paid}/>
            </div>
            <div style={{display:"flex",gap:6,alignItems:"center"}}>
              <span style={{fontSize:11,color:S.T.sub}}>Due:</span>
              <input style={{...S.input,width:140,padding:"5px 8px",fontSize:13}} type="date" value={item.dueDate||""} onChange={e=>updateDueDate(item.id,e.target.value)}/>
            </div>
            {!item.paid
              ?<button style={{...S.btn("#4CAF50"),padding:"7px 16px",fontSize:12}} onClick={()=>markPaid(item.id)}>Mark Paid - {fmt(item.currentMonthAmount)}</button>
              :<button style={{...S.btnGhost,padding:"7px 12px",fontSize:11}} onClick={()=>resetForNewMonth(item.id)}>Undo / New Month</button>
            }
          </div>
          {item.history&&item.history.length>0&&<div style={{marginTop:8,paddingTop:8,borderTop:`1px solid ${S.T.border}`}}>
            <div style={{fontSize:10,color:S.T.sub,marginBottom:4}}>RECENT PAYMENTS</div>
            {item.history.slice(0,3).map((h,i)=><div key={i} style={{fontSize:11,color:S.T.sub,display:"flex",justifyContent:"space-between",padding:"2px 0"}}><span>{h.date}</span><span style={{color:"#4CAF50"}}>{fmt(h.amount)}</span></div>)}
          </div>}
        </div>
        );
      })}
    </div>}
    {oneTime.length>0&&<div>
      <div style={{fontSize:13,color:S.T.sub,fontFamily:"monospace",letterSpacing:"0.1em",marginBottom:8,borderLeft:`3px solid ${S.T.accent}`,paddingLeft:10}}>ONE-TIME ITEMS</div>
      {oneTime.map(item=>{
        const dl=item.dueDate?daysUntil(item.dueDate):null;
        const isOver=dl!=null&&dl<0&&!item.paid;
        const isSoon=dl!=null&&dl>=0&&dl<=3&&!item.paid;
        if(editingId===item.id)return(<div key={item.id} style={{...S.card,borderLeft:`4px solid ${S.T.accent}`,marginBottom:8}}>
          <EditFormCard S={S} title="Edit Item" values={editForm} onChange={(k,v)=>setEditForm({...editForm,[k]:v})} onSave={()=>saveEdit(item.id)} onCancel={cancelEdit} fields={editFields}/>
        </div>);
        return(
        <div key={item.id} style={{...S.card,borderLeft:`4px solid ${item.paid?"#4CAF50":isOver?"#f44336":"#FF9800"}`,marginBottom:8}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:8}}>
            <div>
              <div style={{display:"flex",gap:8,alignItems:"center",marginBottom:4,flexWrap:"wrap"}}>
                <span style={{fontSize:15,color:S.T.text,fontWeight:"bold"}}>{item.name}</span>
                {item.paid&&<span style={S.tag("#4CAF50")}>PAID</span>}
                {isOver&&<span style={S.tag("#f44336")}>OVERDUE</span>}
                {isSoon&&<span style={S.tag("#FF9800")}>DUE SOON</span>}
              </div>
              {item.notes&&<div style={{fontSize:12,color:S.T.sub}}>{item.notes}</div>}
              <div style={{fontSize:13,color:GOLD,fontFamily:"monospace",fontWeight:"bold",marginTop:2}}>{fmt(item.currentMonthAmount)}</div>
              {item.dueDate&&<div style={{fontSize:11,marginTop:2,color:isOver?"#f44336":isSoon?"#FF9800":S.T.sub}}>Due {new Date(item.dueDate+"T12:00:00").toLocaleDateString("en-US",{month:"short",day:"numeric"})}{!item.paid&&dl!=null?` — ${isOver?Math.abs(dl)+"d overdue":dl===0?"today":dl===1?"tomorrow":dl+" days"}`:""}</div>}
            </div>
            <div style={{display:"flex",gap:8,alignItems:"center"}}>
              {!item.paid&&<button style={{...S.btn("#4CAF50"),padding:"7px 16px",fontSize:12}} onClick={()=>markPaid(item.id)}>Mark Paid</button>}
              <button style={{...S.btnGhost,padding:"5px 12px",fontSize:12}} onClick={()=>startEdit(item)}>✏ Edit</button>
              <button style={S.btnDanger} onClick={()=>del(item.id)}>X</button>
            </div>
          </div>
        </div>
        );
      })}
    </div>}
  </div>);
}

// ── ALLOWANCE / PIGGY BANK ─────────────────────────────────────────────────────
// A kid's own spending-money balance — separate from BradynLedger, which
// tracks what Bradyn owes Brad for bills, not money that's his to spend.
// Chore points (from completed one-off chores) can be redeemed into it at
// POINT_VALUE per point; parents can also credit/debit it directly.
// fmt() rounds to whole dollars, which is wrong here: redeemed points and
// spending need cents.
const fmtCents=n=>(n<0?"-$":"$")+Math.abs(n).toFixed(2);
function AllowanceCard({kidKey,kidLabel,kidColor,log,setLog,chores,setChores,S,isParent}){
  const [amt,setAmt]=useState(""),[note,setNote]=useState("");
  const myLog=(log||{})[kidKey]||[];
  const balance=myLog.reduce((s,e)=>s+e.amount,0);
  const saveLog=entries=>{const u={...(log||{}),[kidKey]:entries};setLog(u);store.save("fp2:allowance",u);};
  const redeemable=(chores||[]).filter(c=>c.assignee===kidKey&&(!c.days||c.days.length===0)&&c.done&&(c.points||0)>0&&!c.redeemed).reduce((s,c)=>s+(c.points||0),0);
  const redeemPoints=()=>{
    if(redeemable<=0)return;
    const amount=+(redeemable*POINT_VALUE).toFixed(2);
    saveLog([{id:Date.now(),type:"redeem",amount,note:`Redeemed ${redeemable} chore point${redeemable!==1?"s":""}`,date:new Date().toLocaleDateString()},...myLog]);
    const u=(chores||[]).map(c=>c.assignee===kidKey&&(!c.days||c.days.length===0)&&c.done&&(c.points||0)>0&&!c.redeemed?{...c,redeemed:true}:c);
    setChores(u);store.save("fp2:chores",u);
  };
  const addEntry=sign=>{
    const v=parseFloat(amt);
    if(!v||v<=0)return;
    saveLog([{id:Date.now(),type:sign>0?"credit":"debit",amount:sign*v,note:note.trim()||(sign>0?"Added":"Spent"),date:new Date().toLocaleDateString()},...myLog]);
    setAmt("");setNote("");
  };
  const del=id=>saveLog(myLog.filter(e=>e.id!==id));
  return(<div style={S.card}>
    <div style={{...S.row,marginBottom:12,flexWrap:"wrap",gap:8}}>
      <div style={{fontSize:15,color:kidColor,fontWeight:"bold"}}>💰 {kidLabel}'s Piggy Bank</div>
      <div style={{fontSize:22,color:balance>=0?"#4CAF50":"#f44336",fontFamily:"monospace",fontWeight:"bold"}}>{fmtCents(balance)}</div>
    </div>
    {redeemable>0&&<div style={{...S.alert(GOLD),display:"flex",gap:10,alignItems:"center",flexWrap:"wrap"}}>
      <span style={{color:GOLD,fontSize:13}}>{redeemable} chore point{redeemable!==1?"s":""} ready to redeem — {fmtCents(redeemable*POINT_VALUE)}</span>
      <button style={{...S.btn("#4CAF50"),padding:"6px 14px",fontSize:12}} onClick={redeemPoints}>Redeem</button>
    </div>}
    <div style={{display:"flex",gap:8,marginBottom:12,flexWrap:"wrap",alignItems:"center"}}>
      <input style={{...S.input,width:100}} type="number" placeholder="0.00" value={amt} onChange={e=>setAmt(e.target.value)}/>
      <input style={{...S.input,flex:1,minWidth:120}} placeholder={isParent?"e.g. Weekly allowance":"What did you buy?"} value={note} onChange={e=>setNote(e.target.value)}/>
      {isParent&&<button style={{...S.btn("#4CAF50"),padding:"8px 14px",fontSize:12}} onClick={()=>addEntry(1)}>+ Add</button>}
      <button style={{...S.btn("#f44336"),padding:"8px 14px",fontSize:12}} onClick={()=>addEntry(-1)}>− Spend</button>
    </div>
    {myLog.length===0&&<div style={{fontSize:13,color:S.T.sub}}>No activity yet.</div>}
    {myLog.length>0&&<div style={{maxHeight:220,overflowY:"auto"}}>
      {myLog.map(e=><div key={e.id} style={{...S.row,padding:"6px 0",borderBottom:`1px solid ${S.T.border}`}}>
        <div><div style={{fontSize:13,color:S.T.text}}>{e.note}</div><div style={{fontSize:11,color:S.T.sub}}>{e.date}</div></div>
        <div style={{display:"flex",gap:8,alignItems:"center"}}>
          <span style={{fontFamily:"monospace",fontWeight:"bold",color:e.amount>=0?"#4CAF50":"#f44336"}}>{e.amount>=0?"+":""}{fmtCents(e.amount)}</span>
          {isParent&&<button style={S.btnDanger} onClick={()=>del(e.id)}>✕</button>}
        </div>
      </div>)}
    </div>}
  </div>);
}

// Parent-facing view: all three kids' piggy banks in one tab.
function AllowanceOverview({log,setLog,chores,setChores,S}){
  const kids=[{key:"bradyn",label:"Bradyn",color:"#00d4ff"},{key:"parker",label:"Parker",color:"#b44fef"},{key:"ryder",label:"Ryder",color:"#ff6b35"}];
  return(<div>
    {kids.map(k=><AllowanceCard key={k.key} kidKey={k.key} kidLabel={k.label} kidColor={k.color} log={log} setLog={setLog} chores={chores} setChores={setChores} S={S} isParent/>)}
  </div>);
}

export {
  ChoresTab, KidChoreView, ChoreLeaderboard, MessageBoard, SettingsTab, BillCard,
  BillsTab, MealDetailModal, MealsTab, BradynLedger, TodoTab, SharedTodoTab, AllowanceCard, AllowanceOverview,
};
