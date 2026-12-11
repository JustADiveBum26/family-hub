// Home & Yard jobs and the scheduling logic, with no React, so the page
// (src/upkeep.jsx) and the morning email (scripts/reminder-digest.js) share it.
import { localISO } from "./constants.js";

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

// The jobs as he's set them up: built-ins with his edits on top, plus the ones
// he added, the done dates (newest per job plus history), and snoozes.
function upkeepState(upkeep={}){
  const hist=upkeep.hist||{};
  const baseDone={...Object.fromEntries(Object.entries(SEED_DONE).map(([id,on])=>[id,{on}])),...(upkeep.done||{})};
  const datesOf=id=>[...new Set([...(hist[id]||[]),...(baseDone[id]?.on?[baseDone[id].on]:[])])].sort().reverse();
  const done=Object.fromEntries(Object.entries(baseDone).map(([id,v])=>[id,{...v,all:v.on?datesOf(id):[]}]));
  const snooze=upkeep.snooze||{},custom=upkeep.custom||[],edits=upkeep.edits||{};
  const allJobs=[...UPKEEP_JOBS.map(j=>edits[j.id]?{...j,...edits[j.id],edited:1}:j),...custom];
  const jobs=allJobs.filter(j=>!j.off);
  const lawnAll=[...(upkeep.lawn?.length?upkeep.lawn:LAWN_PLAN)].map(s=>edits[s.id]?{...s,...edits[s.id]}:s).sort((a,b)=>a.start.localeCompare(b.start));
  const lawn=lawnAll.filter(s=>!s.off);
  return {hist,baseDone,datesOf,done,snooze,custom,edits,allJobs,jobs,lawnAll,lawn};
}

// What's left to do from today through the next n-1 days: [{date, id, title, st}] with st "due", "late" or "lawn".
function upkeepWeek(upkeep,now,n=7){
  const S=upkeepState(upkeep),start=atNoon(localISO(now)),end=addDays(start,n-1),seen=new Set(),out=[];
  const months=[...new Set([0,n-1].map(i=>{const d=addDays(start,i);return`${d.getFullYear()}-${d.getMonth()+1}`;}))];
  for(const ym of months){const[y,m]=ym.split("-").map(Number);const ev=monthEvents(y,m,S.done,S.lawn,now,S.snooze,S.jobs);
    Object.keys(ev).sort().forEach(iso=>{const d=atNoon(iso);if(d<start||d>end)return;ev[iso].forEach(e=>{
      if(!["due","late","lawn"].includes(e.st)||seen.has(e.id))return;seen.add(e.id);
      const j=S.allJobs.find(x=>x.id===e.id),s=S.lawnAll.find(x=>x.id===e.id);
      out.push({date:iso,id:e.id,st:e.st,title:j?.t||(s?`${s.short||"Lawn"}: ${s.step}`:e.label)});});});}
  // Seasonal jobs still open this month whose planned day has passed (the page lists them under "this month").
  const iso=localISO(now);
  S.jobs.forEach(j=>{const st=jobState(j,S.done,now);if((st==="due"||st==="late")&&!seen.has(j.id)&&!(S.snooze[j.id]&&S.snooze[j.id]>iso)){seen.add(j.id);out.push({date:iso,id:j.id,st,title:j.t});}});
  return out.sort((a,b)=>a.date.localeCompare(b.date));
}

export { YARD, SANS, COMO, MONTHS, ALL, r, UPKEEP_JOBS, SEED_DONE, FEED32, WEEDFEED, FUNGI, LAWN_PLAN, LAWN_TOTALS, LAWN_SEASON, FROST, HOME_INFO, HOME_INFO_TODO, DAY, atNoon, windowStart, windowEndMonth, jobState, HOW, LAWN_HOW, lawnHow, BUY, WXKIND, ICON, mdOf, mdLabel, addDays, plannedDate, ordinal, monthsLabel, runStart, monthEvents, HOUSE, LAWN, LATE, SKY, TEXT, SUB, FOCUS, LAWN_AREA, upkeepState, upkeepWeek };
