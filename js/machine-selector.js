/* Production chain planner: target output drives all ingredient quantities. */
let chainQuantityPerMinute=60;
const chainRecipeChoices={};
const chainMachineChoices={};
let chainItems=[],chainRecipes=[],chainMachines=[];
const chainEsc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const chainItem=id=>chainItems.find(x=>x.id===id);
const chainName=id=>chainItem(id)?.nameFr||chainItem(id)?.nameEn||id;
const chainRecipesFor=id=>chainRecipes.filter(r=>!r.isParameter&&!r.hidden&&r.products?.some(p=>p.id===id));
const chainDefaultRecipe=id=>{
 const all=chainRecipesFor(id);
 return all.find(r=>r.enabled)||all[0]||null;
};
const chainRecipe=id=>{
 const all=chainRecipesFor(id);
 return all.find(r=>r.id===chainRecipeChoices[id])||chainDefaultRecipe(id);
};
const chainCompatibleMachines=recipe=>chainMachines.filter(m=>(m.categories||[]).includes(recipe.category));
const chainMachine=id=>{
 const recipe=chainRecipe(id);if(!recipe)return null;
 const compatible=chainCompatibleMachines(recipe);
 return compatible.find(m=>m.id===chainMachineChoices[id])||compatible[0]||null;
};
function buildProductionTree(rootId,rootRate){
 const nodes=[],totals=new Map(),visiting=new Set();
 function visit(itemId,rate,depth,path){
   totals.set(itemId,(totals.get(itemId)||0)+rate);
   if(visiting.has(itemId)){nodes.push({itemId,rate,depth,cycle:true,path});return;}
   const recipe=chainRecipe(itemId);
   if(!recipe){nodes.push({itemId,rate,depth,recipe:null,machine:null,path});return;}
   const output=recipe.products.find(p=>p.id===itemId);
   if(!output||!(output.amount>0)){nodes.push({itemId,rate,depth,recipe:null,machine:null,path,error:"Rendement de recette absent"});return;}
   const craftPerMinute=rate*recipe.time/output.amount;
   const machine=chainMachine(itemId);
   const machineCount=machine?craftPerMinute/(machine.speed||1):null;
   const node={itemId,rate,depth,recipe,machine,machineCount,craftPerMinute,path,ingredients:[]};
   nodes.push(node);
   visiting.add(itemId);
   for(const ingredient of recipe.ingredients||[]){
     const need=craftPerMinute*ingredient.amount;
     node.ingredients.push({id:ingredient.id,rate:need});
     visit(ingredient.id,need,depth+1,path.concat(itemId));
   }
   visiting.delete(itemId);
 }
 visit(rootId,rootRate,0,[]);
 return {nodes,totals};
}
function ensureQuantityControl(){
 const host=document.getElementById("selected-product");
 if(!host||!selectedProductId)return;
 let control=document.getElementById("target-rate-control");
 if(control)return;
 control=document.createElement("div");
 control.id="target-rate-control";control.className="target-rate-control";
 control.innerHTML='<label for="target-rate-input">Quantité souhaitée pour le produit final</label><div class="target-rate-row"><input id="target-rate-input" type="number" min="0.01" step="1" value="'+chainQuantityPerMinute+'"><span>objets / minute</span></div><small>Les besoins des ingrédients seront calculés automatiquement.</small>';
 host.appendChild(control);
 const input=control.querySelector("input");
 input.addEventListener("input",()=>{
   const value=Number(input.value);
   if(Number.isFinite(value)&&value>0){chainQuantityPerMinute=value;renderProductionChain();}
 });
}
function renderProductionChain(){
 const host=document.getElementById("machines-content");
 if(!host)return;
 if(!selectedProductId||!selectedRecipeId){host.innerHTML='<p class="muted">Choisis un produit et une recette dans le premier onglet.</p>';return;}
 const root=chainItem(selectedProductId);
 const rootRecipe=chainRecipes.find(r=>r.id===selectedRecipeId);
 if(!root||!rootRecipe){host.innerHTML='<p class="muted">Produit ou recette introuvable.</p>';return;}
 chainRecipeChoices[selectedProductId]=selectedRecipeId;
 const tree=buildProductionTree(selectedProductId,chainQuantityPerMinute);
 host.innerHTML='<div class="target-summary"><div><small>OBJECTIF FINAL</small><strong>'+chainEsc(root.nameFr||root.nameEn)+'</strong></div><div class="target-number">'+chainQuantityPerMinute.toLocaleString("fr-FR",{maximumFractionDigits:2})+'<small>/ min</small></div></div>'+
 '<p class="chain-explainer">Chaque ingrédient est calculé à partir de ton objectif. Tu peux choisir sa recette et sa machine indépendamment.</p>'+
 tree.nodes.map((node,index)=>renderChainNode(node,index)).join("")+
 '<div class="chain-note">Calcul basé sur les temps de recette, les rendements et la vitesse des machines. Les modules, bonus de productivité, sous-produits et ressources extraites seront intégrés dans les prochaines étapes.</div>';
 host.querySelectorAll("[data-chain-recipe]").forEach(select=>select.addEventListener("change",()=>{
   const id=select.dataset.chainRecipe;chainRecipeChoices[id]=select.value;delete chainMachineChoices[id];renderProductionChain();renderProductionTree();
 }));
 host.querySelectorAll("[data-chain-machine]").forEach(select=>select.addEventListener("change",()=>{
   chainMachineChoices[select.dataset.chainMachine]=select.value;renderProductionChain();renderProductionTree();
 }));
 renderProductionTree(tree);
}
function renderChainNode(node,index){
 const recipe=node.recipe;
 const item=chainItem(node.itemId);
 const rate=node.rate.toLocaleString("fr-FR",{maximumFractionDigits:3});
 if(node.cycle)return '<article class="chain-node chain-cycle"><b>'+chainEsc(chainName(node.itemId))+'</b><span>'+rate+'/min · boucle de recette détectée</span></article>';
 const all=chainRecipesFor(node.itemId);
 const compatible=recipe?chainCompatibleMachines(recipe):[];
 const machine=node.machine;
 const icon=item?.icon?'<img src="'+chainEsc(item.icon)+'" alt="">':'';
 return '<article class="chain-node" style="--depth:'+Math.min(node.depth,5)+'"><div class="chain-node-head">'+icon+'<div class="chain-node-title"><strong>'+chainEsc(chainName(node.itemId))+'</strong><small>'+(node.depth===0?'PRODUIT FINAL':'INGRÉDIENT · NIVEAU '+node.depth)+'</small></div><b class="chain-rate">'+rate+'<small>/ min</small></b></div>'+
 (recipe?'<label class="chain-label">Recette<select data-chain-recipe="'+chainEsc(node.itemId)+'">'+all.map(r=>'<option value="'+chainEsc(r.id)+'" '+(r.id===recipe.id?'selected':'')+'>'+chainEsc(r.nameFr||r.nameEn||r.id)+(r.enabled?'':' (désactivée)')+'</option>').join("")+'</select></label>'+
 '<label class="chain-label">Machine<select data-chain-machine="'+chainEsc(node.itemId)+'">'+(compatible.length?compatible.map(m=>'<option value="'+chainEsc(m.id)+'" '+(machine?.id===m.id?'selected':'')+'>'+chainEsc(m.nameFr||m.nameEn||m.id)+' · ×'+m.speed+'</option>').join(""):'<option value="">Aucune machine compatible</option>')+'</select></label>'+
 '<div class="chain-machine-stats">'+(machine?('Machines nécessaires : <b>'+node.machineCount.toLocaleString("fr-FR",{maximumFractionDigits:2})+'</b> · '+(machine.moduleSlots||0)+' slots modules'):'Machine compatible non renseignée')+'</div>'+
 '<div class="chain-recipe-meta">'+chainEsc(recipe.category)+' · '+recipe.time+' s par cycle</div>'
 :'<div class="chain-unavailable">'+(node.depth===0?'Choisis une recette pour ce produit.':'Pas de recette de fabrication standard : ressource brute ou extraction à définir.')+'</div>')+
 '</article>';
}
function renderProductionTree(existing){
 const host=document.getElementById("tree-content");
 if(!host||!selectedProductId||!selectedRecipeId){if(host)host.innerHTML='<p class="muted">Choisis un produit et une recette pour construire l’arbre.</p>';return;}
 const tree=existing||buildProductionTree(selectedProductId,chainQuantityPerMinute);
 host.innerHTML='<div class="tree-summary"><strong>'+chainEsc(chainName(selectedProductId))+'</strong><span>'+chainQuantityPerMinute.toLocaleString("fr-FR",{maximumFractionDigits:2})+' / minute</span></div><div class="tree-list">'+tree.nodes.map(n=>'<div class="tree-row" style="--depth:'+Math.min(n.depth,5)+'"><span class="tree-depth">'+(n.depth===0?'FINAL':'↳ '+n.depth)+'</span><b>'+chainEsc(chainName(n.itemId))+'</b><span>'+n.rate.toLocaleString("fr-FR",{maximumFractionDigits:3})+'/min</span><small>'+(n.recipe?chainEsc(n.recipe.nameFr||n.recipe.nameEn||n.recipe.id):'Extraction / ressource brute')+'</small></div>').join("")+'</div>';
}
async function loadProductionChain(){
 const [ir,rr,mr]=await Promise.all([fetch("./data/items.json"),fetch("./data/recipes.json"),fetch("./data/machines.json")]);
 if(!ir.ok||!rr.ok||!mr.ok)throw new Error("Chargement des données de production impossible");
 chainItems=await ir.json();chainRecipes=await rr.json();chainMachines=await mr.json();
 const selectedHost=document.getElementById("selected-product");
 if(selectedHost)new MutationObserver(()=>{if(selectedProductId)ensureQuantityControl();}).observe(selectedHost,{childList:true,subtree:true});
 document.addEventListener("click",event=>{
   if(event.target.closest("[data-item]")){for(const k of Object.keys(chainRecipeChoices))delete chainRecipeChoices[k];for(const k of Object.keys(chainMachineChoices))delete chainMachineChoices[k];setTimeout(()=>{ensureQuantityControl();renderProductionChain();},30);}
   if(event.target.closest("#change-recipe,[data-recipe]"))setTimeout(()=>{if(selectedProductId){chainRecipeChoices[selectedProductId]=selectedRecipeId;delete chainMachineChoices[selectedProductId];ensureQuantityControl();renderProductionChain();}},30);
   if(event.target.closest("#clear-selection"))setTimeout(()=>{const h=document.getElementById("machines-content");if(h)h.innerHTML='<p class="muted">Choisis un produit et une recette dans le premier onglet.</p>';},30);
   if(event.target.closest('[data-tab="machines"]'))setTimeout(()=>{ensureQuantityControl();renderProductionChain();},30);
   if(event.target.closest('[data-tab="tree"]'))setTimeout(()=>renderProductionTree(),30);
 });
 if(selectedProductId){ensureQuantityControl();renderProductionChain();}
}
loadProductionChain().catch(error=>{const h=document.getElementById("machines-content");if(h)h.innerHTML='<p class="muted">'+chainEsc(error.message)+'</p>';});
