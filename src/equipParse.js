// Pulls a tool's or appliance's details out of the text read from a photo of its
// serial plate or its receipt. It only returns what it finds, so a blank stays blank.
const BRANDS=["Simpson","InSinkErator","Aprilaire","Honda","Toro","Craftsman","Ryobi","DeWalt","Milwaukee","Greenworks","EGO","Husqvarna","Troy-Bilt","Cub Cadet","John Deere","Briggs & Stratton","Kobalt","Brinly","Scotts","Stihl","Black+Decker","Worx","Sun Joe","Whirlpool","GE","Samsung","LG","Maytag","Kenmore","Frigidaire","Bosch","KitchenAid","Electrolux","Rheem","Ruud","A.O. Smith","Bradford White","Carrier","Lennox","Trane","Goodman","Bryant","American Standard","Amana","Payne","Honeywell","Dyson","Shark","Bissell","Hoover","Weber","Traeger","Roomba","iRobot"];
const STORES=[["Lowe's",/lowe'?s/i],["The Home Depot",/home\s*depot/i],["Menards",/menards/i],["Costco",/costco/i],["Walmart",/wal-?mart/i],["Target",/\btarget\b/i],["Best Buy",/best\s*buy/i],["Amazon",/amazon/i],["Sam's Club",/sam'?s\s*club/i],["Nebraska Furniture Mart",/nebraska\s*furniture/i],["Tractor Supply",/tractor\s*supply/i],["Ace Hardware",/\bace\b[\s\S]{0,12}hardware/i],["Harbor Freight",/harbor\s*freight/i]];
const MONTHS=["jan","feb","mar","apr","may","jun","jul","aug","sep","oct","nov","dec"];
const pad=n=>String(n).padStart(2,"0");

function toIso(y,m,d){
  y=Number(y);m=Number(m);d=Number(d);
  if(y<100)y+=2000;
  if(m<1||m>12||d<1||d>31||y<1990||y>2100)return"";
  return`${y}-${pad(m)}-${pad(d)}`;
}

function firstDate(t){
  const found=[];
  for(const m of t.matchAll(/\b(\d{1,2})[/-](\d{1,2})[/-](\d{4}|\d{2})\b/g))found.push([m.index,toIso(m[3],m[1],m[2])]);
  for(const m of t.matchAll(/\b(\d{4})-(\d{2})-(\d{2})\b/g))found.push([m.index,toIso(m[1],m[2],m[3])]);
  for(const m of t.matchAll(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})\b/gi))found.push([m.index,toIso(m[3],MONTHS.indexOf(m[1].toLowerCase())+1,m[2])]);
  return found.filter(([,iso])=>iso).sort((a,b)=>a[0]-b[0])[0]?.[1]||"";
}

// The first code after a label that has a digit in it, so "Model Number" isn't read as the model.
function codeAfter(t,label){
  const re=new RegExp(`\\b(?:${label})\\s*(?:no\\.?|number|#)?\\s*[:#.\\-]?\\s*([A-Z0-9][A-Z0-9\\-/.]{2,24})`,"gi");
  for(const m of t.matchAll(re)){const v=m[1].replace(/[.\-/]+$/,"");if(/\d/.test(v))return v.toUpperCase();}
  return"";
}

function readLabel(text,what){
  const t=String(text||"").replace(/[|]/g," ");
  const out={};
  const model=codeAfter(t,"model|mod\\.?|m/n|mdl");
  const serial=codeAfter(t,"serial|ser\\.?|s/n|sn");
  if(model)out.model=model;
  if(serial&&serial!==model)out.serial=serial;
  const brand=BRANDS.find(b=>b.length<=3?new RegExp(`\\b${b}\\b`).test(t):new RegExp(`\\b${b.replace(/[.+&]/g,c=>`\\${c}`)}`,"i").test(t));
  if(brand)out.brand=brand;
  if(what==="receipt"){
    const store=STORES.find(([,re])=>re.test(t));
    if(store)out.where=store[0];
    const date=firstDate(t);
    if(date)out.bought=date;
    const totals=[...t.matchAll(/^(?!.*sub\s*-?\s*total).*\b(?:total|amount due|balance due)\b[^\d\n]*\$?\s*(\d{1,6}(?:,\d{3})*\.\d{2})/gim)];
    if(totals.length)out.price=`$${totals[totals.length-1][1]}`;
  }
  return out;
}

export { readLabel, firstDate };
