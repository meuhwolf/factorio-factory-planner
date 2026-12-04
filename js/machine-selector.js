/* Production chain: the player chooses every supply method; technology unlocks are ignored. */
let chainQuantityPerMinute=60;
const chainRecipeChoices={};
const chainMachineChoices={};
let chainItems=[],chainRecipes=[],chainMachines=[],chainExtractors=[],chainAgriculture={machines:[],crops:[]};
let chainPlanet="nauvis";
const chainEsc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const chainItem=id=>chainItems.find(x=>x.id===id);
const chainName=id=>chainItem(id)?.nameFr||chainItem(id)?.nameEn||id;
const chainPlanetProperties={nauvis:{pressure:1000,gravity:10},gleba:{pressure:2000,gravity:10}};
const chainPlanetNames={nauvis:"Nauvis",gleba:"Gleba"};
function setPlannerPlanet(id){if(!chainPlanetProperties[id])return;chainPlanet=id;document.querySelectorAll("[data-planet]").forEach(b=>b.classList.toggle("active",b.dataset.planet===id));const status=document.querySelector(".status");if(status)status.innerHTML='<span></span> '+chainEsc(chainPlanetNames[id].toUpperCase())+' / 2.0 + SPACE AGE';if(selectedRecipeId&&!chainRecipeAvailable(chainRecipes.find(r=>r.id===selectedRecipeId)||{}))selectedRecipeId="";if(typeof renderProducts==="function")renderProducts(document.getElementById("product-search")?.value||"");if(typeof renderSelected==="function")renderSelected();if(typeof renderRecipePicker==="function")renderRecipePicker();if(typeof renderProductionChain==="function")renderProductionChain();if(typeof renderProductionTree==="function")renderProductionTree();}
function chainRecipeAvailable(recipe){
 const props=chainPlanetProperties[chainPlanet]||{};
 return (recipe.surfaceConditions||[]).every(c=>{
   const value=props[c.property];
   if(value===undefined||!Number.isFinite(Number(value)))return false;
   const min=c.min===undefined?-Infinity:Number(c.min);
   const max=c.max===undefined?Infinity:Number(c.max);
   return value>=min&&value<=max;
 });
}
const chainRecipesFor=id=>chainRecipes.filter(r=>!r.isParameter&&!r.hidden&&chainRecipeAvailable(r)&&r.products?.some(p=>p.id===id));
const chainMachineOptions=recipe=>chainMachines.filter(m=>(m.categories||[]).includes(recipe.category)&&(!Array.isArray(m.placeableOn)||m.placeableOn.includes(chainPlanet)));
function chainMethodsFor(id){
 const methods=chainRecipesFor(id).map(r=>({kind:"recipe",id:r.id,label:r.nameFr||r.nameEn||r.id,recipe:r}));
 const item=chainItem(id);
 // Native Factorio item spoilage: this is an item transformation, not a crafting recipe.
 chainItems.filter(source=>source.spoilResult===id&&Number(source.spoilTicks)>0&&chainRecipesFor(source.id).length>0).forEach(source=>{
   methods.push({kind:"spoilage",id:"spoil:"+source.id,label:(source.nameFr||source.nameEn||source.id)+" → "+(item?.nameFr||item?.nameEn||id)+" (péremption)",sourceItem:source});
 });
 if(item?.raw){
   if(chainPlanet==="gleba"){const crop=chainAgriculture.crops.find(c=>c.harvestItemId===id);if(crop)methods.push({kind:"harvest",id:"agricultural-harvest:"+id,label:"Récolte par tour agricole",crop:id,cropData:crop});}
   const extractors=chainExtractors.filter(m=>{
     if(item.type==="fluid")return id==="crude-oil"?m.id==="pumpjack":m.id==="offshore-pump"&&(id==="water"||id==="lava"||id==="heavy-oil"||id==="ammoniacal-solution");
     if(chainPlanet==="gleba")return id==="stone"&&m.kind==="solid-resource-drill";
     if(["iron-ore","copper-ore","coal","stone","uranium-ore","tungsten-ore"].includes(id))return m.kind==="solid-resource-drill";
     return false;
   });
   extractors.forEach(m=>methods.push({kind:"extraction",id:m.id,label:m.nameFr||m.nameEn||m.id,extractor:m}));
 }
 return methods;
}
function chainChosenMethod(id){
 const methods=chainMethodsFor(id),choice=chainRecipeChoices[id];
 return methods.find(m=>m.id===choice)||null;
}
function buildProductionTree(rootId,rootRate){
 const nodes=[],visiting=new Set();
 function visit(itemId,rate,depth,path,forcedRecipe=null){
   if(visiting.has(itemId)){nodes.push({itemId,rate,depth,cycle:true});return;}
   const method=forcedRecipe?{kind:"recipe",id:forcedRecipe.id,recipe:forcedRecipe}:chainChosenMethod(itemId);
   if(!method){nodes.push({itemId,rate,depth,method:null,path});return;}
   if(method.kind==="extraction"){nodes.push({itemId,rate,depth,method,extractor:method.extractor,path});return;}
   if(method.kind==="harvest"){const crop=method.cropData,tower=chainAgriculture.machines.find(m=>m.id==="agricultural-tower");const ratePerPlant=crop.yieldPerMaturePlant*60/crop.growthSeconds;const plantsRequired=rate/ratePerPlant;const towersRequired=Math.ceil(plantsRequired/(tower?.practicalPlants||47));nodes.push({itemId,rate,depth,method,plantsRequired,towersRequired,ratePerPlant,energyW:towersRequired*(tower?.energyConsumptionW||0),path});return;}
   if(method.kind==="spoilage"){
     const source=method.sourceItem;
     const spoilSeconds=source.spoilTicks/60;
     const buffer=rate*spoilSeconds/60;
     const node={itemId,rate,depth,method,sourceItem:source,spoilSeconds,spoilBuffer:buffer,path};
     nodes.push(node);visiting.add(itemId);
     visit(source.id,rate,depth+1,path.concat(itemId));
     visiting.delete(itemId);
     return;
   }
   const recipe=method.recipe,output=recipe.products.find(p=>p.id===itemId);
   if(!output||!(output.amount>0)){nodes.push({itemId,rate,depth,method:null,path,error:"Rendement indisponible"});return;}
   // A catalyst is returned by the recipe: only the net gain feeds the target rate.
   // Factorio normally applies productivity to that net gain. Bacteria cultivation is
   // the documented exception: productivity duplicates the full output of 4 bacteria.
   const catalystInput=(recipe.ingredients||[]).filter(x=>x.id===itemId).reduce((sum,x)=>sum+x.amount,0);
   const netOutput=output.amount-catalystInput;
   if(!(netOutput>0)){nodes.push({itemId,rate,depth,method:null,path,error:"Rendement net nul ou négatif"});return;}
   const machines=chainMachineOptions(recipe);
   const machine=machines.find(m=>m.id===chainMachineChoices[itemId])||null;
   const productivityBonus=recipe.allowProductivity?Number(machine?.baseProductivityBonus||0):0;
   const fullOutputProductivity=["copper-bacteria-cultivation","iron-bacteria-cultivation"].includes(recipe.id);
   const effectiveNetOutput=fullOutputProductivity
     ? output.amount*(1+productivityBonus)-catalystInput
     : netOutput*(1+productivityBonus);
   const craftsPerMinute=rate/effectiveNetOutput;
   const cyclesPerMinutePerMachine=60/(recipe.time||1)*(machine?.speed||1);
   const machineCount=machine?craftsPerMinute/cyclesPerMinutePerMachine:null;
   const fuelPerMinute=machine?.nutrientConsumptionPerSecond?machine.nutrientConsumptionPerSecond*60*machineCount:0;
   const node={itemId,rate,depth,method,recipe,machine,machines,machineCount,fuelPerMinute,craftsPerMinute,netOutput,catalystInput,productivityBonus,effectiveNetOutput,fullOutputProductivity,path};
   nodes.push(node);visiting.add(itemId);
   (recipe.ingredients||[]).filter(ingredient=>ingredient.id!==itemId).forEach(ingredient=>visit(ingredient.id,craftsPerMinute*ingredient.amount,depth+1,path.concat(itemId)));
   visiting.delete(itemId);
 }
 const rootRecipe=chainRecipes.find(r=>r.id===selectedRecipeId);
 visit(rootId,rootRate,0,[],rootRecipe);
 return {nodes};
}
function ensureQuantityControl(){
 const host=document.getElementById("selected-product");if(!host||!selectedProductId)return;
 if(document.getElementById("target-rate-control"))return;
 const control=document.createElement("div");control.id="target-rate-control";control.className="target-rate-control";
 control.innerHTML='<label for="target-rate-input">Quantité souhaitée pour le produit final</label><div class="target-rate-row"><input id="target-rate-input" type="number" min="0.01" step="1" value="'+chainQuantityPerMinute+'"><span>objets / minute</span></div><small>Les besoins sont calculés selon les méthodes que tu sélectionnes.</small>';
 host.appendChild(control);
 control.querySelector("input").addEventListener("input",e=>{const v=Number(e.target.value);if(v>0&&Number.isFinite(v)){chainQuantityPerMinute=v;renderProductionChain();}});
}
function renderProductionChain(){
 const host=document.getElementById("machines-content");if(!host)return;
 if(!selectedProductId||!selectedRecipeId){host.innerHTML='<p class="muted">Choisis un produit et une recette dans le premier onglet.</p>';return;}
 const root=chainItem(selectedProductId),rootRecipe=chainRecipes.find(r=>r.id===selectedRecipeId);
 if(!root||!rootRecipe){host.innerHTML='<p class="muted">Produit ou recette introuvable.</p>';return;}
 const tree=buildProductionTree(selectedProductId,chainQuantityPerMinute);
 host.innerHTML='<div class="target-summary"><div><small>OBJECTIF FINAL · '+chainEsc(chainPlanet.toUpperCase())+'</small><strong>'+chainEsc(root.nameFr||root.nameEn)+'</strong></div><div class="target-number">'+chainQuantityPerMinute.toLocaleString("fr-FR",{maximumFractionDigits:2})+'<small>/ min</small></div></div><p class="chain-explainer">Choisis toi-même une méthode pour chaque ingrédient. Les technologies ne filtrent pas les recettes ; seules les conditions de planète comptent.</p>'+tree.nodes.map(renderChainNode).join("")+'<div class="chain-note">Les méthodes non sélectionnées restent en attente : aucune recette ne sera choisie automatiquement. Calcul des machines basé sur le temps de cycle et la vitesse de fabrication.</div>';
 host.querySelectorAll("[data-chain-method]").forEach(s=>s.addEventListener("change",()=>{const id=s.dataset.chainMethod;if(s.value)chainRecipeChoices[id]=s.value;else delete chainRecipeChoices[id];delete chainMachineChoices[id];renderProductionChain();}));
 host.querySelectorAll("[data-chain-machine]").forEach(s=>s.addEventListener("change",()=>{chainMachineChoices[s.dataset.chainMachine]=s.value;renderProductionChain();}));
 renderProductionTree(tree);
}
function renderChainNode(node){
 const item=chainItem(node.itemId),icon=item?.icon?'<img src="'+chainEsc(item.icon)+'" alt="">':"";
 const rate=node.rate.toLocaleString("fr-FR",{maximumFractionDigits:3});
 if(node.cycle)return '<article class="chain-node chain-cycle"><b>'+chainEsc(chainName(node.itemId))+'</b><span>'+rate+'/min · boucle détectée</span></article>';
 const methods=chainMethodsFor(node.itemId),method=node.method;
 let controls='<label class="chain-label">Méthode pour obtenir cette ressource<select data-chain-method="'+chainEsc(node.itemId)+'"><option value="">— Choisir une méthode —</option>'+methods.map(m=>'<option value="'+chainEsc(m.id)+'" '+(method?.id===m.id?'selected':'')+'>'+chainEsc(m.label)+(m.kind==="extraction"?' · Extraction':'')+'</option>').join("")+'</select></label>';
 let details="";
 if(method?.kind==="spoilage"){
   details='<div class="chain-machine-stats">Transformation native par péremption : <b>'+chainEsc(node.sourceItem.nameFr||node.sourceItem.nameEn||node.sourceItem.id)+' → '+chainEsc(chainName(node.itemId))+'</b></div><div class="chain-recipe-meta">Durée de péremption : '+node.spoilSeconds.toLocaleString("fr-FR",{maximumFractionDigits:2})+' s · Stock moyen en transit (fraîcheur 100 %) : '+node.spoilBuffer.toLocaleString("fr-FR",{maximumFractionDigits:2})+' '+chainEsc(node.sourceItem.nameFr||node.sourceItem.nameEn||node.sourceItem.id)+'</div>';
 }else if(method?.kind==="recipe"){
   const recipe=method.recipe,machines=chainMachineOptions(recipe),machine=node.machine;
   details='<label class="chain-label">Machine<select data-chain-machine="'+chainEsc(node.itemId)+'"><option value="">— Choisir une machine —</option>'+machines.map(m=>'<option value="'+chainEsc(m.id)+'" '+(machine?.id===m.id?'selected':'')+'>'+chainEsc(m.nameFr||m.nameEn||m.id)+' · ×'+m.speed+'</option>').join("")+'</select></label><div class="chain-machine-stats">'+(machine?'Machines nécessaires : <b>'+node.machineCount.toLocaleString("fr-FR",{maximumFractionDigits:2})+'</b>':'Choisis une machine compatible')+'</div>'+(machine?.energySource==="nutrients"?'<div class="chain-recipe-meta">Carburant biologique : <b>'+node.fuelPerMinute.toLocaleString("fr-FR",{maximumFractionDigits:2})+' nutriments/min</b> (la Biochambre ne consomme pas le réseau électrique)</div>':'')+'<div class="chain-recipe-meta">'+chainEsc(recipe.category)+' · '+recipe.time+' s/cycle'+(node.catalystInput>0?' · catalyseur restitué : '+node.catalystInput.toLocaleString("fr-FR",{maximumFractionDigits:3})+' '+chainEsc(chainName(node.itemId))+'/cycle':'')+(node.productivityBonus>0?' · productivité intégrée : +'+(node.productivityBonus*100).toLocaleString("fr-FR",{maximumFractionDigits:1})+' %':'')+(node.catalystInput>0?' · rendement net effectif : '+node.effectiveNetOutput.toLocaleString("fr-FR",{maximumFractionDigits:3})+' '+chainEsc(chainName(node.itemId))+'/cycle':'')+(!machine&&machines.some(m=>Number(m.baseProductivityBonus)>0)?' · calcul provisoire sans bonus machine (machine à choisir)':'')+'</div>';
 }else if(method?.kind==="harvest"){
   details='<div class="chain-machine-stats">Tour agricole : <b>'+node.towersRequired+' tour(s)</b> · '+node.plantsRequired.toLocaleString("fr-FR",{maximumFractionDigits:1})+' plantes actives</div><div class="chain-recipe-meta">Débit moyen : '+node.ratePerPlant.toLocaleString("fr-FR",{maximumFractionDigits:2})+' fruits/min/plante · puissance nominale des tours lorsqu’elles travaillent : '+(node.energyW/1000).toLocaleString("fr-FR",{maximumFractionDigits:1})+' kW</div><div class="chain-recipe-meta">La tour ne consomme pas d’électricité pendant l’attente de la pousse. Estimation en régime établi, avec des sols adaptés, des graines et des plantes mûres. Les temps de déplacement, les récoltes par lots et les ruptures de graines ne sont pas simulés.</div>';
 }else if(method?.kind==="extraction"){
   details='<div class="chain-machine-stats">Extraction : <b>'+chainEsc(method.extractor.nameFr||method.extractor.nameEn)+'</b></div><div class="chain-recipe-meta">Rendement exact à calculer selon le gisement et les paramètres de la foreuse.</div>';
 }else if(!methods.length){
   details='<div class="chain-unavailable">Aucune méthode référencée pour cette ressource sur '+chainEsc(chainPlanet)+'.</div>';
 }else details='<div class="chain-unavailable">'+methods.length+' méthodes disponibles sur '+chainEsc(chainPlanet)+'. Sélectionne celle que tu veux utiliser.</div>';
 return '<article class="chain-node" style="--depth:'+Math.min(node.depth,5)+'"><div class="chain-node-head">'+icon+'<div class="chain-node-title"><strong>'+chainEsc(chainName(node.itemId))+'</strong><small>'+(node.depth===0?'PRODUIT FINAL':'BESOIN · NIVEAU '+node.depth)+'</small></div><b class="chain-rate">'+rate+'<small>/ min</small></b></div>'+controls+details+'</article>';
}
function renderProductionTree(existing){
 const host=document.getElementById("tree-content");if(!host)return;
 if(!selectedProductId||!selectedRecipeId){host.innerHTML='<p class="muted">Choisis un produit et une recette pour construire l’arbre.</p>';return;}
 const tree=existing||buildProductionTree(selectedProductId,chainQuantityPerMinute);
 host.innerHTML='<div class="tree-summary"><strong>'+chainEsc(chainName(selectedProductId))+'</strong><span>'+chainQuantityPerMinute.toLocaleString("fr-FR",{maximumFractionDigits:2})+' / minute</span></div><div class="tree-list">'+tree.nodes.map(n=>'<div class="tree-row" style="--depth:'+Math.min(n.depth,5)+'"><span class="tree-depth">'+(n.depth===0?'FINAL':'↳ '+n.depth)+'</span><b>'+chainEsc(chainName(n.itemId))+'</b><span>'+n.rate.toLocaleString("fr-FR",{maximumFractionDigits:3})+'/min</span><small>'+(n.method?.kind==="recipe"?chainEsc(n.method.recipe.nameFr||n.method.recipe.nameEn):n.method?.kind==="extraction"?"Extraction : "+chainEsc(n.method.extractor.nameFr):n.method?.kind==="harvest"?"Récolte par tour agricole":n.method?.kind==="spoilage"?"Péremption de "+chainEsc(n.method.sourceItem.nameFr||n.method.sourceItem.nameEn):"Méthode à choisir")+'</small></div>').join("")+'</div>';
}
async function loadProductionChain(){
 const [ir,rr,mr,er,ar]=await Promise.all([fetch("./data/items.json"),fetch("./data/recipes.json"),fetch("./data/machines.json"),fetch("./data/extraction-machines.json"),fetch("./data/agriculture.json")]);
 if(!ir.ok||!rr.ok||!mr.ok||!er.ok||!ar.ok)throw new Error("Chargement des données de production impossible");
 chainItems=await ir.json();chainRecipes=await rr.json();chainMachines=await mr.json();chainExtractors=await er.json();chainAgriculture=await ar.json();
 document.querySelectorAll("[data-planet]").forEach(b=>b.addEventListener("click",()=>setPlannerPlanet(b.dataset.planet)));
 const selectedHost=document.getElementById("selected-product");
 if(selectedHost)new MutationObserver(()=>{if(selectedProductId)ensureQuantityControl();}).observe(selectedHost,{childList:true,subtree:true});
 document.addEventListener("click",event=>{
  if(event.target.closest("[data-item]")){Object.keys(chainRecipeChoices).forEach(k=>delete chainRecipeChoices[k]);Object.keys(chainMachineChoices).forEach(k=>delete chainMachineChoices[k]);setTimeout(()=>{ensureQuantityControl();renderProductionChain();},30);}
  if(event.target.closest("#change-recipe,[data-recipe]"))setTimeout(()=>{if(selectedProductId){delete chainMachineChoices[selectedProductId];ensureQuantityControl();renderProductionChain();}},30);
  if(event.target.closest("#clear-selection"))setTimeout(()=>{document.getElementById("machines-content").innerHTML='<p class="muted">Choisis un produit et une recette dans le premier onglet.</p>';},30);
  if(event.target.closest('[data-tab="machines"]'))setTimeout(()=>{ensureQuantityControl();renderProductionChain();},30);
  if(event.target.closest('[data-tab="tree"]'))setTimeout(()=>renderProductionTree(),30);
 });
 if(selectedProductId){ensureQuantityControl();renderProductionChain();}
}
loadProductionChain().catch(error=>{const h=document.getElementById("machines-content");if(h)h.innerHTML='<p class="muted">'+chainEsc(error.message)+'</p>';});
