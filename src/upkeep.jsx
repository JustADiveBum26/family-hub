// ── HOME & YARD — garage TV kiosk for house and yard upkeep (#upkeep) ─────────
// Only house and yard jobs live here: nothing else from the Hub shows on it.
import { useState, useEffect, useRef } from "react";
import { localISO } from "./constants";
import { loadCityWeather } from "./shared";

// Muted colors on purpose: TVs push saturation, and bright accents are kept for the remote's focus ring.
const YARD="#A8D57A",HOUSE="#92C5E8",LAWN="#E8CF7A",LATE="#F2A65A",SKY="#8EC3FF",TEXT="#F1EDE0",SUB="#A9B3A0",FOCUS="#FFE08A";
const SANS="system-ui,-apple-system,'Segoe UI',Roboto,sans-serif";
const COMO=[{name:"CoMo",lat:38.9517,lon:-92.3341}];
const MONTHS=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const ALL=[1,2,3,4,5,6,7,8,9,10,11,12];
const r=(a,b)=>ALL.filter(m=>m>=a&&m<=b);

// sat = weekend yard work, shown on Saturdays (mowing happens Sat or Sun).
// every = repeats that many days after the last check, all year inside `months`.
// Without it a job is done once per season window (a run of months); d is the
// day of its first month it's planned for, moved to the next Saturday.
const UPKEEP_JOBS=[
  {id:"mow",a:"y",sat:1,t:"Mow the lawn",s:"Mow",every:7,months:r(4,10),note:"About 3.5 inches in spring and fall, 4 inches in summer heat"},
  {id:"trim",a:"y",sat:1,t:"Edge and string-trim",s:"Trim",every:14,months:r(5,9)},
  {id:"weedbeds",a:"y",sat:1,t:"Weed the flower beds",s:"Weed beds",every:14,months:r(4,9)},
  {id:"water",a:"y",sat:1,t:"Water the lawn and beds if it's been dry",s:"Water",every:7,months:r(6,8),note:"About an inch a week, early in the morning"},
  {id:"deadhead",a:"y",sat:1,t:"Deadhead flowers and look for bugs",s:"Deadhead",every:14,months:r(6,8)},
  {id:"leaves",a:"y",sat:1,t:"Mulch-mow or rake the leaves",s:"Leaves",every:7,months:[10,11,12],note:"The big trees drop late, so this runs into December. Don't let leaves sit on the grass into winter."},
  {id:"prune",a:"y",t:"Prune trees and summer shrubs while dormant",s:"Prune",months:[2],d:8,note:"Wait on lilac, forsythia and azalea until after they bloom"},
  {id:"grasses",a:"y",t:"Cut back the ornamental grasses",s:"Cut grasses",months:[2,3],d:22},
  {id:"mowerready",a:"y",t:"Sharpen the blade and tune up the mower",s:"Mower tune-up",months:[3],d:1},
  {id:"beds",a:"y",t:"Clean up the flower beds",s:"Bed cleanup",months:[3],d:8,note:"Cut back old stems and clear out the leaves"},
  {id:"divide",a:"y",t:"Divide crowded summer and fall perennials",s:"Divide",months:[3,4],d:22},
  {id:"hoseon",a:"y",t:"Turn the outdoor faucets back on",s:"Faucets on",months:[4],d:15,note:"After the average last frost, about April 12. Check for leaks."},
  {id:"mulch",a:"y",t:"Put down fresh mulch",s:"Mulch",months:[4,5],d:22,note:"2 to 3 inches, kept off the stems and the siding"},
  {id:"branches",a:"y",t:"Trim branches back from the roof and siding",s:"Branches",months:[5,6],d:15},
  {id:"shrubs",a:"y",t:"Trim the hedges and spring-blooming shrubs",s:"Hedges",months:[6],d:8,note:"Right after they finish blooming"},
  {id:"mowerblade",a:"y",t:"Sharpen the mower blade again",s:"Blade",months:[7],d:1},
  {id:"grubs",a:"y",t:"Check brown patches for grubs",s:"Grubs",months:[7],d:15,note:"The April lawn step has grub control, so this is just a look"},
  {id:"fallseed",a:"y",t:"Aerate and overseed the lawn",s:"Overseed",months:[9],d:1,note:"Early September, so new grass gets a few mows before the October weed and feed"},
  {id:"treeplant",a:"y",t:"Plant trees and shrubs",s:"Plant trees",months:[9,10],d:8},
  {id:"dividefall",a:"y",t:"Divide daylilies, iris and hostas",s:"Divide",months:[9],d:15},
  {id:"gardenclean",a:"y",t:"Cut back the flower beds for winter",s:"Bed cleanup",months:[10,11],d:1},
  {id:"bulbs",a:"y",t:"Plant spring bulbs",s:"Bulbs",months:[10,11],d:15,note:"Tulips, daffodils, crocus"},
  {id:"hoseoff",a:"y",t:"Unhook hoses and drain the outdoor faucets",s:"Faucets off",months:[10,11],d:18,note:"Before the first hard freeze. Average first frost is about October 25."},
  {id:"patio",a:"y",t:"Clean and put away the patio furniture",s:"Patio",months:[10,11],d:25},
  {id:"mowerwinter",a:"y",t:"Winterize the mower",s:"Store mower",months:[11],d:15,note:"Add stabilizer or run the gas out"},
  {id:"snowready",a:"y",t:"Get the shovels and ice melt ready",s:"Snow gear",months:[11],d:22,note:"Use calcium chloride near the grass, not rock salt"},
  {id:"burn",a:"y",t:"Burn the brush pile",s:"Brush pile",months:ALL,note:"The pile from this year's cleanup. Inside city limits you need a same-day permit from the Fire Marshal, weekdays only."},
  {id:"fence",a:"y",t:"Fix or replace the wood picket fence",s:"Fence",months:[3,4,5],d:1,note:"Start with leaning posts and rot at the ground line"},
  {id:"trees",a:"y",t:"Look over the big trees for dead or hanging limbs",s:"Big trees",months:[3],d:1,note:"Easiest to see before the leaves come in"},
  {id:"treesfall",a:"y",t:"Look over the big trees before winter storms",s:"Big trees",months:[9],d:8,note:"Ice on a dead limb is how it ends up on the roof"},
  {id:"porch",a:"h",t:"Sweep and wash the screened patio and deck",s:"Porches",months:[4],d:11},
  {id:"chimney",a:"h",t:"Get the chimney swept and checked",s:"Chimney",months:[9],d:22,note:"Once a year before the first fire"},
  {id:"gutoct",a:"h",t:"Clean the gutters, first round",s:"Gutters 1",months:[11],d:1,note:"Big trees fill them fast in the fall"},
  {id:"filter",a:"h",t:"Change the HVAC filter",s:"HVAC filter",every:60,months:ALL,note:"Yours is 16 x 25 x 1 inch. Every 2 months, sooner if it looks gray."},
  {id:"humidpad",a:"h",t:"Replace the humidifier filter",s:"Humidifier pad",every:365,months:ALL,note:"Aprilaire 600 series. It takes the #35 water panel, once a year."},
  {id:"alarms",a:"h",t:"Test the smoke and CO alarms",s:"Test alarms",every:30,months:ALL},
  {id:"gfci",a:"h",t:"Test the GFCI outlets",s:"GFCI test",every:90,months:ALL,note:"Press Test, then Reset: kitchen, baths, garage, outside"},
  {id:"downspouts",a:"h",t:"Check the downspouts drain away from the house",s:"Downspouts",every:90,months:ALL,note:"Best right after a hard rain"},
  {id:"lightsdown",a:"h",t:"Take down the Christmas lights",s:"Lights down",months:[1],d:1},
  {id:"dryer",a:"h",t:"Clean out the dryer vent",s:"Dryer vent",months:[1],d:8},
  {id:"attic",a:"h",t:"Check the attic for leaks, frost or critters",s:"Attic",months:[1],d:15},
  {id:"quotes",a:"h",t:"Get 3 quotes for siding, soffit and fascia",s:"Siding quotes",months:[1,2,3],d:15},
  {id:"bathcaulk",a:"h",t:"Check the caulk around tubs, showers and sinks",s:"Bath caulk",months:[1],d:22},
  {id:"waterheater",a:"h",t:"Flush the water heater",s:"Water heater",months:[2],d:15,note:"Drain a few gallons to clear out the sediment"},
  {id:"roof",a:"h",t:"Look over the roof and gutters after winter",s:"Roof check",months:[3],d:15},
  {id:"cracks",a:"h",t:"Walk the foundation, driveway and walks for new cracks",s:"Cracks",months:[3],d:22},
  {id:"garage",a:"h",t:"Clean out and organize the garage",s:"Garage",months:[3],d:29},
  {id:"humidoff",a:"h",t:"Turn off the humidifier and close its damper",s:"Humidifier off",months:[4],d:1,note:"For the cooling season"},
  {id:"seams",a:"h",t:"Caulk the siding seams and trim gaps",s:"Siding seams",months:[4,5],d:4,note:"Needs a dry day above 50°F"},
  {id:"acservice",a:"h",t:"AC check before summer",s:"AC check",months:[4],d:8,note:"Clear 2 feet around the outside unit and hose off the fins"},
  {id:"deckcheck",a:"h",t:"Check both decks: boards, railings and stairs",s:"Deck check",months:[4],d:15},
  {id:"gutspring",a:"h",t:"Clean the gutters",s:"Gutters",months:[4,5],d:22,note:"Spring seeds and debris"},
  {id:"screens",a:"h",t:"Clean and fix the window, door and porch screens",s:"Screens",months:[4],d:25,note:"Includes the screened deck and the screened patio"},
  {id:"wash",a:"h",t:"Power wash the siding, driveway and walks",s:"Power wash",months:[5],d:1,note:"Go easy on the soft siding"},
  {id:"grill",a:"h",t:"Clean the grill and check the gas hose",s:"Grill",months:[5],d:8},
  {id:"windows",a:"h",t:"Wash the windows",s:"Windows",months:[5],d:15},
  {id:"deckseal",a:"h",t:"Power wash and stain both decks",s:"Stain decks",months:[4,5,6],d:22,note:"Due this year. Needs two dry days between 50 and 90°F."},
  {id:"outlights",a:"h",t:"Check the outside lights and bulbs",s:"Outside lights",months:[6],d:1},
  {id:"wasps",a:"h",t:"Look for wasp nests under the eaves and deck",s:"Wasp nests",months:[6,7],d:15},
  {id:"acdrain",a:"h",t:"Flush the AC drain line",s:"AC drain",months:[7],d:8,note:"A cup of vinegar down the line keeps it from clogging"},
  {id:"garagedoor",a:"h",t:"Lube the garage door and test the auto-reverse",s:"Garage door",months:[8],d:8},
  {id:"trimpaint",a:"h",t:"Touch up caulk and paint on the trim",s:"Trim paint",months:[8],d:22},
  {id:"sidingcheck",a:"h",t:"Check the siding for soft or swollen spots",s:"Siding check",months:[9],d:15},
  {id:"weatherstrip",a:"h",t:"Check the door weatherstripping and window seals",s:"Weatherstrip",months:[9,10],d:22},
  {id:"heatservice",a:"h",t:"Furnace check before winter",s:"Furnace",months:[10],d:1},
  {id:"humidon",a:"h",t:"Turn the humidifier back on and open its damper",s:"Humidifier on",months:[10],d:8,note:"Around 35% inside. Turn it down if the windows fog up."},
  {id:"fans",a:"h",t:"Switch the ceiling fans to clockwise",s:"Ceiling fans",months:[10],d:15},
  {id:"mice",a:"h",t:"Seal the gaps where mice get in",s:"Mouse-proof",months:[10],d:22,note:"Garage door seal, pipe holes, dryer vent flap"},
  {id:"batteries",a:"h",t:"Change the smoke and CO alarm batteries",s:"Alarm batteries",months:[11],d:1,note:"Check the fire extinguisher gauge too"},
  {id:"lightsup",a:"h",t:"Put up the Christmas lights",s:"Lights up",months:[11],d:22},
  {id:"gutfall",a:"h",t:"Clean the gutters, second round",s:"Gutters 2",months:[12],d:1,note:"After the last leaves drop"},
  {id:"pipes",a:"h",t:"Insulate pipes in the cold spots",s:"Pipes",months:[12],d:8,note:"Garage and outside walls"},
];
// Checks made before this page kept track of them.
const SEED_DONE={humidpad:"2026-12-10"};
// The neighbor's 5-step program (2027 season), each step in the first week of its month.
// Numbers are straight off his sheet: lb per acre, lb per 1,000 sq ft, bags to use,
// and lb of nitrogen (n) and potassium (k) per 1,000 sq ft. Costs stay off this page.
const FEED32=["Use the bag's spreader setting for 6.9 lb per 1,000 sq ft","Do the edges first, then go back and forth with a little overlap","Water it in with about half an inch within a few days, or put it down before a rain","Sweep granules off the driveway and walks back into the grass"];
const WEEDFEED=["Spread it on damp grass, like morning dew, so it sticks to the weeds","Use the bag's spreader setting for 4 lb per 1,000 sq ft, edges first","Don't water or mow for 24 hours, and skip it if rain is coming","Sweep granules off the driveway and walks back into the grass"];
const FUNGI=["Don't mow 2 days before or 2 days after","Use the bag's spreader setting for 4 lb per 1,000 sq ft, edges first","Wait 24 hours before you water","Sweep granules off the driveway and walks back into the grass"];
const LAWN_PLAN=[
  {id:"lawn1",start:"04-01",end:"04-07",short:"Lawn step 1",step:"Pro 32-0-5 with Dimension and Acelepryn",what:"Crabgrass preventer, grub control and feed",npk:"32-0-5",bag:50,acre:300,rate:6.9,yard:63,bags:1.3,n:2.21,k:0.35,how:FEED32},
  {id:"lawn2",start:"05-01",end:"05-07",short:"Lawn step 2",step:"Pro 15-0-8 with Millennium",what:"Weed and feed",npk:"15-0-8",bag:40,acre:174,rate:4,yard:37,bags:0.9,n:0.6,k:0.32,how:WEEDFEED},
  {id:"lawn3",start:"06-01",end:"06-07",short:"Lawn step 3",step:"Headway fungicide",what:"Keeps brown patch away",npk:null,bag:30,acre:174,rate:4,yard:37,bags:1.2,how:FUNGI},
  {id:"lawn4",start:"07-01",end:"07-07",short:"Lawn step 4",step:"Headway fungicide",what:"Second dose for the summer heat",npk:null,bag:30,acre:174,rate:4,yard:37,bags:1.2,how:FUNGI},
  {id:"lawn5",start:"10-01",end:"10-07",short:"Lawn step 5",step:"Pro 15-0-8 with Millennium",what:"Fall weed and feed",npk:"15-0-8",bag:40,acre:174,rate:4,yard:37,bags:0.9,n:0.6,k:0.32,how:WEEDFEED},
].map(x=>({...x,note:`${x.what}. ${x.rate} lb per 1,000 sq ft, about ${x.yard} lb for your yard (${x.bags} bags of ${x.bag} lb).`}));
const LAWN_TOTALS={n:3.41,k:0.99,buy:"2 bags Pro 32-0-5, 2 bags Pro 15-0-8, 3 bags Headway"};
const LAWN_SEASON="2027",LAWN_AREA="0.21 acre, about 9,150 sq ft";
const FROST=[{md:"04-12",x:"Avg last frost"},{md:"10-25",x:"Avg first frost"}];

// Sizes, models and parts for this house, so nobody has to go look.
const HOME_INFO=[
  {group:"Heating and air",rows:[
    ["Furnace filter","16 x 25 x 1 inch. Every 2 months."],
    ["Humidifier","Aprilaire 600 series"],
    ["Humidifier pad","Aprilaire #35 water panel. Once a year."],
    ["Water heater","Gas. No water softener."],
    ["Fireplace","Yes. Chimney swept once a year."],
    ["Kitchen","No range hood. Ceiling exhaust fan only."],
  ]},
  {group:"Outside",rows:[
    ["Decks","Big screened wood deck, plus an open wood deck"],
    ["Patio","Screened, concrete floor, downstairs"],
    ["Fence","Wood picket"],
    ["Trees","2 large in front, several large in back"],
    ["Lawn","0.21 acre, about 9,150 sq ft"],
    ["Mow day","Saturday or Sunday"],
    ["Not here","Sump pump, sprinklers, snow blower"],
  ]},
];
// Common things to fill in next.
const HOME_INFO_TODO=["Mower make and model","Spreader model","Smoke alarm battery type","Deck stain brand and color","Paint colors"];

const DAY=86400000;
const atNoon=iso=>new Date(iso+"T12:00:00");
// First day of the run of months (wrapping past January) that holds `now`.
function windowStart(months,now){
  let m=now.getMonth()+1,y=now.getFullYear(),n=0;
  while(n<11){const p=m===1?12:m-1;if(!months.includes(p))break;m=p;if(m===12)y--;n++;}
  return new Date(y,m-1,1);
}
function windowEndMonth(months,now){
  let m=now.getMonth()+1,n=0;
  while(n<11){const nx=m===12?1:m+1;if(!months.includes(nx))break;m=nx;n++;}
  return m;
}
function jobState(job,done,now){
  if(!job.months.includes(now.getMonth()+1))return null;
  const last=done[job.id]?.on;
  // A one-time job (on = its date) shows in its own month, or until it's done if that month has passed.
  if(job.on){const cur=localISO(now).slice(0,7),mo=job.on.slice(0,7);if(last)return last.slice(0,7)===cur?"done":null;return mo===cur?"due":mo<cur?"late":null;}
  if(job.every){if(!last)return"due";return(now-atNoon(last))/DAY>=job.every-0.5?"due":"done";}
  const ws=windowStart(job.months,now);
  if(last&&atNoon(last)>=ws)return"done";
  return windowEndMonth(job.months,now)===now.getMonth()+1&&ws.getMonth()!==now.getMonth()?"late":"due";
}
// Quick how-to for each job, shown when it's opened on the TV.
const HOW={
  mow:{need:"Mower, gas, ear protection",steps:["Pick up sticks and toys first","Set the deck to 3.5 inches, 4 in July and August","Leave the clippings, they feed the lawn"]},
  trim:{need:"String trimmer, edger, blower",steps:["Edge the driveway and walks","Trim around the beds, fence and trees","Blow the clippings back into the grass"]},
  weedbeds:{need:"Gloves, hand weeder, bucket",steps:["Pull weeds after a rain when roots come out easy","Get the root, not just the top","Fill thin mulch spots while you're there"]},
  water:{need:"Hose, sprinkler, an empty tuna can",steps:["Check the forecast and rain first","Water early in the morning, not at night","Run it until about an inch collects in the can"]},
  deadhead:{need:"Pruners, bucket",steps:["Snip spent blooms down to the next leaf","Look under the leaves for bugs or spots","Pull any plant that's dying so it doesn't spread"]},
  leaves:{need:"Mower or rake, tarp, yard bags",steps:["Mulch-mow them when they're dry","If they pile up past an inch, rake and bag","Keep them out of the gutters and drains"]},
  prune:{need:"Pruners, loppers, pruning saw",steps:["Cut dead, broken and crossing branches","Cut just outside the collar, not flush with the trunk","Leave lilac, forsythia and azalea until after they bloom"]},
  grasses:{need:"Hedge trimmer, bungee cord, gloves",steps:["Wrap the clump with a bungee","Cut it to 4 to 6 inches","Do it before the new green shoots get tall"]},
  mowerready:{need:"Blade wrench, file, oil, spark plug, air filter",steps:["Pull the spark plug wire first","Sharpen or swap the blade","Change the oil, plug and air filter"]},
  beds:{need:"Pruners, rake, yard bags",steps:["Cut last year's stems to the ground","Rake out leaves gently around new shoots","Bag it or add it to the burn pile"]},
  divide:{need:"Spade, old knife, compost",steps:["Dig the clump on a cool, cloudy day","Split it into fist-size pieces with roots","Replant right away and water well"]},
  hoseon:{need:"Hose, spare washers",steps:["Wait until the hard freezes are done","Open the valve inside, then the faucet outside","Check for drips inside the wall and at the hose"]},
  mulch:{need:"Mulch (a 2 cu ft bag covers 8 sq ft), wheelbarrow, rake",steps:["Weed and edge the beds first","Spread it 2 to 3 inches deep","Keep it back from stems and the siding"]},
  branches:{need:"Pole saw, loppers, ladder",steps:["Keep branches 6 to 10 feet off the roof","Clear anything touching the siding","Big limbs over the house are a job for a tree service"]},
  shrubs:{need:"Hedge trimmer, tarp",steps:["Trim right after they finish blooming","Keep the bottom wider than the top so it gets light","Don't take off more than a third"]},
  mowerblade:{need:"Blade wrench, file",steps:["Pull the spark plug wire","Take off the blade and sharpen it","Balance it on a nail before it goes back on"]},
  grubs:{need:"Spade",steps:["Cut a square foot of sod on a brown spot","Peel it back and count the white C-shaped grubs","5 or more is worth asking about a treatment"]},
  fallseed:{need:"Core aerator (rental), tall fescue seed, spreader",steps:["Mow a little short and bag the clippings","Aerate, then spread seed in two directions","Keep the top inch damp every day until it's up"]},
  treeplant:{need:"Shovel, mulch, hose",steps:["Dig 2 to 3 times wider than the root ball, not deeper","Set the top of the root ball even with the ground","Water deeply once a week until the ground freezes"]},
  dividefall:{need:"Spade, old knife",steps:["Dig the clump once it's done blooming","Split it into pieces with a few shoots each","Replant and water well"]},
  gardenclean:{need:"Pruners, yard bags",steps:["Cut spent stems down after a hard frost","Leave coneflower and grass seed heads for the birds","Haul the cuttings to the brush pile"]},
  bulbs:{need:"Bulbs, trowel or a drill auger",steps:["Plant once the soil cools","Pointy end up, 3 times as deep as the bulb is tall","Water once after planting"]},
  hoseoff:{need:"Faucet covers",steps:["Unhook every hose and drain it","Shut the inside valve, then open the faucet outside to drain","Put a cover on each faucet"]},
  patio:{need:"Hose, soap, bins",steps:["Wash and dry the furniture","Store the cushions inside so they don't mildew","Cover or stack the rest"]},
  mowerwinter:{need:"Fuel stabilizer, oil",steps:["Add stabilizer and run it 5 minutes, or run it dry","Scrape under the deck","Change the oil and park it dry"]},
  snowready:{need:"Shovels, ice melt",steps:["Stock calcium chloride ice melt","Put the shovels by the door","Check the shovel blades for cracks"]},
  burn:{need:"Phone, hose, rake",steps:["Call the Fire Marshal's office on a weekday for a same-day permit","Pick a calm, dry day and check the wind before you light it","Keep the hose and a rake close, stay with it until it's out"]},
  fence:{need:"Level, screws, spare pickets, post mix",steps:["Walk the fence and mark loose pickets and leaning posts","Call 811 before digging any new posts","Fix a few sections, or get quotes if most of it is gone"]},
  trees:{need:"Binoculars",steps:["Look for dead limbs, cracks and loose bark","Check limbs hanging over the house, deck and fence","Big limbs up high are a job for a tree service"]},
  treesfall:{need:"Binoculars",steps:["Look for dead limbs, cracks and loose bark","Check limbs hanging over the house, deck and fence","Big limbs up high are a job for a tree service"]},
  porch:{need:"Broom, hose, soap",steps:["Sweep out the leaves and webs","Wash the floors and wipe the screens","Look for torn screen and loose trim"]},
  chimney:{need:"Flashlight",steps:["Book a chimney sweep for early fall","Open the damper and check it moves freely","Test the smoke and CO alarms near the fireplace"]},
  gutoct:{need:"Ladder, gloves, bucket",steps:["Scoop out the leaves","Flush with a hose","Check the downspouts run clear"]},
  filter:{need:"16 x 25 x 1 inch filter",steps:["Turn the system off","Slide the old one out","New one in with the arrow pointing toward the furnace"]},
  humidpad:{need:"Aprilaire #35 water panel",steps:["Shut the water and power to the humidifier","Open the cover and swap the pad","Check the drain line is clear, then turn it back on"]},
  alarms:{need:"Step stool",steps:["Press and hold the test button on each one","Make sure every one is loud","Replace any alarm over 10 years old"]},
  gfci:{need:"Nothing",steps:["Press Test, the outlet should go dead","Press Reset to bring it back","If it won't trip or reset, replace it"]},
  downspouts:{need:"Nothing, or extensions and splash blocks",steps:["Look at them during or right after a rain","Water should land 4 to 6 feet out from the house","Fix or add extensions where it puddles"]},
  lightsdown:{need:"Ladder, bins",steps:["Take them down on a dry day","Wrap each strand so it doesn't tangle","Toss any strand that's out"]},
  dryer:{need:"Dryer vent brush kit, shop vac",steps:["Unplug the dryer and pull it out","Brush the duct from inside and from the outside flap","Make sure the outside flap opens and closes"]},
  attic:{need:"Flashlight",steps:["Look for wet spots or frost under the roof deck","Look for droppings or chewed insulation","Make sure the vents aren't blocked"]},
  quotes:{need:"Notes on what you want",steps:["Ask for siding, soffit and fascia, not gutters","Get it in writing with materials and warranty","Compare 3 before you pick"]},
  bathcaulk:{need:"Caulk, utility knife",steps:["Look for cracks, gaps or mold in the caulk","Cut out the bad caulk and clean the spot","Run a new bead and let it cure a day"]},
  waterheater:{need:"Garden hose, bucket",steps:["Turn the gas control knob to Pilot","Hook a hose to the drain valve and run a few gallons outside","Close the valve, turn it back on and check for a blue flame"]},
  roof:{need:"Binoculars",steps:["Look from the ground for missing or lifted shingles","Check the flashing around vents and the chimney","Look in the attic for water stains"]},
  cracks:{need:"Phone for photos",steps:["Walk around the house and driveway","Take a photo of any new crack with a coin for size","Seal small ones. A crack that keeps growing needs a pro."]},
  garage:{need:"Bins, trash bags",steps:["Clear one wall at a time","Toss or donate what you didn't use last year","Put the yard tools up front for spring"]},
  humidoff:{need:"Nothing",steps:["Turn the humidistat to off","Close the bypass damper on the duct","Shut the water valve to the humidifier"]},
  seams:{need:"Exterior caulk, caulk gun, utility knife",steps:["Pick a dry day above 50°F","Cut out the cracked caulk","Run a new bead in the seams and around the trim"]},
  acservice:{need:"Hose",steps:["Shut off power at the outside disconnect","Clear 2 feet around the unit and gently rinse the fins","On the first warm day, run it and check it cools"]},
  deckcheck:{need:"Screwdriver, screws",steps:["Push a screwdriver into boards. Soft means rot.","Shake the railings and stairs","Swap popped nails for screws"]},
  gutspring:{need:"Ladder, gloves, bucket, hose",steps:["Scoop out the debris","Flush with a hose and watch the downspouts run","Seal any leaking seams"]},
  screens:{need:"Screen patch kit, brush",steps:["Wash the screens with soapy water","Patch small holes, rescreen big tears","Check the window and door seals"]},
  wash:{need:"Pressure washer, siding cleaner",steps:["Wide tip and low pressure on the siding","Spray down, never up under the laps","Use a surface cleaner on the driveway and walks"]},
  grill:{need:"Grill brush, soapy water",steps:["Burn it off and scrub the grates","Brush soapy water on the gas hose. Bubbles mean a leak.","Empty the grease tray"]},
  windows:{need:"Squeegee, bucket, soap",steps:["Wash the outside first","Clean the tracks and sills","Look for fogged glass or bad seals"]},
  deckseal:{need:"Pressure washer, deck cleaner, stain, brush or roller",steps:["Wash with low pressure and let it dry 2 days","Check for 2 more dry days in the forecast","Roll on a thin coat, one board run at a time"]},
  outlights:{need:"Bulbs, ladder",steps:["Turn them on at dusk and walk around","Swap dead bulbs","Check the timers and motion sensors"]},
  wasps:{need:"Wasp spray",steps:["Check the eaves, deck and soffit corners","Spray at dusk when they've settled","Knock the nest down the next day"]},
  acdrain:{need:"A cup of vinegar",steps:["Find the drain line by the indoor unit","Pour the vinegar in the access port","Make sure water drips out the far end"]},
  garagedoor:{need:"Garage door lube, a 2x4",steps:["Spray the rollers, hinges and springs","Close the door on a 2x4 lying flat. It should reverse.","Check the bottom seal"]},
  trimpaint:{need:"Caulk, exterior paint, brush",steps:["Look for peeling paint and open joints","Caulk the gaps, then spot paint","Watch for soft wood under the paint"]},
  sidingcheck:{need:"Screwdriver, phone for photos",steps:["Press on the bottom edges and around windows","Take photos of soft or swollen spots","Add them to the siding quote list"]},
  weatherstrip:{need:"Weatherstripping, door sweep",steps:["Close each door on a sheet of paper. If it slides out easy, it leaks.","Replace torn weatherstrip","Add a door sweep where light shows underneath"]},
  heatservice:{need:"Shop vac, a new 16 x 25 x 1 filter",steps:["Turn off the power and gas to the furnace","Vacuum the burner area and the blower","New filter in, then test the CO alarm near the furnace"]},
  humidon:{need:"A new pad if it's due",steps:["Open the water valve and the bypass damper","Set the humidistat around 35%","Turn it down on very cold nights if the windows fog"]},
  fans:{need:"Nothing",steps:["Flip the direction switch on the fan","Run it clockwise on low to push warm air down"]},
  mice:{need:"Steel wool, caulk, door seal",steps:["Check the garage door bottom seal","Stuff steel wool in pipe gaps and caulk over it","Make sure the dryer vent flap closes"]},
  batteries:{need:"9-volt or AA batteries",steps:["Swap the batteries in every alarm","Test each one","Check the fire extinguisher needle is in the green"]},
  lightsup:{need:"Ladder, clips, timer",steps:["Test the strands on the ground first","Hang them with clips, not nails","Put them on a timer"]},
  gutfall:{need:"Ladder, gloves, bucket",steps:["Wait for the last leaves to drop","Scoop it out and flush with a hose","Make sure the downspouts run clear before winter"]},
  pipes:{need:"Foam pipe insulation, tape",steps:["Find the pipes on outside walls and in the garage","Wrap them in foam","On nights below 15°F, drip those faucets"]},
};
const LAWN_HOW={need:"Spreader, the bag for this step",steps:["Use the bag's spreader setting for this step's rate","Go around the edges first, then back and forth","Sweep any granules off the driveway into the grass"]};
// For a step that has its own tips (the 5-step plan), use them.
const lawnHow=s=>s?.how?{need:`Spreader, ${s.yard} lb of ${s.step} (${s.bags} bags of ${s.bag} lb), broom`,steps:s.how}:LAWN_HOW;
// Things you buy and run out of, for the one-tap "Add to shopping list". Tools you own are left out.
const BUY={mowerready:["Mower oil","Spark plug","Mower air filter"],hoseon:["Hose washers"],mulch:["Mulch"],fallseed:["Tall fescue seed"],bulbs:["Spring bulbs"],hoseoff:["Faucet covers"],
  mowerwinter:["Fuel stabilizer","Mower oil"],snowready:["Ice melt"],fence:["Spare pickets","Post mix"],filter:["Furnace filter 16 x 25 x 1"],humidpad:["Aprilaire #35 water panel"],
  dryer:["Dryer vent brush kit"],bathcaulk:["Bathroom caulk"],seams:["Exterior caulk"],screens:["Screen patch kit"],wash:["Siding cleaner"],deckseal:["Deck cleaner","Deck stain"],
  outlights:["Outdoor light bulbs"],wasps:["Wasp spray"],acdrain:["White vinegar"],garagedoor:["Garage door lube"],trimpaint:["Exterior caulk","Exterior paint"],
  weatherstrip:["Weatherstripping","Door sweep"],heatservice:["Furnace filter 16 x 25 x 1"],mice:["Steel wool"],batteries:["Smoke alarm batteries"],pipes:["Foam pipe insulation"],
  leaves:["Yard waste bags"],beds:["Yard waste bags"],gardenclean:["Yard waste bags"]};
// Which forecast matters for a job: cut = needs a dry day, seal = two dry days above 50°, feed/seed = rain helps, water = skip if rain, freeze = beat the cold.
const WXKIND={mow:"cut",trim:"cut",leaves:"cut",weedbeds:"cut",mulch:"cut",shrubs:"cut",branches:"cut",gardenclean:"cut",patio:"cut",porch:"cut",windows:"cut",gutspring:"cut",gutfall:"cut",gutoct:"cut",
  deckseal:"seal",wash:"seal",trimpaint:"seal",seams:"seal",fallseed:"seed",bulbs:"seed",treeplant:"seed",water:"water",hoseoff:"freeze",pipes:"freeze",mowerwinter:"freeze",snowready:"freeze"};
const ICON={fence:"🪵",trees:"🌳",treesfall:"🌳",porch:"🧹",chimney:"🧱",gutoct:"🍂",mow:"🚜",trim:"✂️",weedbeds:"🌱",water:"💧",deadhead:"🌸",leaves:"🍂",gardenplan:"📝",prune:"🪚",grasses:"🌾",mowerready:"🔧",beds:"🧹",plantcool:"🥬",divide:"🪴",hoseon:"🚰",mulch:"🪵",plantwarm:"🍅",branches:"🌳",shrubs:"✂️",mowerblade:"🔧",grubs:"🐛",fallveg:"🥬",fallseed:"🌱",treeplant:"🌳",dividefall:"🪴",gardenclean:"🧹",bulbs:"🌷",hoseoff:"🚰",patio:"🪑",mowerwinter:"🚜",snowready:"❄️",burn:"🔥",filter:"🌀",humidpad:"💦",alarms:"🚨",gfci:"🔌",downspouts:"🌧️",hood:"🍳",lightsdown:"🎄",dryer:"👕",attic:"🔦",quotes:"📋",bathcaulk:"🛁",waterheater:"🔥",sump:"🪣",roof:"🏠",cracks:"🔍",garage:"🧰",humidoff:"💦",seams:"🔫",acservice:"❄️",deckcheck:"🪵",gutspring:"🍃",screens:"🪟",wash:"💦",grill:"🍖",windows:"🪟",deckseal:"🪵",outlights:"💡",wasps:"🐝",acdrain:"💧",garagedoor:"🚪",trimpaint:"🖌️",sidingcheck:"🔍",weatherstrip:"🚪",heatservice:"🔥",humidon:"💦",fans:"🌀",mice:"🐭",batteries:"🔋",lightsup:"🎄",gutfall:"🍂",pipes:"🧊"};

// "MM-DD" strings, as the lawn program's dates are given.
const mdOf=d=>`${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
const mdLabel=md=>{const[m,d]=md.split("-").map(Number);return`${MONTHS[m-1]} ${d}`;};
const addDays=(d,n)=>{const x=new Date(d);x.setDate(x.getDate()+n);return x;};
// Planned day for a seasonal job: the first Saturday on or after day d, kept inside its month.
function plannedDate(y,m,d){
  const last=new Date(y,m,0).getDate();
  const x=new Date(y,m-1,Math.min(d||1,last),12);
  x.setDate(x.getDate()+(6-x.getDay()+7)%7);
  if(x.getMonth()!==m-1)x.setDate(x.getDate()-7);
  return x;
}
// Everything that lands on a day of one month: iso date -> [{k,id,label,c,st}].
// True when month m starts a run of the job's months (so Mar-May plans in March, and Mar + Sep plans twice).
const ordinal=n=>n+(n%10===1&&n!==11?"st":n%10===2&&n!==12?"nd":n%10===3&&n!==13?"rd":"th");
// "Mar to May, Sep" — each run of months, with Oct-Dec-Jan-Feb kept together across the new year.
const monthsLabel=months=>{const runs=[];ALL.filter(m=>runStart(months,m)).forEach(m=>{let e=m;while(months.includes(e===12?1:e+1)&&(e===12?1:e+1)!==m)e=e===12?1:e+1;runs.push(e===m?MONTHS[m-1]:`${MONTHS[m-1]} to ${MONTHS[e-1]}`);});return runs.join(", ")||"Any time of year";};
const runStart=(months,m)=>months.includes(m)&&!months.includes(m===1?12:m-1);
function monthEvents(y,m,done,lawn,now,snooze={},jobs=UPKEEP_JOBS){
  const ev={},put=(d,e)=>{const k=localISO(d);(ev[k]=ev[k]||[]).push(e);};
  const first=new Date(y,m-1,1,12),last=new Date(y,m,0,12),today=atNoon(localISO(now));
  const inView=d=>d>=first&&d<=last;
  jobs.forEach(j=>{
    const c=j.a==="y"?YARD:HOUSE,lastOn=done[j.id]?.on,sn=snooze[j.id]&&atNoon(snooze[j.id]),base={id:j.id,icon:ICON[j.id]||j.icon,label:j.s,c};
    (done[j.id]?.all||(lastOn?[lastOn]:[])).forEach(o=>{if(inView(atNoon(o)))put(atNoon(o),{...base,k:j.id+"d"+o,st:"done"});});
    if(j.on){if(!lastOn){const d=atNoon(j.on),t=d<today?today:d;if(inView(t))put(t,{...base,k:j.id,st:d<today?"late":"due"});}return;}
    if(j.every){
      let d=lastOn?addDays(atNoon(lastOn),j.every):today;
      // Weekend jobs: Saturday or Sunday both count, so Sunday isn't late. After a catch-up day, the next one is the coming Saturday.
      const wk=j.sat?addDays(d,(6-d.getDay()+7)%7):d;
      if(j.sat&&wk<today&&addDays(wk,1)>=today&&!(sn&&sn>today)){if(j.months.includes(today.getMonth()+1)&&inView(today))put(today,{...base,k:j.id,st:"due"});d=addDays(today,j.every-6);}
      else if(wk<today){const t=sn&&sn>today?sn:today;if(j.months.includes(t.getMonth()+1)&&inView(t))put(t,{...base,k:j.id,st:t>today?"due":"late"});d=addDays(t,j.sat?Math.max(1,j.every-6):j.every);}
      else if(sn&&sn>d)d=sn;
      // Weekend yard work (sat) lands on the Saturday on or after its due day.
      for(let i=0;i<400&&d<=last;i++,d=addDays(d,j.every)){const p=j.sat?addDays(d,(6-d.getDay()+7)%7):d;if(inView(p)&&j.months.includes(p.getMonth()+1)&&localISO(p)!==lastOn)put(p,{...base,k:j.id+i,st:"due"});}
      return;
    }
    if(j.months.length===12||!runStart(j.months,m))return;
    let d=plannedDate(y,m,j.d);const ok=lastOn&&atNoon(lastOn)>=new Date(y,m-1,1);
    if(sn&&sn>d)d=sn;
    if(!ok&&inView(d))put(d,{...base,k:j.id,st:d<today?"late":"due"});
  });
  lawn.forEach(s=>{const d=atNoon(`${y}-${s.start}`);if(!inView(d))return;const on=done[s.id]?.on,isDone=on&&on.slice(0,4)===String(y);put(isDone?atNoon(on):d,{id:s.id,icon:"🌿",k:s.id,label:s.short||s.step,c:LAWN,st:isDone?"done":"lawn"});});
  FROST.forEach(f=>{const d=atNoon(`${y}-${f.md}`);if(inView(d))put(d,{k:f.md,icon:"❄️",label:f.x,c:SKY,st:"mark"});});
  return ev;
}

// Arrow keys move focus to the nearest button in that direction, since most TV
// browsers send the remote's D-pad as arrow keys but don't move focus on their own.
function moveFocus(scope,key){
  const dir={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[key];
  const all=[...scope.querySelectorAll("button:not([disabled]),input")].filter(b=>b.offsetParent!==null);
  if(!all.length)return false;
  const cur=document.activeElement;
  if(!all.includes(cur)){all[0].focus();return true;}
  const r=cur.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;
  let best=null,bs=Infinity;
  all.forEach(b=>{if(b===cur)return;const q=b.getBoundingClientRect(),dx=q.left+q.width/2-cx,dy=q.top+q.height/2-cy;
    const along=dx*dir[0]+dy*dir[1],across=Math.abs(dx*dir[1]+dy*dir[0]);
    if(along<=4)return;const sc=along+across*2.5;if(sc<bs){bs=sc;best=b;}});
  if(best){best.focus();best.scrollIntoView({block:"nearest",inline:"nearest"});}
  return true;
}

function UpkeepDisplay({upkeep,setUpkeep,save,onExit,shopList,addShop}){
  const [now,setNow]=useState(new Date());
  const [wx,setWx]=useState(null);
  const [open,setOpen]=useState(null); // {kind:"job"|"month"|"day"|"lawn"|"info"|"add",...}; back = the popup to return to
  const [form,setForm]=useState(null),[confirmDel,setConfirmDel]=useState(null),[log,setLog]=useState(null),[edit,setEdit]=useState(null),[infoEdit,setInfoEdit]=useState(null),[pickSnooze,setPickSnooze]=useState(null),[addDate,setAddDate]=useState("");
  const [size,setSize]=useState(()=>({w:window.innerWidth,h:window.innerHeight}));
  const rootRef=useRef(null),panelRef=useRef(null),pushed=useRef(false),lastFocus=useRef(null);
  useEffect(()=>{const id=setInterval(()=>setNow(new Date()),30000);return()=>clearInterval(id);},[]);
  useEffect(()=>{
    const up=()=>setSize({w:window.innerWidth,h:window.innerHeight});
    window.addEventListener("resize",up);window.addEventListener("orientationchange",up);
    return()=>{window.removeEventListener("resize",up);window.removeEventListener("orientationchange",up);};
  },[]);
  useEffect(()=>{let live=true;const get=()=>loadCityWeather(COMO[0]).then(d=>{if(live)setWx(d);}).catch(()=>{});get();const id=setInterval(get,30*60*1000);return()=>{live=false;clearInterval(id);};},[]);
  // A popup gets its own history entry so the remote's Back button closes it instead of leaving the page.
  const show=o=>{lastFocus.current=document.activeElement;if(!pushed.current){window.history.pushState({upkeepPopup:true},"");pushed.current=true;}setOpen(o);};
  const close=()=>{if(pushed.current)window.history.back();else setOpen(null);};
  const goBack=()=>{setConfirmDel(null);if(open?.back)setOpen(open.back);else close();};
  useEffect(()=>{const pop=()=>{pushed.current=false;setOpen(null);};window.addEventListener("popstate",pop);return()=>window.removeEventListener("popstate",pop);},[]);
  useEffect(()=>{
    if(open){const b=panelRef.current?.querySelector("[data-first]")||panelRef.current?.querySelector("button");b&&b.focus();if(["add","log","edit","review"].includes(open.kind)||infoEdit)return;const id=setTimeout(close,3*60*1000);return()=>clearTimeout(id);}
    const back=lastFocus.current;if(back&&document.contains(back))back.focus();
    else if(!rootRef.current?.contains(document.activeElement))rootRef.current?.querySelector("[data-open]")?.focus();
  },[open?.kind,open?.id,open?.off,open?.iso,open?.i,!!infoEdit]);
  useEffect(()=>{
    const key=e=>{
      // Typing in a box: Backspace deletes and left/right move the cursor, not the page.
      const typing=e.target?.tagName==="INPUT";
      if(open&&(e.key==="Escape"||e.key==="GoBack"||(e.key==="Backspace"&&!typing))){e.preventDefault();goBack();return;}
      if(typing&&(e.key==="ArrowLeft"||e.key==="ArrowRight"))return;
      if(e.key.startsWith("Arrow")){const scope=open?panelRef.current:rootRef.current;if(scope&&moveFocus(scope,e.key))e.preventDefault();}
    };
    window.addEventListener("keydown",key);return()=>window.removeEventListener("keydown",key);
  });
  // Laid out for 1280×720 and scaled, so a 1080p or 4K TV gets bigger type, not more empty space.
  // On a phone (narrow screen) it's one column that scrolls, with type sized for the hand.
  const phone=size.w<760;
  const k=phone?Math.max(0.8,Math.min(1.05,size.w/400)):Math.max(0.75,Math.min(size.w/1280,size.h/720));
  const f=n=>Math.round(n*k);
  // Every date a job was done, newest first (done keeps the newest, hist up to 12).
  const hist=upkeep.hist||{};
  const baseDone={...Object.fromEntries(Object.entries(SEED_DONE).map(([id,on])=>[id,{on}])),...(upkeep.done||{})};
  const datesOf=id=>[...new Set([...(hist[id]||[]),...(baseDone[id]?.on?[baseDone[id].on]:[])])].sort().reverse();
  const done=Object.fromEntries(Object.entries(baseDone).map(([id,v])=>[id,{...v,all:v.on?datesOf(id):[]}]));
  const snooze=upkeep.snooze||{};
  const today=localISO(now);
  const commit=u=>{setUpkeep(u);save(u);};
  // Set the full list of dates a job was done; done, hist and snooze all follow from it.
  const withDates=(u,id,list)=>{
    const l=[...new Set(list)].filter(Boolean).sort().reverse(),d={...(u.done||{})},h={...(u.hist||{})},sn={...(u.snooze||{})};
    if(l.length)d[id]={on:l[0],prev:l[1]||null};else d[id]={on:null,prev:null};
    h[id]=l.slice(0,12);delete sn[id];
    return{...u,done:d,hist:h,snooze:sn};
  };
  const toggle=id=>{const l=datesOf(id);commit(withDates(upkeep,id,l.includes(today)?l.filter(x=>x!==today):[today,...l]));};
  const snoozeTo=(id,iso)=>{setPickSnooze(null);commit({...upkeep,snooze:{...snooze,[id]:iso}});goBack();};
  const snoozeWeek=id=>snoozeTo(id,localISO(addDays(now,7)));
  const custom=upkeep.custom||[];
  // Your changes to built-in jobs (turned off, new months, how often, a note) sit on top of the defaults.
  const edits=upkeep.edits||{};
  const allJobs=[...UPKEEP_JOBS.map(j=>edits[j.id]?{...j,...edits[j.id],edited:1}:j),...custom];
  const jobs=allJobs.filter(j=>!j.off);
  const lawnAll=[...(upkeep.lawn?.length?upkeep.lawn:LAWN_PLAN)].map(s=>edits[s.id]?{...s,...edits[s.id]}:s).sort((a,b)=>a.start.localeCompare(b.start));
  const lawn=lawnAll.filter(s=>!s.off);
  const REPS=[["once","One time"],["7","Every week"],["30","Every month"],["90","Every 3 months"],["365","Every year"]];
  const startAdd=()=>{setForm({t:"",a:"y",rep:"once",date:today,note:""});show({kind:"add"});};
  const saveForm=()=>{
    const t=form.t.trim();if(!t)return;
    const id="c"+Date.now().toString(36),j={id,a:form.a,t,s:t.length>18?t.slice(0,17)+"…":t,months:ALL,icon:"📌",custom:1,...(form.note.trim()?{note:form.note.trim()}:{}),...(form.rep==="once"?{on:form.date||today}:{every:Number(form.rep)})};
    const sn=form.rep!=="once"&&form.date>today?{...snooze,[id]:form.date}:snooze;
    commit({...upkeep,custom:[...custom,j],snooze:sn});setForm(null);close();
  };
  // Log a job: mark one or more jobs done on a day you pick (filter swaps, a Thursday mow).
  const startLog=()=>{setLog({ids:[],date:today});show({kind:"log"});};
  const saveLog=()=>{
    if(!log.ids.length)return;const d={...(upkeep.done||{})},sn={...snooze};
    let u={...upkeep,done:d,snooze:sn};log.ids.forEach(id=>{u=withDates(u,id,[log.date,...datesOf(id)]);});
    commit(u);setLog(null);close();
  };
  const EVERY=[[7,"Every week"],[14,"Every 2 weeks"],[30,"Every month"],[60,"Every 2 months"],[90,"Every 3 months"],[180,"Every 6 months"],[365,"Once a year"]];
  const STARTS=[[1,"1st"],[8,"8th"],[15,"15th"],[22,"22nd"]];
  const startEdit=(id,back)=>{const j=findJob(id);if(!j)return;
    setEdit({id,lawn:j.a==="l"||!!j.step,custom:!!j.custom,t:j.t||j.step,on:!j.off,every:j.every||null,months:j.months||ALL,d:j.d||1,note:j.note||"",onDate:j.on||null});
    back?setOpen({kind:"edit",id,back}):show({kind:"edit",id});};
  const saveEdit=()=>{const e=edit,rv=open?.back?.kind==="review"?{reviewed:{...reviewed,[e.id]:today}}:{};
    if(e.custom){const t=e.t.trim()||e.t;commit({...upkeep,custom:custom.map(c=>c.id!==e.id?c:{...c,t,s:t.length>18?t.slice(0,17)+"…":t,off:!e.on,note:e.note.trim(),months:[...e.months].sort((a,b)=>a-b),...(c.every?{every:e.every}:{}),...(e.onDate?{on:e.onDate}:{})}),...rv});}
    else{const orig=UPKEEP_JOBS.find(x=>x.id===e.id)||LAWN_PLAN.find(x=>x.id===e.id)||{},ch={};
      if(!e.on)ch.off=true;
      if(!e.lawn){if(e.every&&e.every!==orig.every)ch.every=e.every;const srt=m=>[...(m||[])].sort((a,b)=>a-b).join();if(srt(e.months)!==srt(orig.months))ch.months=[...e.months].sort((a,b)=>a-b);if(!orig.every&&e.d!==(orig.d||1))ch.d=e.d;}
      if(e.note.trim()!==(orig.note||""))ch.note=e.note.trim();
      const ed={...edits};if(Object.keys(ch).length)ed[e.id]=ch;else delete ed[e.id];
      commit({...upkeep,edits:ed,...rv});}
    setEdit(null);goBack();};
  const resetEdit=()=>{const ed={...edits};delete ed[edit.id];commit({...upkeep,edits:ed});setEdit(null);goBack();};
  // Review: every job, on or off, one at a time.
  const reviewList=[...allJobs.filter(j=>!j.custom),...lawnAll.map(s=>({...s,a:"l",t:s.step,lawnStep:s})),...custom];
  const reviewed=upkeep.reviewed||{};
  const startReview=()=>{const i=reviewList.findIndex(j=>!reviewed[j.id]);show({kind:"review",i:i<0?0:i});};
  const markReviewed=(id,extra={})=>commit({...upkeep,...extra,reviewed:{...reviewed,[id]:today}});
  const setOff=(id,off)=>{const j=reviewList.find(x=>x.id===id);if(j?.custom)return{custom:custom.map(c=>c.id===id?{...c,off}:c)};const ed={...edits},cur={...(ed[id]||{})};if(off)cur.off=true;else delete cur.off;if(Object.keys(cur).length)ed[id]=cur;else delete ed[id];return{edits:ed};};
  // Home info: your own copy once you edit it; the blanks to fill in sit at the end.
  const info=upkeep.info||[...HOME_INFO,{group:"To fill in",rows:HOME_INFO_TODO.map(k=>[k,""])}];
  const saveInfo=()=>{commit({...upkeep,info:infoEdit.map(g=>({group:g.group,rows:g.rows.filter(([k,v])=>k.trim()||v.trim()).map(([k,v])=>[k.trim(),v.trim()])}))});setInfoEdit(null);};
  const delJob=id=>{const d={...(upkeep.done||{})},sn={...snooze},h={...hist};delete d[id];delete sn[id];delete h[id];commit({...upkeep,custom:custom.filter(x=>x.id!==id),done:d,snooze:sn,hist:h});setConfirmDel(null);goBack();};
  const snoozed=id=>snooze[id]&&snooze[id]>today;

  const rows=jobs.map(j=>({...j,st:jobState(j,done,now)})).filter(j=>j.st&&!snoozed(j.id)&&(j.st!=="done"||done[j.id]?.on===today));
  const order={late:0,due:1,done:2};
  const sorted=a=>rows.filter(j=>j.a===a).sort((x,y)=>order[x.st]-order[y.st]);
  const md=mdOf(now),yr=String(now.getFullYear());
  const lawnDone=s=>(done[s.id]?.on||"").slice(0,4)===yr;
  // This month's step stays up (past due once its week is over) until it's checked off.
  const lawnNow=lawn.find(s=>s.start.slice(0,2)===md.slice(0,2)&&s.start<=md&&!snoozed(s.id)&&(!lawnDone(s)||done[s.id]?.on===today));
  const lawnNext=lawn.find(s=>s.start>md)||lawn[0];
  const lawnRow=lawnNow&&{id:lawnNow.id,a:"l",t:`${lawnNow.short||"Lawn"}: ${lawnNow.step}`,note:lawnNow.note,st:lawnDone(lawnNow)?"done":md>(lawnNow.end||lawnNow.start)?"late":"due"};
  const openCount=rows.filter(j=>j.st!=="done").length+(lawnRow&&lawnRow.st!=="done"?1:0);
  const lateCount=rows.filter(j=>j.st==="late").length+(lawnRow?.st==="late"?1:0);

  const days=wx?.days||[];
  const wxBy=Object.fromEntries(days.map(d=>[d.date,d]));
  const cm=now.getMonth()+1;
  const t0=days[0];
  const yardDay=t0&&wx.current&&t0.hi>=45&&(t0.rain??0)<30;
  const heads=[];
  const freeze=days.slice(0,3).find(d=>d.lo<=32);
  if(freeze&&[3,4,5,9,10,11].includes(cm))heads.push(`Frost ${freeze.day} night (${freeze.lo}°). Cover tender plants and unhook the hoses.`);
  const hard=days.slice(0,3).find(d=>d.lo<=15);
  if(hard&&[12,1,2].includes(cm))heads.push(`Hard freeze ${hard.day} night (${hard.lo}°). Keep the garage door shut and drip faucets on outside walls.`);
  const wet=days.slice(0,3).find(d=>d.rain>=60);
  if(wet)heads.push(`Rain likely ${wet.day} (${wet.rain}%). Good time to watch the downspouts.`);

  // A one-line weather tip for a job that's due, from the 7-day forecast. Null when the weather doesn't change anything.
  const wxHint=j=>{if(!days.length||j.st==="done")return null;const k=j.a==="l"?"feed":WXKIND[j.id];if(!k)return null;
    const D=days.slice(0,7),wet=d=>(d.rain??0)>=50,dry=d=>(d.rain??0)<30,nm=d=>d===D[0]?"today":d.day;
    if(k==="cut"){if(!wet(D[0]))return null;const n=D.slice(1).find(dry);return`Rain likely today${n?`. ${n.day} looks dry.`:"."}`;}
    if(k==="seal"){const i=D.findIndex((d,x)=>D[x+1]&&dry(d)&&dry(D[x+1])&&d.hi>=50&&D[x+1].hi>=50);return i<0?"It needs 2 dry days above 50°, and the forecast has none yet.":`Good window: ${nm(D[i])} and ${D[i+1].day}, dry and above 50°.`;}
    if(k==="feed"||k==="seed"){const r=D.slice(1,5).find(d=>(d.rain??0)>=40);if(!r)return null;return(r.rain??0)>=85?`Heavy rain ${r.day} (${r.rain}%) could wash it away. Wait until after.`:`Rain ${r.day} (${r.rain}%) will water it in, so do it before then.`;}
    if(k==="water"){const r=D.slice(0,3).find(wet);return r?`Rain likely ${nm(r)} (${r.rain}%), so you may be able to skip it.`:null;}
    if(k==="freeze"){const c=D.slice(0,5).find(d=>d.lo<=32);return c?`Freezing ${c===D[0]?"tonight":`${c.day} night`} (${c.lo}°). Do it before then.`:null;}
    return null;};

  // The next 7 days, with whatever lands on each.
  const week=Array.from({length:7},(_,i)=>addDays(atNoon(today),i));
  const evs={};[...new Set(week.map(d=>`${d.getFullYear()}-${d.getMonth()+1}`))].forEach(ym=>{const[y,m]=ym.split("-").map(Number);Object.assign(evs,monthEvents(y,m,done,lawn,now,snooze,jobs));});
  const pri={late:0,lawn:1,due:2,mark:3,done:4};

  const findJob=id=>{const j=allJobs.find(x=>x.id===id);if(j)return{...j,st:jobState(j,done,now)};const s=lawnAll.find(x=>x.id===id);return s&&{id:s.id,a:"l",t:`${s.short||"Lawn"}: ${s.step}`,note:s.note,lawnStep:s,st:lawnDone(s)?"done":"due"};};
  const colorOf=a=>a==="y"?YARD:a==="l"?LAWN:HOUSE;
  const iconOf=j=>j.a==="l"?"🌿":ICON[j.id]||j.icon||"•";

  const panel={background:"rgba(12,20,12,0.88)",border:"1px solid rgba(255,255,255,0.09)",borderRadius:f(14),minHeight:0,display:"flex",flexDirection:"column",overflow:"hidden",boxShadow:"0 6px 18px rgba(0,0,0,0.35)"};
  const sign=c=>({background:`repeating-linear-gradient(90deg,rgba(0,0,0,0.07) 0 2px,transparent 2px 11px),linear-gradient(180deg,#8a6239,#68472a)`,color:"#F6EBD3",fontFamily:"Georgia,serif",fontSize:f(20),padding:`${f(6)}px ${f(14)}px`,display:"flex",justifyContent:"space-between",alignItems:"baseline",gap:f(8),borderBottom:`${f(3)}px solid ${c}`,textShadow:"0 1px 2px rgba(0,0,0,0.5)",flexShrink:0});
  const pill={background:"rgba(255,255,255,0.06)",border:"1px solid rgba(255,255,255,0.14)",borderRadius:f(10),color:TEXT,fontFamily:SANS,fontSize:f(17),padding:`${f(8)}px ${f(16)}px`,cursor:"pointer"};

  const field={background:"rgba(0,0,0,0.35)",border:"1px solid rgba(255,255,255,0.25)",borderRadius:f(8),color:TEXT,fontFamily:SANS,fontSize:f(20),padding:`${f(8)}px ${f(12)}px`,width:"100%",boxSizing:"border-box",colorScheme:"dark"};
  const label=t=><div style={{fontSize:f(15),color:SUB,letterSpacing:"0.1em",margin:`${f(10)}px 0 ${f(5)}px`}}>{t}</div>;
  const choice=(on,txt,fn,c=LAWN)=><button key={txt} onClick={fn} aria-pressed={on} style={{...pill,fontSize:f(17),background:on?c+"33":pill.background,border:`${on?f(2):1}px solid ${on?c:"rgba(255,255,255,0.14)"}`}}>{on?"● ":""}{txt}</button>;
  const jobRow=j=>{const c=colorOf(j.a),isDone=j.st==="done",late=j.st==="late";return(
    <div key={j.id} style={{display:"flex",alignItems:"center",gap:f(10),padding:`${f(5)}px ${f(10)}px`,borderBottom:"1px solid rgba(255,255,255,0.06)",opacity:isDone?0.5:1}}>
      <button data-job={j.id} onClick={()=>toggle(j.id)} aria-label={(isDone?"Undo ":"Mark done: ")+j.t} style={{width:f(42),height:f(42),flexShrink:0,borderRadius:f(10),border:`${f(3)}px solid ${isDone?c:late?LATE:c+"aa"}`,background:isDone?c+"40":"rgba(0,0,0,0.25)",color:c,fontSize:f(24),cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",padding:0}}>{isDone?"✓":""}</button>
      <button data-open={j.id} onClick={()=>show({kind:"job",id:j.id})} style={{flex:1,minWidth:0,display:"flex",alignItems:"center",gap:f(10),background:"transparent",border:"none",color:TEXT,textAlign:"left",padding:`${f(4)}px ${f(6)}px`,borderRadius:f(8),cursor:"pointer",fontFamily:SANS}}>
        <span style={{fontSize:f(22),width:f(28),textAlign:"center",flexShrink:0}}>{iconOf(j)}</span>
        <span style={{flex:1,minWidth:0}}>
          <span style={{display:"-webkit-box",WebkitLineClamp:2,WebkitBoxOrient:"vertical",overflow:"hidden",fontSize:f(19),lineHeight:1.15,textDecoration:isDone?"line-through":"none"}}>{j.t}</span>
          {late&&!isDone&&<span style={{display:"block",fontSize:f(14),color:LATE}}>{j.a==="l"?"Past its week":"Last month for this one"}</span>}
          {wxHint(j)&&<span style={{display:"block",fontSize:f(14),color:"#CFE6FF",whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>☁ {wxHint(j)}</span>}
        </span>
        <span style={{fontSize:f(20),color:SUB,flexShrink:0}}>›</span>
      </button>
    </div>);};
  const list=(a,label)=>{const l=a==="l"?[]:sorted(a),left=l.filter(j=>j.st!=="done").length;return(
    <div style={{...panel,flex:phone?"none":`${Math.max(2,Math.min(left,5))} 1 0`}}>
      <div style={sign(colorOf(a))}><span>{label}</span><span style={{fontSize:f(15),fontFamily:SANS,opacity:0.9}}>{left===0?"all done":`${left} to do`}</span></div>
      <div style={{overflowY:"auto",minHeight:0,flex:1}}>{l.length===0?<div style={{fontSize:f(18),color:SUB,padding:f(14)}}>All caught up 👍</div>:l.map(jobRow)}</div>
    </div>);};

  // A chip with a job behind it is a button that opens that job (back = where to return).
  const chip=(e,big,back)=>{const isDone=e.st==="done",late=e.st==="late",Tag=e.st==="mark"?"div":"button";return(
    <Tag key={e.k} {...(Tag==="button"?{"aria-label":`Details: ${e.label}`,onClick:()=>back?setOpen({kind:"job",id:e.id,back}):show({kind:"job",id:e.id})}:{})} style={{width:"100%",textAlign:"left",border:"none",fontFamily:SANS,cursor:Tag==="button"?"pointer":"default",flexShrink:0,display:"flex",alignItems:"center",gap:f(5),fontSize:f(big?15:12),lineHeight:1.25,color:late?LATE:isDone?SUB:e.c,background:e.st==="mark"?"transparent":e.c+(isDone?"10":"22"),borderRadius:f(5),padding:`${f(1)}px ${f(5)}px`,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis",fontStyle:e.st==="mark"?"italic":"normal",textDecoration:isDone?"line-through":"none"}}>
      <span style={{flexShrink:0}}>{isDone?"✓":e.icon}</span><span style={{overflow:"hidden",textOverflow:"ellipsis"}}>{e.label}</span></Tag>);};

  const monthGrid=off=>{
    const vd=new Date(now.getFullYear(),now.getMonth()+off,1,12),vy=vd.getFullYear(),vm=vd.getMonth()+1;
    const ev=monthEvents(vy,vm,done,lawn,now,snooze,jobs),lead=vd.getDay(),dim=new Date(vy,vm,0).getDate(),weeks=Math.ceil((lead+dim)/7);
    return(<div style={{display:"flex",flexDirection:"column",flex:1,minHeight:0}}>
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:f(8),gap:f(10)}}>
        <button aria-label="Previous month" data-first={off>0?"":undefined} disabled={off===-2} onClick={()=>setOpen({kind:"month",off:off-1})} style={{...pill,opacity:off===-2?0.3:1}}>◀ {MONTHS[(vm+10)%12]}</button>
        <div style={{fontFamily:"Georgia,serif",fontSize:f(28),color:"#F6EBD3"}}>{vd.toLocaleDateString("en-US",{month:"long",year:"numeric"})}</div>
        <button aria-label="Next month" data-first={off<=0?"":undefined} disabled={off===11} onClick={()=>setOpen({kind:"month",off:off+1})} style={{...pill,opacity:off===11?0.3:1}}>{MONTHS[vm%12]} ▶</button>
      </div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(7,minmax(0,1fr))",gap:f(4)}}>
        {["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map(d=><div key={d} style={{fontSize:f(14),color:SUB,textAlign:"center",letterSpacing:"0.08em"}}>{d.toUpperCase()}</div>)}
      </div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(7,minmax(0,1fr))",gridTemplateRows:`repeat(${weeks},minmax(0,1fr))`,gap:f(4),flex:1,minHeight:0,marginTop:f(4)}}>
        {Array.from({length:weeks*7},(_,i)=>{
          const dn=i-lead+1;if(dn<1||dn>dim)return<div key={i}/>;
          const iso=`${vy}-${String(vm).padStart(2,"0")}-${String(dn).padStart(2,"0")}`,isT=iso===today,w=wxBy[iso];
          const l=(ev[iso]||[]).sort((a,b)=>pri[a.st]-pri[b.st]),max=3,shown=l.length>max+1?l.slice(0,max):l;
          return(<div key={i} style={{background:isT?"rgba(232,207,122,0.16)":"rgba(255,255,255,0.04)",border:`${isT?2:1}px solid ${isT?LAWN:"rgba(255,255,255,0.08)"}`,borderRadius:f(8),padding:f(4),minHeight:0,overflow:"hidden",display:"flex",flexDirection:"column",gap:f(2),opacity:iso<today?0.5:1}}>
            <div style={{display:"flex",justifyContent:"space-between",gap:f(2)}}><span style={{fontSize:f(15),fontWeight:isT?"bold":"normal",color:isT?LAWN:TEXT}}>{dn}</span>{w&&<span style={{fontSize:f(13),color:SUB}}>{w.icon}{w.hi}°</span>}</div>
            {shown.map(e=>chip(e,false,{kind:"month",off}))}
            {l.length>shown.length&&<button onClick={()=>setOpen({kind:"day",iso,back:{kind:"month",off}})} style={{fontSize:f(12),color:SUB,background:"transparent",border:"none",fontFamily:SANS,textAlign:"left",padding:0,cursor:"pointer"}}>+{l.length-shown.length} more</button>}
          </div>);})}
      </div>
    </div>);
  };

  const whenText=j=>j.a==="l"?`${mdLabel(j.lawnStep.start)}${j.lawnStep.end?` to ${mdLabel(j.lawnStep.end)}`:""}`:j.every?`Every ${j.every%30===0?`${j.every/30} month${j.every===30?"":"s"}`:j.every%7===0?`${j.every/7===1?"week":`${j.every/7} weeks`}`:j.every===365?"year":`${j.every} days`}`.replace("Every 12 months","Once a year").replace("Every year","Once a year")+(j.months&&j.months.length<12?`, ${monthsLabel(j.months)}`:""):j.on?`Due ${atNoon(j.on).toLocaleDateString("en-US",{month:"short",day:"numeric"})}`:j.months.length===12?"Any time of year":`${monthsLabel(j.months)}, around the ${ordinal(j.d||1)}`;
  // What to buy for a job: the BUY list, or the product and bag count for a lawn step.
  const buyOf=j=>j.a==="l"?(j.lawnStep?.step?[{name:j.lawnStep.step,qty:String(Math.max(1,Math.ceil(j.lawnStep.bags||1)))}]:[]):(BUY[j.id]||[]).map(n=>({name:n,qty:"1"}));
  const onList=n=>(shopList||[]).some(i=>!i.checked&&(i.name||"").toLowerCase()===n.name.toLowerCase());
  const jobPanel=id=>{const j=findJob(id);if(!j)return null;const how=j.a==="l"?lawnHow(j.lawnStep):HOW[j.id]||{},c=colorOf(j.a),isDoneToday=done[j.id]?.on===today,last=done[j.id]?.on;
    const when=whenText(j);
    return(<>
      <div style={{display:"flex",alignItems:"center",gap:f(16),marginBottom:f(10)}}>
        <span style={{fontSize:f(52)}}>{iconOf(j)}</span>
        <div style={{flex:1,minWidth:0}}>
          <div style={{fontSize:f(14),color:c,letterSpacing:"0.12em"}}>{j.a==="y"?"YARD":j.a==="l"?"LAWN PROGRAM":"HOUSE"} · {when.toUpperCase()}</div>
          <div style={{fontFamily:"Georgia,serif",fontSize:f(32),lineHeight:1.1,color:"#F6EBD3"}}>{j.t}</div>
        </div>
      </div>
      {j.note&&<div style={{fontSize:f(19),color:TEXT,marginBottom:f(10),lineHeight:1.3}}>{j.note}</div>}
      {wxHint(j)&&<div style={{fontSize:f(18),color:"#CFE6FF",background:"rgba(120,170,230,0.15)",border:"1px solid rgba(120,170,230,0.35)",borderRadius:f(10),padding:`${f(6)}px ${f(12)}px`,marginBottom:f(10)}}>☁ {wxHint(j)}</div>}
      <div style={{display:"grid",gridTemplateColumns:phone?"minmax(0,1fr)":"minmax(0,1.5fr) minmax(0,1fr)",gap:f(18),flex:1,minHeight:0}}>
        {how.steps?.length?<div>
          <div style={{fontSize:f(15),color:SUB,letterSpacing:"0.1em",marginBottom:f(6)}}>HOW TO</div>
          {(how.steps||[]).map((s,i)=><div key={i} style={{display:"flex",gap:f(10),fontSize:f(20),lineHeight:1.3,marginBottom:f(8)}}><span style={{width:f(30),height:f(30),borderRadius:"50%",background:c+"33",color:c,display:"flex",alignItems:"center",justifyContent:"center",fontSize:f(16),flexShrink:0}}>{i+1}</span><span>{s}</span></div>)}
        </div>:<div/>}
        <div>
          {!j.custom&&<><div style={{fontSize:f(15),color:SUB,letterSpacing:"0.1em",marginBottom:f(6)}}>YOU'LL NEED</div>
          <div style={{fontSize:f(19),lineHeight:1.35,marginBottom:f(14)}}>{how.need||"Nothing special"}</div></>}
          <div style={{fontSize:f(15),color:SUB,letterSpacing:"0.1em",marginBottom:f(6)}}>DONE ON</div>
          {datesOf(j.id).length===0&&<div style={{fontSize:f(18),color:SUB,marginBottom:f(6)}}>Not checked off here yet</div>}
          {datesOf(j.id).slice(0,5).map(o=><div key={o} style={{display:"flex",alignItems:"center",gap:f(8),fontSize:f(18),padding:`${f(2)}px 0`}}><span style={{flex:1}}>{atNoon(o).toLocaleDateString("en-US",{weekday:"short",month:"short",day:"numeric",year:"numeric"})}</span><button aria-label={`Remove ${o}`} onClick={()=>commit(withDates(upkeep,j.id,datesOf(j.id).filter(x=>x!==o)))} style={{...pill,fontSize:f(13),padding:`${f(2)}px ${f(8)}px`,color:SUB}}>✕</button></div>)}
          <div style={{display:"flex",gap:f(6),marginTop:f(6)}}><input type="date" aria-label="Add a date it was done" max={today} value={addDate} onChange={e=>setAddDate(e.target.value)} style={{...field,fontSize:f(15),padding:`${f(4)}px ${f(8)}px`,flex:1,width:"auto"}}/><button disabled={!addDate} onClick={()=>{commit(withDates(upkeep,j.id,[addDate>today?today:addDate,...datesOf(j.id)]));setAddDate("");}} style={{...pill,fontSize:f(14),padding:`${f(4)}px ${f(10)}px`,opacity:addDate?1:0.4}}>＋ Add</button></div>
        </div>
      </div>
      <div style={{display:"flex",gap:f(12),marginTop:f(12)}}>
        <button data-first="" onClick={()=>{toggle(j.id);goBack();}} style={{...pill,background:isDoneToday?"rgba(255,255,255,0.06)":c+"33",border:`${f(2)}px solid ${c}`,fontSize:f(20),fontWeight:"bold"}}>{isDoneToday?"↩ Undo":"✓ Mark done"}</button>
        {pickSnooze!==null?<><input type="date" aria-label="Remind me on" min={today} value={pickSnooze} onChange={e=>setPickSnooze(e.target.value)} style={{...field,width:f(220)}}/><button disabled={!pickSnooze} onClick={()=>snoozeTo(j.id,pickSnooze)} style={pill}>⏰ Set</button><button onClick={()=>setPickSnooze(null)} style={pill}>Cancel</button></>
        :!isDoneToday&&<><button onClick={()=>snoozeWeek(j.id)} style={pill}>⏰ Next week</button><button onClick={()=>setPickSnooze(localISO(addDays(now,14)))} style={pill}>📅 Pick a date</button></>}
        {pickSnooze===null&&<button onClick={()=>startEdit(j.id,open)} style={pill}>✏️ Edit</button>}
        {pickSnooze===null&&addShop&&buyOf(j).length>0&&(()=>{const need=buyOf(j).filter(n=>!onList(n));return<button disabled={!need.length} onClick={()=>addShop(need.map((n,i)=>({id:Date.now()+i,name:n.name,qty:n.qty,category:"Household",store:"",notes:`For: ${j.t}`,price:0,addedBy:"Home & Yard",checked:false})))} style={{...pill,opacity:need.length?1:0.5}}>{need.length?`🛒 Add ${need.length===1?need[0].name:`${need.length} things`} to the list`:"🛒 On the shopping list"}</button>;})()}
        {j.custom&&pickSnooze===null&&<button onClick={()=>confirmDel===j.id?delJob(j.id):setConfirmDel(j.id)} style={{...pill,color:LATE}}>{confirmDel===j.id?"Press again to delete":"🗑 Delete job"}</button>}
        <button onClick={()=>{setPickSnooze(null);goBack();}} style={{...pill,marginLeft:"auto"}}>{open?.back?"◀ Back":"Close"}</button>
      </div>
    </>);};

  const dayPanel=iso=>{const d=atNoon(iso),l=(monthEvents(d.getFullYear(),d.getMonth()+1,done,lawn,now,snooze,jobs)[iso]||[]).sort((a,b)=>pri[a.st]-pri[b.st]);return(<>
    <div style={{fontFamily:"Georgia,serif",fontSize:f(30),color:"#F6EBD3",marginBottom:f(10)}}>{d.toLocaleDateString("en-US",{weekday:"long",month:"long",day:"numeric"})}</div>
    <div style={{display:"flex",flexDirection:"column",gap:f(6),overflowY:"auto",minHeight:0,flex:1}}>{l.map(e=>chip(e,true,{kind:"day",iso,back:open?.back}))}</div>
    <div style={{display:"flex",justifyContent:"flex-end",marginTop:f(12)}}><button data-first="" onClick={goBack} style={pill}>{open?.back?"◀ Back":"Close"}</button></div>
  </>);};

  const addPanel=()=>form&&(<>
    <div style={{fontFamily:"Georgia,serif",fontSize:f(30),color:"#F6EBD3"}}>📌 Add a job</div>
    {label("WHAT NEEDS DOING")}
    <input data-first="" aria-label="Job name" value={form.t} onChange={e=>setForm({...form,t:e.target.value})} onKeyDown={e=>{if(e.key==="Enter")saveForm();}} placeholder="Like: Fix the gate latch" style={field}/>
    <div style={{display:"grid",gridTemplateColumns:phone?"minmax(0,1fr)":"auto minmax(0,1fr)",gap:`0 ${f(24)}px`}}>
      <div>{label("WHERE")}<div style={{display:"flex",gap:f(8)}}>{choice(form.a==="y","Yard",()=>setForm({...form,a:"y"}),YARD)}{choice(form.a==="h","House",()=>setForm({...form,a:"h"}),HOUSE)}</div></div>
      <div>{label("HOW OFTEN")}<div style={{display:"flex",gap:f(8),flexWrap:"wrap"}}>{REPS.map(([v,t])=>choice(form.rep===v,t,()=>setForm({...form,rep:v})))}</div></div>
    </div>
    <div style={{display:"grid",gridTemplateColumns:phone?"minmax(0,1fr)":`${f(260)}px minmax(0,1fr)`,gap:`0 ${f(24)}px`}}>
      <div>{label(form.rep==="once"?"ON":"STARTING")}<input type="date" aria-label="Date" value={form.date} onChange={e=>setForm({...form,date:e.target.value})} style={field}/></div>
      <div>{label("NOTE (OPTIONAL)")}<input aria-label="Note" value={form.note} onChange={e=>setForm({...form,note:e.target.value})} placeholder="Size, part, where it is…" style={field}/></div>
    </div>
    <div style={{display:"flex",gap:f(12),marginTop:f(16)}}>
      <button onClick={saveForm} disabled={!form.t.trim()} style={{...pill,fontSize:f(20),fontWeight:"bold",background:LAWN+"33",border:`${f(2)}px solid ${LAWN}`,opacity:form.t.trim()?1:0.4}}>✓ Save job</button>
      <button onClick={()=>{setForm(null);close();}} style={{...pill,marginLeft:"auto"}}>Cancel</button>
    </div>
  </>);

  const logPanel=()=>{if(!log)return null;
    const m=now.getMonth()+1,pick=id=>setLog({...log,ids:log.ids.includes(id)?log.ids.filter(x=>x!==id):[...log.ids,id]});
    const ago=n=>localISO(addDays(atNoon(today),-n));
    const group=(name,c,list)=>{const l=[...list].sort((a,b)=>(b.inSeason?1:0)-(a.inSeason?1:0));return(<div key={name}>
      {label(name)}
      <div style={{display:"grid",gridTemplateColumns:`repeat(auto-fill,minmax(${f(190)}px,1fr))`,gap:f(6)}}>{l.map(j=>{const on=log.ids.includes(j.id);return(
        <button key={j.id} aria-pressed={on} onClick={()=>pick(j.id)} style={{display:"flex",alignItems:"center",gap:f(6),textAlign:"left",fontFamily:SANS,fontSize:f(16),color:TEXT,cursor:"pointer",borderRadius:f(8),padding:`${f(6)}px ${f(8)}px`,background:on?c+"33":"rgba(255,255,255,0.05)",border:`${on?f(2):1}px solid ${on?c:"rgba(255,255,255,0.1)"}`,opacity:on||j.inSeason?1:0.55}}>
          <span style={{flexShrink:0}}>{on?"✓":j.icon}</span><span style={{overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{j.label}</span></button>);})}</div></div>);};
    // Spring and fall versions share a short name, so add the month to tell them apart.
    const dup=s=>jobs.filter(x=>x.s===s).length>1;
    const yardHouse=a=>jobs.filter(j=>j.a===a&&!(j.on&&done[j.id]?.on)).map(j=>({id:j.id,icon:iconOf(j),label:dup(j.s)&&!j.every?`${j.s} (${MONTHS[j.months[0]-1]})`:j.s,inSeason:j.months.includes(m)}));
    const n=log.ids.length;
    return(<>
      <div style={{display:"flex",alignItems:"baseline",gap:f(16),flexWrap:"wrap"}}>
        <div style={{fontFamily:"Georgia,serif",fontSize:f(30),color:"#F6EBD3"}}>✓ Log a job</div>
        <div style={{fontSize:f(16),color:SUB}}>Tap what you did. The next one is counted from that day.</div>
      </div>
      {label("WHEN")}
      <div style={{display:"flex",gap:f(8),alignItems:"center",flexWrap:"wrap"}}>
        {[["Today",today],["Yesterday",ago(1)],["2 days ago",ago(2)]].map(([t,v],i)=>choice(log.date===v,t,()=>setLog({...log,date:v})))}
        <input type="date" aria-label="Day you did it" max={today} value={log.date} onChange={e=>e.target.value&&setLog({...log,date:e.target.value>today?today:e.target.value})} style={{...field,width:f(230)}}/>
      </div>
      <div style={{overflowY:"auto",minHeight:0,flex:1,marginTop:f(4)}}>
        {group("YARD",YARD,yardHouse("y"))}
        {group("HOUSE",HOUSE,yardHouse("h"))}
        {lawn.length>0&&group("LAWN PROGRAM",LAWN,lawn.map(s=>({id:s.id,icon:"🌿",label:s.short||s.step,inSeason:true})))}
      </div>
      <div style={{display:"flex",gap:f(12),marginTop:f(12)}}>
        <button onClick={saveLog} disabled={!n} style={{...pill,fontSize:f(20),fontWeight:"bold",background:LAWN+"33",border:`${f(2)}px solid ${LAWN}`,opacity:n?1:0.4}}>✓ Log {n||""} job{n===1?"":"s"}</button>
        <button onClick={()=>{setLog(null);close();}} style={{...pill,marginLeft:"auto"}}>Cancel</button>
      </div>
    </>);};

  const editPanel=()=>{const e=edit;if(!e)return null;const set=x=>setEdit({...e,...x});const tm=m=>{const has=e.months.includes(m);if(has&&e.months.length===1)return;set({months:has?e.months.filter(x=>x!==m):[...e.months,m]});};
    return(<>
      <div style={{fontFamily:"Georgia,serif",fontSize:f(28),color:"#F6EBD3"}}>✏️ {e.t}</div>
      <div style={{overflowY:"auto",minHeight:0,flex:1}}>
      {e.custom&&<>{label("NAME")}<input aria-label="Job name" value={e.t} onChange={x=>set({t:x.target.value})} style={field}/></>}
      {label("ON THE SCHEDULE?")}
      <div style={{display:"flex",gap:f(8)}}>{choice(e.on,"Yes, keep it",()=>set({on:true}))}{choice(!e.on,"No, turn it off",()=>set({on:false}),LATE)}</div>
      {e.on&&!e.lawn&&<>
        {e.every&&<>{label("HOW OFTEN")}<div style={{display:"flex",gap:f(8),flexWrap:"wrap"}}>{EVERY.map(([v,t])=>choice(e.every===v,t,()=>set({every:v})))}</div></>}
        {e.onDate&&<>{label("ON")}<input type="date" aria-label="Date" value={e.onDate} onChange={x=>x.target.value&&set({onDate:x.target.value})} style={{...field,width:f(240)}}/></>}
        {!e.onDate&&<>{label(e.every?"WHICH MONTHS":"WHICH MONTHS (IT SHOWS UP IN THE FIRST ONE OF EACH STRETCH)")}<div style={{display:"grid",gridTemplateColumns:phone?"repeat(6,minmax(0,1fr))":"repeat(12,minmax(0,1fr))",gap:f(6)}}>{ALL.map(m=>choice(e.months.includes(m),MONTHS[m-1],()=>tm(m)))}</div></>}
        {!e.every&&!e.onDate&&<>{label("STARTS AROUND THE")}<div style={{display:"flex",gap:f(8)}}>{STARTS.map(([v,t])=>choice(e.d===v,t,()=>set({d:v})))}</div></>}
      </>}
      {label("NOTE")}<input aria-label="Note" value={e.note} onChange={x=>set({note:x.target.value})} placeholder="Anything to remember about this one" style={field}/>
      </div>
      <div style={{display:"flex",gap:f(12),marginTop:f(14)}}>
        <button onClick={saveEdit} style={{...pill,fontSize:f(20),fontWeight:"bold",background:LAWN+"33",border:`${f(2)}px solid ${LAWN}`}}>✓ Save</button>
        {edits[e.id]&&<button onClick={resetEdit} style={pill}>↺ Back to the original</button>}
        <button onClick={()=>{setEdit(null);goBack();}} style={{...pill,marginLeft:"auto"}}>Cancel</button>
      </div>
    </>);};

  const reviewPanel=i=>{const N=reviewList.length,n=reviewList.filter(j=>reviewed[j.id]).length,j=reviewList[i];
    const go=x=>setOpen({kind:"review",i:x});
    if(!j)return(<>
      <div style={{fontFamily:"Georgia,serif",fontSize:f(30),color:"#F6EBD3"}}>📋 All {N} jobs reviewed</div>
      <div style={{fontSize:f(20),margin:`${f(12)}px 0`,flex:1}}>Thanks. You can change any job later from its details, or start the review over.</div>
      <div style={{display:"flex",gap:f(12)}}><button data-first="" onClick={close} style={pill}>Close</button><button onClick={()=>{commit({...upkeep,reviewed:{}});go(0);}} style={pill}>↺ Start over</button><button onClick={()=>go(N-1)} style={pill}>◀ Last job</button></div>
    </>);
    const isOff=!!j.off,c=colorOf(j.a);
    return(<>
      <div style={{display:"flex",alignItems:"baseline",gap:f(14)}}>
        <div style={{fontFamily:"Georgia,serif",fontSize:f(26),color:"#F6EBD3"}}>📋 Review jobs</div>
        <div style={{fontSize:f(16),color:SUB}}>Job {i+1} of {N} · {n} reviewed</div>
      </div>
      <div style={{height:f(8),background:"rgba(255,255,255,0.08)",borderRadius:f(4),margin:`${f(8)}px 0 ${f(14)}px`}}><div style={{width:`${n/N*100}%`,height:"100%",background:LAWN,borderRadius:f(4)}}/></div>
      <div style={{flex:1,minHeight:0,display:"flex",gap:f(18),alignItems:"flex-start"}}>
        <span style={{fontSize:f(64)}}>{iconOf(j)}</span>
        <div style={{flex:1,minWidth:0}}>
          <div style={{fontSize:f(15),color:c,letterSpacing:"0.12em"}}>{j.a==="y"?"YARD":j.a==="l"?"LAWN PROGRAM":"HOUSE"}{reviewed[j.id]?" · REVIEWED":""}</div>
          <div style={{fontFamily:"Georgia,serif",fontSize:f(34),lineHeight:1.1,color:isOff?SUB:"#F6EBD3",textDecoration:isOff?"line-through":"none"}}>{j.t}</div>
          <div style={{fontSize:f(24),color:isOff?SUB:TEXT,marginTop:f(8)}}>{isOff?"Turned off":whenText(j)}</div>
          {j.note&&<div style={{fontSize:f(18),color:SUB,marginTop:f(8),lineHeight:1.3}}>{j.note}</div>}
        </div>
      </div>
      <div style={{display:"flex",gap:f(10),marginTop:f(14),flexWrap:"wrap"}}>
        <button data-first="" onClick={()=>{markReviewed(j.id,setOff(j.id,false));go(i+1);}} style={{...pill,fontSize:f(20),fontWeight:"bold",background:LAWN+"33",border:`${f(2)}px solid ${LAWN}`}}>✓ {isOff?"Turn back on":"Keep it"}</button>
        <button onClick={()=>startEdit(j.id,{kind:"review",i:i+1})} style={{...pill,fontSize:f(20)}}>✏️ Change it</button>
        {!isOff&&<button onClick={()=>{markReviewed(j.id,setOff(j.id,true));go(i+1);}} style={{...pill,fontSize:f(20),color:LATE}}>✕ Turn it off</button>}
        <button disabled={i===0} onClick={()=>go(i-1)} style={{...pill,marginLeft:"auto",opacity:i===0?0.3:1}}>◀ Back</button>
        <button onClick={()=>go(i+1)} style={pill}>Skip ▶</button>
        <button onClick={close} style={pill}>Close</button>
      </div>
    </>);};

  const infoPanel=()=>(<>
    <div style={{fontFamily:"Georgia,serif",fontSize:f(30),color:"#F6EBD3",marginBottom:f(10)}}>🏠 Home info</div>
    <div style={{display:"grid",gridTemplateColumns:phone?"minmax(0,1fr)":"minmax(0,1fr) minmax(0,1fr)",gap:f(22),overflowY:"auto",minHeight:0,flex:1}}>
      {(infoEdit||info).map((g,gi)=><div key={gi}>
        <div style={{fontSize:f(15),color:SUB,letterSpacing:"0.1em",marginBottom:f(6)}}>{g.group.toUpperCase()}</div>
        {infoEdit?<>{g.rows.map(([k,v],ri)=>{const up=(x,y)=>setInfoEdit(infoEdit.map((G,a)=>a!==gi?G:{...G,rows:G.rows.map((R,b)=>b!==ri?R:x===0?[y,R[1]]:[R[0],y])}));return(<div key={ri} style={{display:"grid",gridTemplateColumns:`${f(phone?110:170)}px minmax(0,1fr) auto`,gap:f(6),padding:`${f(3)}px 0`}}>
          <input aria-label="Item" value={k} onChange={e=>up(0,e.target.value)} style={{...field,fontSize:f(16),padding:`${f(5)}px ${f(8)}px`}}/>
          <input aria-label={`${k||"Item"} details`} value={v} onChange={e=>up(1,e.target.value)} style={{...field,fontSize:f(16),padding:`${f(5)}px ${f(8)}px`}}/>
          <button aria-label={`Remove ${k}`} onClick={()=>setInfoEdit(infoEdit.map((G,a)=>a!==gi?G:{...G,rows:G.rows.filter((_,b)=>b!==ri)}))} style={{...pill,fontSize:f(14),padding:`${f(4)}px ${f(9)}px`,color:SUB}}>✕</button></div>);})}
          <button onClick={()=>setInfoEdit(infoEdit.map((G,a)=>a!==gi?G:{...G,rows:[...G.rows,["",""]]}))} style={{...pill,fontSize:f(14),padding:`${f(4)}px ${f(10)}px`,marginTop:f(4)}}>＋ Add a line</button></>
        :g.rows.map(([k,v])=><div key={k} style={{display:"grid",gridTemplateColumns:`${f(phone?120:150)}px minmax(0,1fr)`,gap:f(10),fontSize:f(19),lineHeight:1.3,padding:`${f(5)}px 0`,borderBottom:"1px solid rgba(255,255,255,0.08)"}}><span style={{color:LAWN}}>{k}</span><span style={{color:v?TEXT:SUB}}>{v||"Not filled in yet"}{k==="Humidifier pad"&&done.humidpad?.on?` Last done ${atNoon(done.humidpad.on).toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"})}.`:""}</span></div>)}
      </div>)}
    </div>
    <div style={{display:"flex",gap:f(12),marginTop:f(12),alignItems:"center"}}>
      {infoEdit?<><button onClick={saveInfo} style={{...pill,fontWeight:"bold",background:LAWN+"33",border:`${f(2)}px solid ${LAWN}`}}>✓ Save</button><button onClick={()=>setInfoEdit(null)} style={pill}>Cancel</button><div style={{flex:1}}/></>
      :<><button onClick={()=>setInfoEdit(info.map(g=>({...g,rows:g.rows.map(r=>[...r])})))} style={pill}>✏️ Edit info</button><div style={{flex:1}}/><button data-first="" onClick={close} style={pill}>Close</button></>}
    </div>
  </>);

  const LCOLS=phone?`${f(62)}px minmax(0,1fr) ${f(80)}px`:`${f(110)}px minmax(0,1fr) ${f(100)}px ${f(150)}px ${f(160)}px ${f(120)}px`;
  const lawnPanel=()=>(<>
    <div style={{display:"flex",alignItems:"baseline",justifyContent:"space-between",gap:f(12),marginBottom:f(10)}}>
      <div style={{fontFamily:"Georgia,serif",fontSize:f(30),color:"#F6EBD3"}}>🌿 Lawn program, {LAWN_SEASON} season</div>
      <div style={{fontSize:f(16),color:SUB}}>{LAWN_AREA}</div>
    </div>
    <div style={{display:"grid",gridTemplateColumns:LCOLS,gap:f(10),fontSize:f(14),color:SUB,letterSpacing:"0.08em",padding:`0 ${f(12)}px ${f(4)}px`}}><span>WHEN</span><span>WHAT GOES DOWN</span>{phone?<span>YOUR YARD</span>:<><span>N-P-K</span><span>RATE PER 1,000 SQ FT</span><span>FOR YOUR YARD</span><span style={{textAlign:"right"}}>STATUS</span></>}</div>
    <div style={{overflowY:"auto",minHeight:0,flex:1}}>
      {lawn.map((s,i)=>{const dn=lawnDone(s),cur=lawnNow===s;return(
        <button key={s.id} data-first={i===0?"":undefined} onClick={()=>setOpen({kind:"job",id:s.id})} style={{display:"grid",gridTemplateColumns:LCOLS,gap:f(10),alignItems:"center",width:"100%",textAlign:"left",background:cur?"rgba(232,207,122,0.12)":"transparent",border:"none",borderBottom:"1px solid rgba(255,255,255,0.08)",color:TEXT,fontFamily:SANS,padding:`${f(8)}px ${f(12)}px`,cursor:"pointer",borderRadius:f(8)}}>
          <span><span style={{display:"block",fontSize:f(20),fontWeight:"bold",color:LAWN}}>{MONTHS[Number(s.start.slice(0,2))-1]}</span><span style={{fontSize:f(15),color:SUB}}>{(s.short||"").replace("Lawn step","Step")} · 1st week</span></span>
          <span><span style={{display:"block",fontSize:f(20)}}>{s.step}</span><span style={{fontSize:f(16),color:SUB}}>{s.what||s.note}</span></span>
          {!phone&&<span style={{fontSize:f(19)}}>{s.npk||(s.rate?"Fungicide":"")}</span>}
          {!phone&&<span>{s.rate?<><span style={{display:"block",fontSize:f(20),fontWeight:"bold"}}>{s.rate} lb</span><span style={{fontSize:f(15),color:SUB}}>{s.acre} lb per acre</span></>:null}</span>}
          <span>{s.yard?<><span style={{display:"block",fontSize:f(20),fontWeight:"bold",color:LAWN}}>{s.yard} lb</span><span style={{fontSize:f(15),color:SUB}}>{s.bags} bags of {s.bag} lb</span></>:null}</span>
          {!phone&&<span style={{textAlign:"right",fontSize:f(17),color:dn?LAWN:cur?LATE:SUB}}>{dn?`✓ ${atNoon(done[s.id].on).toLocaleDateString("en-US",{month:"short",day:"numeric"})}`:cur?"Due now":"Coming up"}</span>}
        </button>);})}
    </div>
    <div style={{display:"flex",gap:f(12),marginTop:f(12),alignItems:"center"}}>
      <div style={{fontSize:f(16),color:SUB,flex:1,lineHeight:1.35}}>
        <div><span style={{color:TEXT}}>Season:</span> {LAWN_TOTALS.n} lb nitrogen and {LAWN_TOTALS.k} lb potassium per 1,000 sq ft. <span style={{color:TEXT}}>Bags:</span> {LAWN_TOTALS.buy}.</div>
        <div><span style={{color:TEXT}}>Spreader:</span> the sheet has no settings, so use the chart on the bag. To check it, weigh what goes in, spread a 20 x 50 foot strip (1,000 sq ft) and weigh what's left. Pick a step for its tips.</div>
      </div>
      <button onClick={close} style={pill}>Close</button>
    </div>
  </>);

  return(<div ref={rootRef} className="upkeep-tv" style={{...(phone?{minHeight:size.h}:{height:size.h,overflow:"hidden"}),fontFamily:SANS,color:TEXT,padding:phone?`${f(10)}px ${f(10)}px ${f(16)}px`:`${f(16)}px ${f(28)}px`,boxSizing:"border-box",display:"flex",flexDirection:"column",gap:f(10),position:"relative",
      background:"radial-gradient(ellipse at 50% 40%,rgba(0,0,0,0) 35%,rgba(0,0,0,0.55) 100%),repeating-linear-gradient(90deg,#1c3220 0 160px,#21391f 160px 320px)"}}>
    <style>{`.upkeep-tv button:focus{outline:${f(4)}px solid ${FOCUS};outline-offset:${f(2)}px;box-shadow:0 0 ${f(18)}px ${FOCUS}88}.upkeep-tv button[data-open]:focus{background:rgba(255,224,138,0.12)}.upkeep-tv ::-webkit-scrollbar{width:${f(6)}px}.upkeep-tv ::-webkit-scrollbar-thumb{background:rgba(255,255,255,0.15);border-radius:4px}`}</style>
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:f(phone?8:16),flexShrink:0,flexWrap:phone?"wrap":"nowrap"}}>
      <div style={{...sign(LAWN),borderRadius:f(10),borderBottom:"none",boxShadow:"0 4px 10px rgba(0,0,0,0.4)",padding:`${f(6)}px ${f(18)}px`,flexDirection:"column",gap:0,alignItems:"flex-start"}}>
        <div style={{fontSize:f(28),lineHeight:1.05}}>Home &amp; Yard</div>
        <div style={{fontSize:f(15),fontFamily:SANS,opacity:0.9}}>{openCount===0?"All caught up":`${openCount} to do in ${MONTHS[now.getMonth()]}${lateCount?` · ${lateCount} past due`:""}`}</div>
      </div>
      <div style={{textAlign:"center",...(phone?{order:-1,width:"100%",display:"flex",alignItems:"baseline",justifyContent:"space-between"}:{})}}>
        <div style={{fontSize:f(phone?26:40),fontWeight:"bold",lineHeight:1,fontVariantNumeric:"tabular-nums",textShadow:"0 2px 6px rgba(0,0,0,0.6)"}}>{now.toLocaleTimeString([],{hour:"numeric",minute:"2-digit"})}</div>
        <div style={{fontSize:f(17),color:"#F6EBD3",marginTop:f(3)}}>{now.toLocaleDateString("en-US",{weekday:"long",month:"long",day:"numeric"})}</div>
      </div>
      <div style={{display:"flex",alignItems:"center",gap:f(12),...(phone?{flexWrap:"wrap",width:"100%"}:{})}}>
        {wx?.current&&<div style={{...panel,flexDirection:"row",alignItems:"center",gap:f(12),padding:`${f(6)}px ${f(14)}px`}}>
          <span style={{fontSize:f(40)}}>{wx.current.icon}</span>
          <div><div style={{fontSize:f(32),fontWeight:"bold",lineHeight:1}}>{wx.current.temp}°</div><div style={{fontSize:f(14),color:SUB}}>{t0?`${t0.hi}° / ${t0.lo}°`:wx.current.desc}</div></div>
          {t0&&<div style={{fontSize:f(15),color:yardDay?YARD:SUB,maxWidth:f(120),lineHeight:1.2}}>{yardDay?"Good day for yard work":"Not much of a yard day"}</div>}
        </div>}
        <div style={{display:"grid",gridTemplateColumns:phone?"repeat(3,minmax(0,1fr))":"auto auto auto",gap:f(6),alignSelf:"flex-start",...(phone?{width:"100%"}:{})}}><button onClick={startLog} style={{...pill,fontSize:f(14),fontWeight:"bold",padding:`${f(6)}px ${f(12)}px`,color:TEXT,background:LAWN+"2E",border:`${f(2)}px solid ${LAWN}`}}>✓ Log a job</button><button onClick={startAdd} style={{...pill,fontSize:f(14),padding:`${f(6)}px ${f(12)}px`,color:TEXT}}>＋ Add a job</button><button onClick={startReview} style={{...pill,fontSize:f(14),padding:`${f(6)}px ${f(12)}px`,color:TEXT}}>📋 Review jobs</button><button aria-label="Home info" onClick={()=>show({kind:"info"})} style={{...pill,fontSize:f(14),padding:`${f(6)}px ${f(12)}px`,color:TEXT}}>🏠 Home info</button><button onClick={onExit} style={{...pill,fontSize:f(14),padding:`${f(6)}px ${f(12)}px`,color:SUB}}>✕ Exit</button></div>
      </div>
    </div>
    {heads.length>0&&<div style={{flexShrink:0,fontSize:f(17),color:"#CFE6FF",background:"rgba(120,170,230,0.15)",border:"1px solid rgba(120,170,230,0.35)",borderRadius:f(10),padding:`${f(5)}px ${f(14)}px`}}>⚠ {heads[0]}</div>}
    <div style={{display:"grid",gridTemplateColumns:phone?"minmax(0,1fr)":"repeat(7,minmax(0,1fr))",gap:f(phone?6:8),flexShrink:0,height:phone?"auto":f(168)}}>
      {week.map((d,i)=>{if(phone&&i>0&&!(evs[localISO(d)]||[]).length)return null;const iso=localISO(d),w=wxBy[iso],l=(evs[iso]||[]).sort((a,b)=>pri[a.st]-pri[b.st]),shown=!phone&&l.length>3?l.slice(0,2):l;return(
        <div key={iso} style={{...panel,padding:f(8),gap:f(4),border:`${i===0?f(2):1}px solid ${i===0?LAWN:"rgba(255,255,255,0.09)"}`}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline"}}>
            <span style={{fontSize:f(17),fontWeight:"bold",color:i===0?LAWN:"#F6EBD3"}}>{i===0?"Today":d.toLocaleDateString("en-US",{weekday:"short"})}</span>
            <span style={{fontSize:f(14),color:SUB}}>{MONTHS[d.getMonth()]} {d.getDate()}</span>
          </div>
          {w?<div style={{display:"flex",alignItems:"center",gap:f(6)}}><span style={{fontSize:f(28),lineHeight:1}}>{w.icon}</span><span style={{fontSize:f(19)}}>{w.hi}°<span style={{color:SUB,fontSize:f(15)}}> {w.lo}°</span></span>{w.rain>=30&&<span style={{fontSize:f(14),color:"#8EC3FF",marginLeft:"auto"}}>💧{w.rain}%</span>}</div>:<div style={{height:f(28)}}/>}
          <div style={{display:"flex",flexDirection:"column",gap:f(3),minHeight:0,overflow:"hidden"}}>
            {l.length===0?<div style={{fontSize:f(14),color:SUB}}>Nothing planned</div>:shown.map(e=>chip(e,true))}
            {l.length>shown.length&&<button onClick={()=>show({kind:"day",iso})} style={{fontSize:f(13),color:SUB,background:"transparent",border:"none",fontFamily:SANS,textAlign:"left",padding:0,cursor:"pointer"}}>+{l.length-shown.length} more</button>}
          </div>
        </div>);})}
    </div>
    <div style={{display:"grid",gridTemplateColumns:phone?"minmax(0,1fr)":"minmax(0,1fr) minmax(0,1fr) minmax(0,0.85fr)",gap:f(12),flex:phone?"none":"1 1 auto",minHeight:0}}>
      <div style={{display:"flex",flexDirection:"column",minHeight:0}}>{list("y","Yard this month")}</div>
      <div style={{display:"flex",flexDirection:"column",minHeight:0}}>{list("h","House this month")}</div>
      <div style={{...panel}}>
        <div style={sign(LAWN)}><span>Lawn program</span><span style={{fontSize:f(15),fontFamily:SANS,opacity:0.9}}>{lawn.filter(lawnDone).length} of {lawn.length} done</span></div>
        <div style={{display:"flex",justifyContent:"space-between",padding:`${f(10)}px ${f(14)}px ${f(4)}px`,gap:f(4)}}>
          {lawn.map(s=>{const dn=lawnDone(s),cur=lawnNow===s;return(<div key={s.id} style={{textAlign:"center",flex:1}}>
            <div style={{width:f(30),height:f(30),margin:"0 auto",borderRadius:"50%",border:`${f(3)}px solid ${dn||cur?LAWN:"rgba(255,255,255,0.25)"}`,background:dn?LAWN:"transparent",color:"#1c2a14",fontSize:f(16),display:"flex",alignItems:"center",justifyContent:"center",fontWeight:"bold"}}>{dn?"✓":""}</div>
            <div style={{fontSize:f(13),color:cur?LAWN:SUB,marginTop:f(3)}}>{MONTHS[Number(s.start.slice(0,2))-1]}</div></div>);})}
        </div>
        <div style={{overflowY:"auto",minHeight:0,flex:1}}>
          {lawnRow&&jobRow(lawnRow)}
          {lawnNext&&lawnNext!==lawnNow&&<button data-open={lawnNext.id} onClick={()=>show({kind:"job",id:lawnNext.id})} style={{display:"block",width:"100%",textAlign:"left",background:"transparent",border:"none",color:TEXT,fontFamily:SANS,padding:`${f(6)}px ${f(14)}px`,cursor:"pointer",borderRadius:f(8)}}>
            <div style={{fontSize:f(14),color:SUB,letterSpacing:"0.1em"}}>NEXT{lawnNext.short?` · ${lawnNext.short.toUpperCase()}`:""} · {mdLabel(lawnNext.start).toUpperCase()}</div>
            <div style={{fontSize:f(19),lineHeight:1.2}}>{lawnNext.step}</div>
          </button>}
          <button data-open="lawnplan" onClick={()=>show({kind:"lawn"})} style={{display:"block",width:"100%",textAlign:"left",background:"transparent",border:"none",color:LAWN,fontFamily:SANS,fontSize:f(17),padding:`${f(6)}px ${f(14)}px`,cursor:"pointer",borderRadius:f(8)}}>See the whole program ›</button>
        </div>
      </div>
    </div>
    <div style={{display:"grid",gridTemplateColumns:phone?"repeat(4,minmax(0,1fr))":"repeat(12,minmax(0,1fr))",gap:f(5),flexShrink:0}}>
      {MONTHS.map((m,i)=>{const cur=i===now.getMonth();const starts=jobs.filter(j=>!j.every&&!j.on&&j.months.length<12&&runStart(j.months,i+1));const ls=lawn.filter(s=>Number(s.start.slice(0,2))===i+1);return(
        <button key={m} onClick={()=>show({kind:"month",off:(i-now.getMonth()+12)%12})} aria-label={`Show ${m} on the calendar`} style={{background:cur?"rgba(232,207,122,0.2)":"rgba(12,20,12,0.85)",border:`${cur?2:1}px solid ${cur?LAWN:"rgba(255,255,255,0.1)"}`,borderRadius:f(8),padding:`${f(4)}px ${f(6)}px`,height:f(54),textAlign:"left",fontFamily:SANS,cursor:"pointer",display:"flex",flexDirection:"column",minWidth:0,overflow:"hidden",color:TEXT}}>
          <div style={{fontSize:f(15),color:cur?LAWN:"#F6EBD3",fontWeight:"bold",letterSpacing:"0.06em"}}>{m.toUpperCase()}</div>
          <div style={{fontSize:f(12),color:SUB,whiteSpace:"nowrap"}}>{starts.length} job{starts.length===1?"":"s"}{ls.length?<span style={{color:LAWN}}> · 🌿{ls.length}</span>:""}</div>
        </button>);})}
    </div>
    {open&&<div style={{position:phone?"fixed":"absolute",inset:0,zIndex:50,background:"rgba(0,0,0,0.6)",display:"flex",alignItems:"center",justifyContent:"center",padding:phone?f(6):f(open.kind==="month"?20:40)}}>
      <div ref={panelRef} role="dialog" aria-label={open.kind==="month"?"Month calendar":open.kind==="lawn"?"Lawn program":open.kind==="info"?"Home info":open.kind==="add"?"Add a job":open.kind==="log"?"Log a job":open.kind==="edit"?"Edit a job":open.kind==="review"?"Review jobs":open.kind==="day"?"Day list":"Job details"} style={{...panel,background:"rgba(16,26,16,0.97)",padding:f(phone?12:22),width:"100%",maxWidth:open.kind==="month"?"none":open.kind==="lawn"?f(1220):f(980),height:open.kind==="month"?"100%":"auto",maxHeight:"100%",...(phone&&open.kind!=="month"?{overflowY:"auto"}:{}),border:`1px solid rgba(255,255,255,0.15)`}}>
        {open.kind==="month"?<>{monthGrid(open.off)}<div style={{display:"flex",justifyContent:"flex-end",marginTop:f(10)}}><button onClick={close} style={pill}>Close</button></div></>:open.kind==="lawn"?lawnPanel():open.kind==="info"?infoPanel():open.kind==="add"?addPanel():open.kind==="log"?logPanel():open.kind==="edit"?editPanel():open.kind==="review"?reviewPanel(open.i):open.kind==="day"?dayPanel(open.iso):jobPanel(open.id)}
      </div>
    </div>}
  </div>);
}

export { UpkeepDisplay, UPKEEP_JOBS, LAWN_PLAN, HOW, monthEvents, jobState };
