const DATA="./data/";
let db=null, selectedItem="", activeCategory="all", nauvisRecipes=[];
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
function item(id){return db.items.find(x=>x.id===id)||{id,nameFr:id};}
function name(id){const x=item(id);return x.nameFr||x.nameEn||id;}
function iconUrl(id){const x=item(id);const raw=x.icon||id;const file=String(raw).split(":").pop().split("/").pop().replace(/\.png$/i,"").replace(/-/g,"_");const title=file.split("_").map(s=>s.charAt(0).toUpperCase()+s.slice(1)).join("_");return "https://wiki.factorio.com/images/"+encodeURIComponent(title)+".png";}
function img(id){return '<img loading="lazy" src="'+iconUrl(id)+'" alt="" onerror="this.style.opacity=.15">';}
const categories=[
{id:"all",name:"Tout",icon:"assembling-machine-1",test:()=>true},
{id:"logistics",name:"Logistique",icon:"transport-belt",test:i=>/belt|inserter|splitter|underground|pipe|chest|rail|train|roboport|robot|loader|storage-tank|gate|wall|lamp|signal|car|spidertron|locomotive|wagon|station/.test(i.id)},
{id:"production",name:"Production",icon:"assembling-machine-1",test:i=>/assembling|furnace|chemical-plant|oil-refinery|centrifuge|mining-drill|pumpjack|lab|rocket-silo|beacon|foundry|biochamber|crusher|recycler|agricultural-tower/.test(i.id)},
{id:"intermediate",name:"Intermédiaires",icon:"electronic-circuit",test:i=>/circuit|gear|engine|pipe|battery|cable|frame|module|processing-unit|low-density|rocket-control|iron-stick|steel-plate|plastic-bar|sulfur/.test(i.id)},
{id:"combat",name:"Combat",icon:"gun-turret",test:i=>/ammo|turret|gun|rifle|grenade|rocket|armor|combat|wall|land-mine|shotgun|artillery/.test(i.id)},
{id:"fluids",name:"Fluides",icon:"storage-tank",test:i=>i.type==="fluid"},
{id:"resources",name:"Ressources",icon:"iron-ore",test:i=>i.raw||/ore|coal|stone|wood|water|crude-oil|uranium|scrap|jellynut|yumako/.test(i.id)},
{id:"space",name:"Espace",icon:"rocket-silo",test:i=>/space|asteroid|thruster|platform|promethium|holmium|lithium|tungsten|carbon-fiber|ice/.test(i.id)},
{id:"science",name:"Science",icon:"automation-science-pack",test:i=>/science-pack/.test(i.id)}
];
function hasNauvisRecipe(id){return nauvisRecipes.some(r=>r.products.some(p=>p.id===id));}
function filteredItems(){const q=$("product-search").value.trim().toLocaleLowerCase("fr");return db.items.filter(i=>hasNauvisRecipe(i.id)&&categories.find(c=>c.id===activeCategory).test(i)&&(!q||name(i.id).toLocaleLowerCase("fr").includes(q)||i.id.includes(q))).sort((a,b)=>name(a.id).localeCompare(name(b.id),"fr"));}
function renderCategories(){const all=db.items.filter(i=>hasNauvisRecipe(i.id));$("category-grid").innerHTML=categories.map(c=>'<button class="category-btn '+(activeCategory===c.id?"active":"")+'" data-category="'+c.id+'">'+img(c.icon)+'<span>'+c.name+'</span></button>').join("");$("category-grid").querySelectorAll("button").forEach(b=>b.onclick=()=>{activeCategory=b.dataset.category;renderCategories();renderItems();});}
function renderItems(){const arr=filteredItems();$("item-count").textContent=arr.length+" objets";$("item-grid").innerHTML=arr.map(i=>'<button class="item-card '+(selectedItem===i.id?"active":"")+'" data-item="'+esc(i.id)+'">'+img(i.id)+'<span>'+esc(name(i.id))+'</span></button>').join("")||'<p class="muted">Aucun objet dans cette catégorie sur Nauvis.</p>';$("item-grid").querySelectorAll("[data-item]").forEach(b=>b.onclick=()=>chooseItem(b.dataset.item));}
function chooseItem(id){selectedItem=id;const it=item(id);$("selected-product").hidden=false;$("selected-product").innerHTML=img(id)+'<div><b>'+esc(name(id))+'</b><small>Produit final sélectionné · les recettes seront choisies à l’étape suivante</small></div>';renderItems();}
document.querySelectorAll(".main-tab").forEach(b=>b.addEventListener("click",()=>{document.querySelectorAll(".main-tab").forEach(x=>x.classList.toggle("active",x===b));document.querySelectorAll(".tab-panel").forEach(x=>x.classList.toggle("active",x.id==="panel-"+b.dataset.tab));}));
async function init(){try{const [items,recipes,machines]=await Promise.all(["items","recipes","machines"].map(async n=>{const r=await fetch(DATA+n+".json?v=8");if(!r.ok)throw Error(n+".json HTTP "+r.status);return r.json();}));db={items,recipes,machines};const nauvisCats=new Set(machines.filter(m=>m.edition==="base").flatMap(m=>m.categories||[]));nauvisRecipes=recipes.filter(r=>!r.hidden&&!r.isParameter&&r.products.length&&nauvisCats.has(r.category)&&(r.surfaceConditions||[]).every(c=>c.property==="pressure"&&(c.min===undefined||c.min<=1000)&&(c.max===undefined||c.max>=1000)));renderCategories();renderItems();$("product-search").addEventListener("input",renderItems);$("data-status").textContent="Catalogue Nauvis chargé · sélectionne le produit que tu veux fabriquer."; }catch(e){$("data-status").textContent="Erreur de chargement : "+e.message;$("item-grid").innerHTML='<p class="muted">Impossible de charger le catalogue.</p>';}}
init();