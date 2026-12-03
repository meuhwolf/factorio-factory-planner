const DATA_BASE="./data/";
let items=[],recipes=[];
let activeCategory="all",selectedProductId="",selectedRecipeId="",showRecipes=false;
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const categories=[
 {id:"all",label:"Tout",icon:"▦"},
 {id:"logistics",label:"Logistique",icon:"⛓"},
 {id:"production",label:"Production",icon:"⚙"},
 {id:"intermediate",label:"Intermédiaires",icon:"🔌"},
 {id:"combat",label:"Combat",icon:"⚔"},
 {id:"fluid",label:"Fluides",icon:"🛢"},
 {id:"resources",label:"Ressources",icon:"⛏"},
 {id:"space",label:"Espace",icon:"🚀"},
 {id:"science",label:"Science",icon:"🧪"}
];
function categoryOf(item){
 const id=item.id.toLowerCase();
 if(item.type==="fluid")return "fluid";
 if(item.raw)return "resources";
 if(/science-pack|space-science|agricultural-science|electromagnetic-science|cryogenic-science|metallurgic-science|promethium/.test(id))return "science";
 if(/asteroid|space-platform|thruster|rocket|cargo-pod|space-|foundation|solar-system|promethium|holmium|lithium|tungsten|carbon-fiber|ice-platform/.test(id))return "space";
 if(/ammo|bullet|shell|grenade|rocket-launcher|shotgun|gun-turret|laser-turret|flamethrower|land-mine|combat|tank|spidertron|artillery|tesla|railgun|defender|destroyer|distractor|poison-capsule|cliff-explosives/.test(id))return "combat";
 if(/belt|inserter|splitter|loader|pipe|pump|underground|rail|locomotive|wagon|roboport|robot|chest|storage-tank|logistic|construction-robot/.test(id))return "logistics";
 if(/assembling-machine|furnace|chemical-plant|oil-refinery|centrifuge|foundry|crusher|recycler|lab|boiler|steam-engine|solar-panel|accumulator|reactor|generator|beacon|mining-drill|pumpjack|agricultural-tower|biochamber|cryogenic-plant|electromagnetic-plant|heating-tower/.test(id))return "production";
 return "intermediate";
}
async function loadDatabase(){
 const [ir,rr]=await Promise.all([fetch(DATA_BASE+"items.json"),fetch(DATA_BASE+"recipes.json")]);
 if(!ir.ok||!rr.ok)throw new Error("Impossible de charger le catalogue ("+(ir.status||rr.status)+")");
 items=await ir.json();recipes=await rr.json();
 $("data-status").textContent="Catalogue chargé · "+items.length+" éléments · "+recipes.filter(r=>!r.isParameter).length+" recettes";
 renderCategories();renderProducts();wireTabs();
}
function renderCategories(){
 const counts=Object.fromEntries(categories.map(c=>[c.id,items.filter(x=>c.id==="all"||categoryOf(x)===c.id).length]));
 $("category-grid").innerHTML=categories.map(c=>'<button type="button" class="category-card '+(activeCategory===c.id?"active":"")+'" data-category="'+c.id+'"><span class="category-icon">'+c.icon+'</span><span>'+c.label+'</span><small>'+counts[c.id]+'</small></button>').join("");
 $("category-grid").querySelectorAll("[data-category]").forEach(b=>b.addEventListener("click",()=>{activeCategory=b.dataset.category;renderCategories();renderProducts($("product-search").value);}));
}
function renderProducts(filter=""){
 const q=filter.trim().toLocaleLowerCase("fr");
 const list=items.filter(x=>(activeCategory==="all"||categoryOf(x)===activeCategory)&&(!q||x.nameFr.toLocaleLowerCase("fr").includes(q)||x.nameEn.toLocaleLowerCase("en").includes(q)||x.id.includes(q))).sort((a,b)=>a.nameFr.localeCompare(b.nameFr,"fr"));
 $("item-count").textContent=list.length+" objets";
 $("item-grid").innerHTML=list.length?list.map(x=>'<button type="button" class="item-card '+(selectedProductId===x.id?"selected":"")+'" data-item="'+esc(x.id)+'">'+(x.icon?'<img src="'+esc(x.icon)+'" alt="" loading="lazy" onerror="this.classList.add(\'icon-missing\');this.removeAttribute(\'src\')">':'<span class="item-icon-fallback">?</span>')+'<span class="item-name">'+esc(x.nameFr)+'</span></button>').join(""):'<p class="muted">Aucun élément dans cette catégorie.</p>';
 $("item-grid").querySelectorAll("[data-item]").forEach(b=>b.addEventListener("click",()=>{selectedProductId=b.dataset.item;selectedRecipeId="";showRecipes=true;renderProducts($("product-search").value);renderSelected();renderRecipePicker();}));
}
function recipeAvailableOnNauvis(r){
 const properties={pressure:1000,gravity:10};
 return (r.surfaceConditions||[]).every(condition=>properties[condition.property]!==undefined&&properties[condition.property]>=condition.min&&properties[condition.property]<=condition.max);
}
function getProductRecipes(){return recipes.filter(r=>!r.isParameter&&!r.hidden&&r.products?.some(p=>p.id===selectedProductId)&&recipeAvailableOnNauvis(r)).sort((a,b)=>String(a.nameFr||a.nameEn||a.id).localeCompare(String(b.nameFr||b.nameEn||b.id),"fr"));}
function renderSelected(){
 const x=items.find(i=>i.id===selectedProductId);if(!x){$("selected-product").innerHTML="";return;}
 const recipe=recipes.find(r=>r.id===selectedRecipeId);
 $("selected-product").innerHTML='<div class="selected-product-card">'+(x.icon?'<img src="'+esc(x.icon)+'" alt="">':'')+'<div><small>PRODUIT SÉLECTIONNÉ</small><strong>'+esc(x.nameFr)+'</strong><span>'+(x.type==="fluid"?"Fluide":categoryLabel(categoryOf(x)))+'</span></div><button type="button" class="change-selection" id="clear-selection">Changer de produit</button></div>'+
 '<div class="target-rate-control" id="target-rate-control"><label for="target-rate-input">Quantité souhaitée</label><div class="target-rate-row"><input id="target-rate-input" type="number" min="0.01" step="1" value="60"><span>objets / minute</span></div></div>'+(recipe?'<div class="selected-recipe-card"><div><small>RECETTE CHOISIE</small><strong>'+esc(recipe.nameFr||recipe.nameEn||recipe.id)+'</strong><span>'+esc(recipe.category)+' · '+recipe.time+' s</span></div><button type="button" class="change-recipe" id="change-recipe">Changer de recette</button></div>':'<p class="muted">Choisis une recette pour ce produit sur Nauvis.</p>');
 const rateInput=$("target-rate-input");
 if(rateInput){rateInput.value=typeof chainQuantityPerMinute!=="undefined"?chainQuantityPerMinute:60;rateInput.addEventListener("input",e=>{const value=Number(e.target.value);if(value>0&&Number.isFinite(value)&&typeof chainQuantityPerMinute!=="undefined"){chainQuantityPerMinute=value;if(typeof renderProductionChain==="function")renderProductionChain();if(typeof renderProductionTree==="function")renderProductionTree();}});}
 $("clear-selection").addEventListener("click",()=>{selectedProductId="";selectedRecipeId="";renderProducts($("product-search").value);renderSelected();renderRecipePicker();});
 const btn=$("change-recipe");if(btn)btn.addEventListener("click",()=>{showRecipes=!showRecipes;renderRecipePicker();});
}
function categoryLabel(id){return categories.find(c=>c.id===id)?.label||"Objet";}
function renderRecipePicker(){
 const box=$("recipe-picker"),list=getProductRecipes();
 if(!selectedProductId){box.innerHTML="";return;}
 box.innerHTML='<div class="recipe-picker-head"><strong>Choisir une recette</strong><span>'+list.length+' disponibles</span></div><div class="recipe-options">'+(list.length?list.map(r=>'<button type="button" class="recipe-option '+(r.id===selectedRecipeId?"selected":"")+'" data-recipe="'+esc(r.id)+'"><span><b>'+esc(r.nameFr||r.nameEn||r.id)+'</b><small>'+esc(r.category)+' · '+r.time+' s'+(r.edition==="space-age"?" · Space Age":"")+'</small></span><span>'+(r.id===selectedRecipeId?"✓":"Choisir")+'</span></button>').join(""):'<p class="muted">Aucune recette disponible.</p>')+'</div>';
 box.querySelectorAll("[data-recipe]").forEach(b=>b.addEventListener("click",()=>{selectedRecipeId=b.dataset.recipe;showRecipes=false;renderSelected();renderRecipePicker();}));\n
}
function wireTabs(){
 document.querySelectorAll("[data-tab]").forEach(b=>b.addEventListener("click",()=>{document.querySelectorAll("[data-tab]").forEach(x=>x.classList.toggle("active",x===b));document.querySelectorAll(".tab-panel").forEach(p=>p.classList.toggle("active",p.id==="panel-"+b.dataset.tab));}));
}
$("product-search").addEventListener("input",e=>renderProducts(e.target.value));
loadDatabase().catch(e=>{$("data-status").textContent="Erreur : "+e.message;$("item-grid").innerHTML='<p class="muted">'+esc(e.message)+'</p>';});
