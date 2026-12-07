// ── Finance suite: overview, accounts, debts, budget, goals ───────────────────
import { useState } from "react";
import { store } from "./store";
import { ACCT_TYPES, DEBT_TYPES, RETIREMENT_TYPES, GOLD, fmt, financeSummary } from "./constants";
import { Bar, ConfirmDelete } from "./shared";

// "me"/"fiance" are the owner keys already in saved data.
const ownerList=profile=>[["me",profile.myName],["fiance",profile.fianceName],["shared","Both of us"]];
const autoGrid=min=>({display:"grid",gridTemplateColumns:`repeat(auto-fit,minmax(min(100%,${min}px),1fr))`,gap:10,alignItems:"flex-end"});
const TEXT_FIELDS=["name","institution","owner","type","icon","color","date"];

function Field({label,S,children}){return <div style={{minWidth:0}}><div style={S.label}>{label}</div>{children}</div>;}
function OwnerSelect({value,onChange,profile,S}){return <select style={S.select} value={value} onChange={e=>onChange(e.target.value)}>{ownerList(profile).map(([k,n])=><option key={k} value={k}>{n}</option>)}</select>;}
function Stat({label,value,color,sub,S}){return <div style={{...S.card,borderTop:`3px solid ${color}`,marginBottom:0}}><div style={S.label}>{label}</div><div style={{fontSize:20,color,fontFamily:"monospace",fontWeight:"bold"}}>{value}</div>{sub&&<div style={{fontSize:11,color:S.T.sub,marginTop:4}}>{sub}</div>}</div>;}

// ── ACCOUNT ROW (top-level — must not be inside AccountsTab) ─────────────────
function AcctRow({a,editing,setEditing,update,remove,profile,S}){
  const color=RETIREMENT_TYPES.includes(a.type)?"#9C27B0":a.type==="HYSA"||a.type==="Savings"?"#4CAF50":GOLD;
  return(<div style={{...S.card,marginBottom:8}}>{editing===a.id?<div style={autoGrid(120)}>
    <Field label="Name" S={S}><input style={S.input} value={a.name} onChange={e=>update(a.id,"name",e.target.value)}/></Field>
    <Field label="Type" S={S}><select style={S.select} value={a.type} onChange={e=>update(a.id,"type",e.target.value)}>{ACCT_TYPES.map(t=><option key={t}>{t}</option>)}</select></Field>
    <Field label="Owner" S={S}><OwnerSelect value={a.owner} onChange={v=>update(a.id,"owner",v)} profile={profile} S={S}/></Field>
    <Field label={a.type==="Home"?"Estimated value":"Balance"} S={S}><input style={S.input} type="number" value={a.balance} onChange={e=>update(a.id,"balance",e.target.value)}/></Field>
    <Field label="APY %" S={S}><input style={S.input} type="number" value={a.apy||0} onChange={e=>update(a.id,"apy",e.target.value)}/></Field>
    <Field label="Contrib/mo" S={S}><input style={S.input} type="number" value={a.monthlyContrib||0} onChange={e=>update(a.id,"monthlyContrib",e.target.value)}/></Field>
    <Field label="Institution" S={S}><input style={S.input} value={a.institution||""} onChange={e=>update(a.id,"institution",e.target.value)}/></Field>
    <button style={S.btn()} onClick={()=>setEditing(null)}>Done</button>
  </div>:<div style={{...S.row,flexWrap:"wrap",gap:8}}>
    <div style={{display:"flex",gap:10,alignItems:"center",flexWrap:"wrap"}}><div style={S.tag(color)}>{a.type}</div><div><div style={{fontSize:14,color:S.T.text}}>{a.name}{a.institution&&<span style={{fontSize:11,color:S.T.sub}}> · {a.institution}</span>}</div>{a.apy>0&&<div style={{fontSize:11,color:"#4CAF50"}}>{a.apy}% APY</div>}{a.monthlyContrib>0&&<div style={{fontSize:11,color:"#9C27B0"}}>{fmt(a.monthlyContrib)}/mo</div>}</div></div>
    <div style={{display:"flex",gap:8,alignItems:"center"}}><div style={{fontSize:20,color:GOLD,fontFamily:"monospace",fontWeight:"bold"}}>{fmt(a.balance)}</div><button style={S.btnGhost} onClick={()=>setEditing(a.id)}>Edit</button><ConfirmDelete S={S} onConfirm={()=>remove(a.id)}/></div>
  </div>}</div>);
}

function AccountsTab({accounts,setAccounts,profile,S}){
  const blank={name:"",owner:"me",type:"Checking",balance:"",institution:"",apy:"",monthlyContrib:""};
  const [form,setForm]=useState(blank),[editing,setEditing]=useState(null);
  const save=u=>{setAccounts(u);store.save("fp2:accounts",u);};
  const add=()=>{if(!form.name||!form.balance)return;save([...accounts,{...form,id:Date.now(),balance:+form.balance,apy:+form.apy||0,monthlyContrib:+form.monthlyContrib||0}]);setForm(blank);};
  const update=(id,f,v)=>save(accounts.map(a=>a.id===id?{...a,[f]:TEXT_FIELDS.includes(f)?v:+v}:a));
  const remove=id=>save(accounts.filter(a=>a.id!==id));
  const set=k=>e=>setForm({...form,[k]:e.target.value});
  return(<>
    {accounts.length===0&&<div style={{...S.card,color:S.T.sub,fontSize:13}}>No accounts yet. Add checking, savings and retirement below. For the house, pick the type "Home" and enter its estimated value; add the mortgage under Debts.</div>}
    <div style={autoGrid(340)}>{ownerList(profile).map(([k,n])=>{const mine=accounts.filter(a=>a.owner===k);if(!mine.length)return null;return <div key={k} style={{alignSelf:"start",minWidth:0}}><div style={{...S.h2,...S.row}}><span>{n}</span><span style={{color:GOLD,fontFamily:"monospace"}}>{fmt(mine.reduce((s,a)=>s+a.balance,0))}</span></div>{mine.map(a=><AcctRow key={a.id} a={a} editing={editing} setEditing={setEditing} update={update} remove={remove} profile={profile} S={S}/>)}</div>;})}</div>
    <div style={{...S.card,marginTop:14}}><div style={S.h2}>Add Account</div><div style={autoGrid(130)}>
      <Field label="Name" S={S}><input style={S.input} placeholder="Main Checking" value={form.name} onChange={set("name")}/></Field>
      <Field label="Type" S={S}><select style={S.select} value={form.type} onChange={set("type")}>{ACCT_TYPES.map(t=><option key={t}>{t}</option>)}</select></Field>
      <Field label="Owner" S={S}><OwnerSelect value={form.owner} onChange={v=>setForm({...form,owner:v})} profile={profile} S={S}/></Field>
      <Field label={form.type==="Home"?"Estimated value":"Balance"} S={S}><input style={S.input} type="number" placeholder="0" value={form.balance} onChange={set("balance")}/></Field>
      <Field label="APY %" S={S}><input style={S.input} type="number" placeholder="0" value={form.apy} onChange={set("apy")}/></Field>
      <Field label="Contrib/mo" S={S}><input style={S.input} type="number" placeholder="0" value={form.monthlyContrib} onChange={set("monthlyContrib")}/></Field>
      <Field label="Institution" S={S}><input style={S.input} placeholder="Bank name" value={form.institution} onChange={set("institution")}/></Field>
      <button style={S.btn()} onClick={add}>Add</button>
    </div></div>
  </>);
}

function ForgivenessBox({checked,onChange,S}){return <label style={{display:"flex",gap:8,alignItems:"center",cursor:"pointer",fontSize:13,color:S.T.text}}><input type="checkbox" checked={!!checked} onChange={e=>onChange(e.target.checked)} style={{width:16,height:16}}/>Expected to be forgiven (leave out of net worth)</label>;}

function DebtsTab({debts,setDebts,profile,S}){
  const blank={name:"",type:"Credit Card",balance:"",rate:"",minPayment:"",owner:"me",pslf:false};
  const [form,setForm]=useState(blank),[editing,setEditing]=useState(null);
  const save=u=>{setDebts(u);store.save("fp2:debts",u);};
  const add=()=>{if(!form.name||!form.balance)return;save([...debts,{...form,id:Date.now(),balance:+form.balance,rate:+form.rate||0,minPayment:+form.minPayment||0}]);setForm(blank);};
  const update=(id,f,v)=>save(debts.map(d=>d.id===id?{...d,[f]:f==="pslf"||TEXT_FIELDS.includes(f)?v:+v}:d));
  const set=k=>e=>setForm({...form,[k]:e.target.value});
  const counted=debts.filter(d=>!d.pslf),total=counted.reduce((s,d)=>s+d.balance,0);
  const apr=total>0?counted.reduce((s,d)=>s+d.balance*(d.rate||0),0)/total:0;
  const names=Object.fromEntries(ownerList(profile));
  return(<>
    <div style={S.grid3}><Stat S={S} label="Total Debt" value={fmt(total)} color="#f44336" sub={debts.length>counted.length?"Not counting loans expected to be forgiven":null}/><Stat S={S} label="Monthly Payments" value={fmt(debts.reduce((s,d)=>s+d.minPayment,0))} color="#FF9800"/><Stat S={S} label="Average APR" value={apr.toFixed(1)+"%"} color="#FF9800"/></div>
    <div style={{marginTop:14}}>{debts.map(d=>{const tc=d.type==="Credit Card"?"#f44336":d.type==="Student Loan"?"#2196F3":d.type==="Auto"?"#FF9800":"#888";return <div key={d.id} style={{...S.card,marginBottom:8,borderLeft:`3px solid ${tc}`}}>{editing===d.id?<div style={autoGrid(120)}>
      <Field label="Name" S={S}><input style={S.input} value={d.name} onChange={e=>update(d.id,"name",e.target.value)}/></Field>
      <Field label="Type" S={S}><select style={S.select} value={d.type} onChange={e=>update(d.id,"type",e.target.value)}>{DEBT_TYPES.map(t=><option key={t}>{t}</option>)}</select></Field>
      <Field label="Owner" S={S}><OwnerSelect value={d.owner} onChange={v=>update(d.id,"owner",v)} profile={profile} S={S}/></Field>
      <Field label="Balance" S={S}><input style={S.input} type="number" value={d.balance} onChange={e=>update(d.id,"balance",e.target.value)}/></Field>
      <Field label="APR %" S={S}><input style={S.input} type="number" value={d.rate} onChange={e=>update(d.id,"rate",e.target.value)}/></Field>
      <Field label="Monthly payment" S={S}><input style={S.input} type="number" value={d.minPayment} onChange={e=>update(d.id,"minPayment",e.target.value)}/></Field>
      <ForgivenessBox checked={d.pslf} onChange={v=>update(d.id,"pslf",v)} S={S}/>
      <button style={S.btn()} onClick={()=>setEditing(null)}>Done</button>
    </div>:<div style={{...S.row,flexWrap:"wrap",gap:8}}>
      <div><div style={{display:"flex",gap:8,alignItems:"center",marginBottom:4,flexWrap:"wrap"}}><span style={{fontSize:14,color:S.T.text}}>{d.name}</span><span style={S.tag(tc)}>{d.type}</span>{d.pslf&&<span style={S.tag("#4CAF50")}>Expected forgiveness</span>}</div><div style={{display:"flex",gap:12,fontSize:12,color:S.T.sub,flexWrap:"wrap"}}><span>{names[d.owner]}</span>{d.rate>0&&<span>{d.rate}% APR</span>}<span>{fmt(d.minPayment)}/mo</span></div></div>
      <div style={{display:"flex",gap:8,alignItems:"center"}}><span style={{fontSize:20,color:d.pslf?S.T.sub:tc,fontFamily:"monospace",fontWeight:"bold"}}>{fmt(d.balance)}</span><button style={S.btnGhost} onClick={()=>setEditing(d.id)}>Edit</button><ConfirmDelete S={S} onConfirm={()=>save(debts.filter(x=>x.id!==d.id))}/></div>
    </div>}</div>;})}</div>
    <div style={S.card}><div style={S.h2}>Add Debt</div><div style={autoGrid(120)}>
      <Field label="Name" S={S}><input style={S.input} placeholder="e.g. Mortgage" value={form.name} onChange={set("name")}/></Field>
      <Field label="Type" S={S}><select style={S.select} value={form.type} onChange={set("type")}>{DEBT_TYPES.map(t=><option key={t}>{t}</option>)}</select></Field>
      <Field label="Owner" S={S}><OwnerSelect value={form.owner} onChange={v=>setForm({...form,owner:v})} profile={profile} S={S}/></Field>
      <Field label="Balance" S={S}><input style={S.input} type="number" placeholder="0" value={form.balance} onChange={set("balance")}/></Field>
      <Field label="APR %" S={S}><input style={S.input} type="number" placeholder="0" value={form.rate} onChange={set("rate")}/></Field>
      <Field label="Monthly payment" S={S}><input style={S.input} type="number" placeholder="0" value={form.minPayment} onChange={set("minPayment")}/></Field>
      <ForgivenessBox checked={form.pslf} onChange={v=>setForm({...form,pslf:v})} S={S}/>
      <button style={S.btn()} onClick={add}>Add</button>
    </div></div>
  </>);
}

function BudgetTab({expenses,setExpenses,summary,S}){
  const [editCat,setEditCat]=useState(null),[newCat,setNewCat]=useState(""),[newItem,setNewItem]=useState({catId:null,name:"",amount:""});
  const save=u=>{setExpenses(u);store.save("fp2:expenses",u);};
  const addCat=()=>{if(!newCat)return;const id=Date.now();save([...expenses,{id,category:newCat,items:[]}]);setNewCat("");setEditCat(id);};
  const addItem=()=>{if(!newItem.catId||!newItem.name||!newItem.amount)return;save(expenses.map(c=>c.id===newItem.catId?{...c,items:[...c.items,{id:Date.now(),name:newItem.name,amount:+newItem.amount}]}:c));setNewItem({catId:newItem.catId,name:"",amount:""});};
  const delItem=(cId,iId)=>save(expenses.map(c=>c.id===cId?{...c,items:c.items.filter(i=>i.id!==iId)}:c));
  const updateItem=(cId,iId,f,v)=>save(expenses.map(c=>c.id===cId?{...c,items:c.items.map(i=>i.id===iId?{...i,[f]:f==="name"?v:+v}:i)}:c));
  return(<>
    <div style={S.grid3}><Stat S={S} label="Budgeted" value={fmt(summary.budget)} color={GOLD}/><Stat S={S} label="Debt Payments" value={fmt(summary.payments)} color="#FF9800" sub="From the Debts section"/><Stat S={S} label="Left Over" value={summary.takeHome>0?fmt(summary.leftOver):"—"} color={summary.leftOver<0?"#f44336":"#4CAF50"} sub={summary.takeHome>0?"Per month":"Add take-home pay in Settings"}/></div>
    <div style={{fontSize:12,color:S.T.sub,margin:"10px 0"}}>Monthly spending that isn't a debt payment. Anything listed under Debts is already counted, so don't add it again here.</div>
    {expenses.map(cat=><div key={cat.id} style={S.card}>
      <div style={{...S.row,flexWrap:"wrap",gap:8}}><div style={{display:"flex",gap:8,alignItems:"center"}}><button style={{...S.btnGhost,padding:"3px 8px",fontSize:12}} onClick={()=>setEditCat(editCat===cat.id?null:cat.id)}>{editCat===cat.id?"▲":"▼"}</button><span style={{fontSize:14,color:S.T.text}}>{cat.category}</span></div><div style={{display:"flex",gap:8,alignItems:"center"}}><span style={{color:GOLD,fontFamily:"monospace",fontWeight:"bold"}}>{fmt(cat.items.reduce((s,i)=>s+i.amount,0))}/mo</span><ConfirmDelete S={S} onConfirm={()=>save(expenses.filter(c=>c.id!==cat.id))}/></div></div>
      {editCat===cat.id&&<div style={{marginTop:12}}>
        {cat.items.map(item=><div key={item.id} style={{...S.row,padding:"6px 0",borderBottom:`1px solid ${S.T.border}`,gap:8}}><div style={{display:"flex",gap:8,alignItems:"center",flex:1,minWidth:0}}><input style={{...S.input,flex:2,minWidth:0}} value={item.name} onChange={e=>updateItem(cat.id,item.id,"name",e.target.value)}/><input style={{...S.input,flex:1,minWidth:0}} type="number" value={item.amount} onChange={e=>updateItem(cat.id,item.id,"amount",e.target.value)}/></div><ConfirmDelete S={S} onConfirm={()=>delItem(cat.id,item.id)}/></div>)}
        <div style={{display:"flex",gap:8,marginTop:10,flexWrap:"wrap"}}><input style={{...S.input,maxWidth:180}} placeholder="Item name" value={newItem.catId===cat.id?newItem.name:""} onChange={e=>setNewItem({catId:cat.id,name:e.target.value,amount:newItem.catId===cat.id?newItem.amount:""})}/><input style={{...S.input,maxWidth:90}} type="number" placeholder="Amount" value={newItem.catId===cat.id?newItem.amount:""} onChange={e=>setNewItem({catId:cat.id,name:newItem.catId===cat.id?newItem.name:"",amount:e.target.value})}/><button style={S.btn()} onClick={addItem}>+ Add</button></div>
      </div>}
    </div>)}
    <div style={S.card}><div style={S.h2}>Add Category</div><div style={{display:"flex",gap:8,flexWrap:"wrap"}}><input style={{...S.input,maxWidth:220}} placeholder="e.g. Groceries" value={newCat} onChange={e=>setNewCat(e.target.value)}/><button style={S.btn()} onClick={addCat}>Add</button></div></div>
  </>);
}

function GoalsTab({goals,setGoals,S}){
  const blank={name:"",icon:"🎯",target:"",saved:"",date:"",color:GOLD};
  const [form,setForm]=useState(blank),[editing,setEditing]=useState(null);
  const save=u=>{setGoals(u);store.save("fp2:goals",u);};
  const add=()=>{if(!form.name||!(+form.target>0))return;save([...goals,{...form,id:Date.now(),target:+form.target,saved:+form.saved||0}]);setForm(blank);};
  const update=(id,f,v)=>save(goals.map(g=>g.id===id?{...g,[f]:TEXT_FIELDS.includes(f)?v:+v}:g));
  const set=k=>e=>setForm({...form,[k]:e.target.value});
  const COLORS=[GOLD,"#4CAF50","#2196F3","#E91E63","#9C27B0","#FF9800","#f44336","#00BCD4"];
  const ICONS=["🏡","🛡","💍","✈️","🌅","🚗","🎓","💰","🏖","🎯"];
  return(<>
    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(min(100%,260px),1fr))",gap:14,marginBottom:14}}>{goals.map(g=>{
      const p=g.target>0?Math.min(g.saved/g.target*100,100):0,rem=Math.max(0,g.target-g.saved),days=g.date?(new Date(g.date+"T12:00:00")-new Date())/864e5:0,mo=Math.max(1,Math.round(days/30));
      return(<div key={g.id} style={{...S.card,borderTop:`3px solid ${g.color}`,marginBottom:0}}>{editing===g.id?<div>
        <div style={{display:"flex",gap:6,flexWrap:"wrap",marginBottom:8}}>{ICONS.map(ic=><button key={ic} style={{background:g.icon===ic?g.color+"33":"transparent",border:`1px solid ${g.icon===ic?g.color:S.T.border}`,borderRadius:4,padding:"3px 7px",cursor:"pointer",fontSize:15}} onClick={()=>update(g.id,"icon",ic)}>{ic}</button>)}</div>
        <input style={{...S.input,marginBottom:8}} value={g.name} onChange={e=>update(g.id,"name",e.target.value)}/>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:8}}><Field label="Target" S={S}><input style={S.input} type="number" value={g.target} onChange={e=>update(g.id,"target",e.target.value)}/></Field><Field label="Saved" S={S}><input style={S.input} type="number" value={g.saved} onChange={e=>update(g.id,"saved",e.target.value)}/></Field><Field label="Date" S={S}><input style={S.input} type="date" value={g.date} onChange={e=>update(g.id,"date",e.target.value)}/></Field><Field label="Color" S={S}><div style={{display:"flex",gap:4,flexWrap:"wrap",marginTop:4}}>{COLORS.map(c=><button key={c} style={{width:20,height:20,borderRadius:"50%",background:c,border:g.color===c?"2px solid #fff":"2px solid transparent",cursor:"pointer"}} onClick={()=>update(g.id,"color",c)}/>)}</div></Field></div>
        <button style={{...S.btn(),width:"100%"}} onClick={()=>setEditing(null)}>Done</button>
      </div>:<>
        <div style={{...S.row,marginBottom:8}}><div style={{fontSize:26}}>{g.icon}</div><div style={{display:"flex",gap:6}}><button style={S.btnGhost} onClick={()=>setEditing(g.id)}>Edit</button><ConfirmDelete S={S} onConfirm={()=>save(goals.filter(x=>x.id!==g.id))}/></div></div>
        <div style={{fontSize:15,color:S.T.text,marginBottom:4}}>{g.name}</div>
        <div style={{...S.row,marginBottom:6}}><span style={{color:g.color,fontFamily:"monospace",fontSize:18,fontWeight:"bold"}}>{fmt(g.saved)}</span><span style={{color:S.T.sub,fontFamily:"monospace"}}>{fmt(g.target)}</span></div>
        <Bar value={g.saved} max={g.target} color={g.color} height={8}/>
        <div style={{...S.row,marginTop:8,fontSize:12,color:S.T.sub}}><span>{p.toFixed(0)}% done</span><span>{fmt(rem)} to go</span></div>
        {g.date&&rem>0&&<div style={{fontSize:11,color:S.T.sub,marginTop:4}}>{days<0?`Target date ${g.date} has passed`:`${fmt(rem/mo)}/mo to reach it by ${g.date}`}</div>}
      </>}</div>);})}</div>
    <div style={S.card}><div style={S.h2}>Add Goal</div><div style={autoGrid(140)}><Field label="Goal Name" S={S}><input style={S.input} placeholder="e.g. Emergency Fund" value={form.name} onChange={set("name")}/></Field><Field label="Target" S={S}><input style={S.input} type="number" placeholder="10000" value={form.target} onChange={set("target")}/></Field><Field label="Saved" S={S}><input style={S.input} type="number" placeholder="0" value={form.saved} onChange={set("saved")}/></Field><Field label="Target Date" S={S}><input style={S.input} type="date" value={form.date} onChange={set("date")}/></Field><button style={S.btn()} onClick={add}>Add</button></div></div>
  </>);
}

function OverviewTab({summary,accounts,debts,profile,S}){
  const {netWorth,cash,retirement,homeEquity,hasHome,debt,forgiven,takeHome,budget,payments,leftOver}=summary;
  if(!accounts.length&&!debts.length)return <div style={{...S.card,color:S.T.sub,fontSize:13,lineHeight:1.6}}>Nothing here yet. Add accounts and debts using the buttons above, and each of you can enter monthly take-home pay under Settings.</div>;
  return(<>
    <div style={S.grid4}>
      <Stat S={S} label="Net Worth" value={fmt(netWorth)} color={netWorth<0?"#f44336":GOLD} sub={forgiven>0?`Leaves out ${fmt(forgiven)} expected to be forgiven`:null}/>
      <Stat S={S} label="Cash" value={fmt(cash)} color="#4CAF50" sub="Checking and savings"/>
      <Stat S={S} label="Retirement" value={fmt(retirement)} color="#9C27B0"/>
      {hasHome&&<Stat S={S} label="Home Equity" value={fmt(homeEquity)} color="#2196F3" sub="Value minus mortgage"/>}
      <Stat S={S} label="Debt" value={fmt(debt)} color={debt>0?"#f44336":"#4CAF50"}/>
    </div>
    <div style={{...S.card,marginTop:14}}><div style={S.h2}>By Person</div>{ownerList(profile).map(([k,n])=>{const owns=accounts.filter(a=>a.owner===k).reduce((s,a)=>s+a.balance,0),owes=debts.filter(d=>d.owner===k&&!d.pslf).reduce((s,d)=>s+d.balance,0);if(!owns&&!owes)return null;return <div key={k} style={{...S.row,flexWrap:"wrap",gap:8,padding:"6px 0",borderBottom:`1px solid ${S.T.border}`}}><span style={{fontSize:13,color:S.T.text}}>{n}</span><span style={{fontSize:12,color:S.T.sub,fontFamily:"monospace"}}>owns {fmt(owns)} · owes {fmt(owes)}</span></div>;})}</div>
    <div style={S.card}><div style={S.h2}>Each Month</div>{takeHome>0?<>
      {[["Take-home pay",takeHome,"#4CAF50"],["Budgeted spending",-budget,"#f44336"],["Debt payments",-payments,"#f44336"]].map(([l,v,c])=><div key={l} style={{...S.row,padding:"6px 0",borderBottom:`1px solid ${S.T.border}`}}><span style={{fontSize:13,color:S.T.sub}}>{l}</span><span style={{color:c,fontFamily:"monospace",fontWeight:"bold"}}>{fmt(v)}</span></div>)}
      <div style={{...S.row,marginTop:10}}><span style={{color:GOLD,fontWeight:"bold"}}>Left over</span><span style={{color:leftOver<0?"#f44336":GOLD,fontFamily:"monospace",fontSize:18,fontWeight:"bold"}}>{fmt(leftOver)}</span></div>
    </>:<div style={{fontSize:13,color:S.T.sub}}>Add take-home pay under Settings to see what's left each month.</div>}</div>
  </>);
}

// ── FINANCE HUB — everything above lives behind one nav tab (opt-in via
// Settings) with its own internal section switcher.
const FINANCE_SECTIONS=[
  {id:"overview",label:"Overview",icon:"◈"},
  {id:"accounts",label:"Accounts",icon:"🏦"},
  {id:"debts",label:"Debts",icon:"💳"},
  {id:"budget",label:"Budget",icon:"📊"},
  {id:"goals",label:"Goals",icon:"🎯"},
];
function FinanceHub({profile,accounts,setAccounts,debts,setDebts,expenses,setExpenses,goals,setGoals,S}){
  const [screen,setScreen]=useState("overview");
  const summary=financeSummary({profile,accounts,debts,expenses});
  return(<div>
    <div style={{display:"flex",gap:6,flexWrap:"wrap",marginBottom:16}}>
      {FINANCE_SECTIONS.map(sec=><button key={sec.id} data-section={sec.id} onClick={()=>setScreen(sec.id)} style={{padding:"7px 14px",borderRadius:8,fontSize:12,cursor:"pointer",fontFamily:"Georgia,serif",background:screen===sec.id?GOLD+"22":"transparent",border:`1px solid ${screen===sec.id?GOLD:S.T.border}`,color:screen===sec.id?GOLD:S.T.sub,fontWeight:screen===sec.id?"bold":"normal"}}>{sec.icon} {sec.label}</button>)}
    </div>
    {screen==="overview"&&<OverviewTab summary={summary} accounts={accounts} debts={debts} profile={profile} S={S}/>}
    {screen==="accounts"&&<AccountsTab accounts={accounts} setAccounts={setAccounts} profile={profile} S={S}/>}
    {screen==="debts"&&<DebtsTab debts={debts} setDebts={setDebts} profile={profile} S={S}/>}
    {screen==="budget"&&<BudgetTab expenses={expenses} setExpenses={setExpenses} summary={summary} S={S}/>}
    {screen==="goals"&&<GoalsTab goals={goals} setGoals={setGoals} S={S}/>}
  </div>);
}

export { FinanceHub };
