// ── Main App: state, Firestore load, auth/session, routing ───────────────────
import { useState, useEffect, useRef, useCallback } from "react";
import { store } from "./store";
import { D, DAYS, S, GOLD, TIMEOUT_MS, weekKeyOf, weekKeyOffset, normalizeWeek, todayISO } from "./constants";
import { LoginModal, PublicHomeScreen, SaveStatusBadge, VersionBadge } from "./shared";
import { BradDashboard, MaryBethDashboard, BradynDashboard, ParkerTab, RyderTab } from "./dashboards";
import { TVDisplay } from "./tv";
import { UpkeepDisplay } from "./upkeep";

// ── MAIN APP ──────────────────────────────────────────────────────────────────
export default function App(){
  const [profile,setProfile]=useState(D.profile);
  const [accounts,setAccounts]=useState(D.accounts);
  const [debts,setDebts]=useState(D.debts);
  const [expenses,setExpenses]=useState(D.expenses);
  const [goals,setGoals]=useState(D.goals);
  const [bills,setBills]=useState(D.bills);
  const [billHistory,setBillHistory]=useState(D.billHistory);
  const [mealPlans,setMealPlans]=useState({});
  const [tvMode,setTvMode]=useState(typeof window!=="undefined"&&window.location.hash==="#tv");
  const [upkeepMode,setUpkeepMode]=useState(typeof window!=="undefined"&&window.location.hash==="#upkeep");
  const [upkeep,setUpkeep]=useState({done:{},lawn:[]});
  const [equipment,setEquipment]=useState(null);
  const [shopList,setShopList]=useState(D.shopList);
  const [mealSuggestions,setMealSuggestions]=useState(D.mealSuggestions);
  const [shopRequests,setShopRequests]=useState(D.shopRequests);
  const [auth,setAuth]=useState(D.auth);
  const [chores,setChores]=useState(D.chores);
  const [messages,setMessages]=useState(D.messages);
  const [mealDetails,setMealDetails]=useState({});
  const [appSettings,setAppSettings]=useState(D.appSettings);
  const [shopSettings,setShopSettings]=useState(D.shopSettings);
  const [payAccounts,setPayAccounts]=useState(D.payAccounts);
  const [currentUser,setCurrentUser]=useState(null);
  const [bradynLedger,setBradynLedger]=useState([]);
  const [choreLog,setChoreLog]=useState(D.choreLog||[]);
  const [allowance,setAllowance]=useState(D.allowance||{});
  const [events,setEvents]=useState([]);
  const [mealFavs,setMealFavs]=useState([]);
  const [shopStaples,setShopStaples]=useState([]);
  const [billTemplates,setBillTemplates]=useState([]);
  const [todos,setTodos]=useState(D.todos);
  const [sharedTodos,setSharedTodos]=useState([]);
  const [loginTarget,setLoginTarget]=useState(null);
  const [loaded,setLoaded]=useState(false);
  const lastActivity=useRef(Date.now());
  const timerRef=useRef(null);

  const [loadFailed,setLoadFailed]=useState(false);
  const lastRaw=useRef({});
  const [syncLost,setSyncLost]=useState(false);
  // Re-renders when the date changes, so a TV left on all week moves to the new meal plan.
  const [,setToday]=useState(todayISO);
  useEffect(()=>{const t=setInterval(()=>setToday(todayISO()),60000);return()=>clearInterval(t);},[]);
  useEffect(()=>{
    const apply={
      "fp2:profile":setProfile,"fp2:accounts":setAccounts,"fp2:debts":setDebts,"fp2:expenses":setExpenses,
      "fp2:goals":setGoals,"fp2:bills":setBills,
      "fp2:billHistory":v=>setBillHistory(v||[]),"fp2:billTemplates":v=>setBillTemplates(v||[]),
      "fp2:mealPlans":v=>setMealPlans(v||{}),"fp2:shopList":setShopList,"fp2:mealSuggestions":setMealSuggestions,
      "fp2:shopRequests":setShopRequests,"fp2:auth":v=>setAuth(v||D.auth),"fp2:chores":v=>setChores(v||[]),
      "fp2:messages":v=>setMessages(v||[]),"fp2:mealDetails":v=>setMealDetails(v||{}),
      "fp2:appSettings":v=>setAppSettings({...D.appSettings,...v}),
      "fp2:shopSettings":v=>setShopSettings({...D.shopSettings,...v}),
      "fp2:payAccounts":v=>setPayAccounts({...D.payAccounts,...v}),
      "fp2:bradynLedger":v=>setBradynLedger(v||[]),"fp2:events":v=>setEvents(v||[]),"fp2:mealFavs":v=>setMealFavs(v||[]),
      "fp2:shopStaples":v=>setShopStaples(v||[]),"fp2:todos":v=>setTodos({...D.todos,...v}),
      "fp2:choreLog":v=>setChoreLog(v||[]),"fp2:upkeep":v=>setUpkeep({done:{},lawn:[],...v}),"fp2:equipment":v=>setEquipment(Array.isArray(v)?v:null),"fp2:allowance":v=>setAllowance(v||{}),"fp2:sharedTodos":v=>setSharedTodos(v||[]),
    };
    // The layout tests run with no network and need the app to render anyway.
    if(import.meta.env.MODE==="offline-test"){setLoaded(true);return;}
    let got=false;
    const slow=setTimeout(()=>setLoadFailed(true),15000);
    const stop=store.watch(raw=>{
      Object.entries(apply).forEach(([k,set])=>{
        if(!raw[k]||raw[k]===lastRaw.current[k])return;
        try{set(JSON.parse(raw[k]));lastRaw.current[k]=raw[k];}catch(e){console.error("Unreadable data for",k,e);}
      });
      got=true;clearTimeout(slow);setLoaded(true);
    },e=>{console.error("Firebase load error:",e);clearTimeout(slow);if(got)setSyncLost(true);else setLoadFailed(true);});
    return()=>{clearTimeout(slow);stop();};
  },[]);

  // The sign-in tiles sit low on the public page; without this the dashboard opens scrolled down.
  useEffect(()=>{window.scrollTo(0,0);},[currentUser]);

  const resetActivity=useCallback(()=>{lastActivity.current=Date.now();},[]);
  useEffect(()=>{
    if(!currentUser)return;
    const events=["mousemove","keydown","click","touchstart","scroll"];
    events.forEach(ev=>window.addEventListener(ev,resetActivity));
    timerRef.current=setInterval(()=>{if(Date.now()-lastActivity.current>=TIMEOUT_MS)setCurrentUser(null);},15000);
    return()=>{events.forEach(ev=>window.removeEventListener(ev,resetActivity));clearInterval(timerRef.current);};
  },[currentUser,resetActivity]);

  const handleLogin=userKey=>setLoginTarget(userKey);
  const handleLoginSuccess=(userKey,newPwd)=>{if(newPwd){const upd={...auth,[userKey]:newPwd};setAuth(upd);store.save("fp2:auth",upd);}setCurrentUser(userKey);setLoginTarget(null);lastActivity.current=Date.now();};
  const handleLogout=()=>setCurrentUser(null);

  if(!loaded)return <div style={{...S.page,display:"flex",flexDirection:"column",gap:16,alignItems:"center",justifyContent:"center",textAlign:"center",padding:20,fontSize:18,color:GOLD}}>{loadFailed?<><div>Can't reach the family data. Check the internet connection.</div><button style={S.btn()} onClick={()=>window.location.reload()}>Try Again</button></>:"Loading Family Hub..."}</div>;

  // Derived views of the week-keyed meal plans: this week for every existing
  // screen, next week so Sunday's "tomorrow" crosses the week boundary.
  const curWk=weekKeyOf();
  const mealPlan=normalizeWeek(mealPlans[curWk]);
  const nextWeekPlan=normalizeWeek(mealPlans[weekKeyOffset(curWk,1)]);

  const sharedProps={mealPlan,nextWeekPlan,mealPlans,setMealPlans,mealFavs,setMealFavs,shopStaples,setShopStaples,shopList,setShopList,mealSuggestions,setMealSuggestions,shopRequests,setShopRequests,bills,setBills,billHistory,setBillHistory,billTemplates,setBillTemplates,profile,setProfile,chores,setChores,messages,setMessages,appSettings,setAppSettings,mealDetails,setMealDetails,shopSettings,setShopSettings,payAccounts,setPayAccounts,bradynLedger,setBradynLedger,events,setEvents,todos,setTodos,sharedTodos,setSharedTodos,choreLog,setChoreLog,allowance,setAllowance};
  const enterTv=()=>{setTvMode(true);try{window.history.replaceState(null,"","#tv");}catch(e){}};
  const exitTv=()=>{setTvMode(false);try{window.history.replaceState(null,"",window.location.pathname);}catch(e){}};
  const enterUpkeep=()=>{setUpkeepMode(true);try{window.history.replaceState(null,"","#upkeep");}catch(e){}};
  const exitUpkeep=()=>{setUpkeepMode(false);try{window.history.replaceState(null,"",window.location.pathname);}catch(e){}};

  return(<div style={S.page}>
    <SaveStatusBadge/>
    <VersionBadge/>
    {syncLost&&<div style={{position:"fixed",left:12,right:12,bottom:36,zIndex:3000,display:"flex",gap:12,alignItems:"center",justifyContent:"center",flexWrap:"wrap",background:"#3a1c14",border:"1px solid #f44336",borderRadius:10,padding:12,color:"#fff",fontSize:14}}><span>Updates from other devices have stopped. Reload before changing anything.</span><button style={S.btn()} onClick={()=>window.location.reload()}>Reload</button></div>}
    {loginTarget&&<LoginModal user={loginTarget} auth={auth} onSuccess={pwd=>handleLoginSuccess(loginTarget,pwd)} onClose={()=>setLoginTarget(null)}/>}
    {upkeepMode&&<UpkeepDisplay upkeep={upkeep} setUpkeep={setUpkeep} save={u=>store.save("fp2:upkeep",u)} onExit={exitUpkeep} shopList={shopList} addShop={items=>{const u=[...shopList,...items];setShopList(u);store.save("fp2:shopList",u);}} equipment={equipment} saveEquipment={list=>{setEquipment(list);store.save("fp2:equipment",list);}}/>}
    {!currentUser&&!upkeepMode&&tvMode&&<TVDisplay mealPlan={mealPlan} nextWeekPlan={nextWeekPlan} events={events} shopList={shopList} bills={bills} messages={messages} chores={chores} sharedTodos={appSettings.sharedTodoEnabled?sharedTodos:null} appSettings={appSettings} onExit={exitTv} onLogin={k=>{exitTv();setLoginTarget(k);}}/>}
    {!currentUser&&!tvMode&&!upkeepMode&&<PublicHomeScreen mealPlan={mealPlan} shopList={shopList} setShopList={setShopList} bills={bills} onLogin={handleLogin} appSettings={appSettings} messages={messages} shopSettings={shopSettings} events={events} onTv={enterTv} onUpkeep={enterUpkeep}/>}
    {!upkeepMode&&currentUser==="brad"&&<BradDashboard {...sharedProps} onUpkeep={enterUpkeep} accounts={accounts} setAccounts={setAccounts} debts={debts} setDebts={setDebts} expenses={expenses} setExpenses={setExpenses} goals={goals} setGoals={setGoals} auth={auth} setAuth={setAuth} onLogout={handleLogout}/>}
    {!upkeepMode&&currentUser==="maryBeth"&&<MaryBethDashboard {...sharedProps} onUpkeep={enterUpkeep} accounts={accounts} setAccounts={setAccounts} debts={debts} setDebts={setDebts} expenses={expenses} setExpenses={setExpenses} goals={goals} setGoals={setGoals} onLogout={handleLogout}/>}
    {!upkeepMode&&currentUser==="bradyn"&&<BradynDashboard {...sharedProps} onLogout={handleLogout}/>}
    {!upkeepMode&&currentUser==="parker"&&<ParkerTab {...sharedProps} onLogout={handleLogout}/>}
    {!upkeepMode&&currentUser==="ryder"&&<RyderTab {...sharedProps} onLogout={handleLogout}/>}
  </div>);
}
