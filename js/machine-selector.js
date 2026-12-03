let machineCatalog=[];
let selectedMachineId="";
async function loadMachineCatalog(){
  const response=await fetch("./data/machines.json");
  if(!response.ok)throw new Error("Chargement des machines impossible");
  machineCatalog=await response.json();
  renderMachineChoices();
}
function renderMachineChoices(){
  const host=document.getElementById("machines-content");
  if(!host)return;
  if(!selectedProductId||!selectedRecipeId){
    host.innerHTML='<p class="muted">Choisis d’abord un produit et sa recette dans l’onglet Produit & recette.</p>';
    return;
  }
  const recipe=recipes.find(r=>r.id===selectedRecipeId);
  if(!recipe){host.innerHTML='<p class="muted">Recette introuvable.</p>';return;}
  const compatible=machineCatalog.filter(m=>(m.categories||[]).includes(recipe.category));
  const product=items.find(i=>i.id===selectedProductId);
  const chosen=compatible.find(m=>m.id===selectedMachineId);
  host.innerHTML=
    '<div class="machine-context"><div><small>RECETTE</small><strong>'+esc(recipe.nameFr||recipe.nameEn||recipe.id)+'</strong><span>Catégorie : '+esc(recipe.category)+'</span></div><div><small>PRODUIT</small><strong>'+esc(product?.nameFr||selectedProductId)+'</strong></div></div>'+
    '<div class="machine-heading"><b>Machines compatibles</b><span>'+compatible.length+' disponibles</span></div>'+
    (compatible.length?'<div class="machine-grid">'+compatible.map(m=>
      '<button type="button" class="machine-card '+(m.id===selectedMachineId?'selected':'')+'" data-machine-choice="'+esc(m.id)+'">'+
      (m.icon?'<img src="'+esc(m.icon)+'" alt="" loading="lazy">':'')+
      '<strong>'+esc(m.nameFr||m.nameEn||m.id)+'</strong>'+
      '<span class="machine-speed">Vitesse × '+m.speed+'</span>'+
      '<span class="machine-meta">'+(m.moduleSlots??0)+' emplacement(s) de module</span>'+
      '<span class="machine-meta">'+(m.energyConsumptionW!=null?(m.energyConsumptionW/1000).toLocaleString("fr-FR")+' kW':'Énergie non renseignée')+'</span>'+
      (m.edition==='space-age'?'<small class="machine-edition">SPACE AGE</small>':'')+
      '</button>').join('')+'</div>':'<p class="muted">Aucune machine compatible avec cette recette dans notre catalogue.</p>')+
    (chosen?'<div class="machine-confirm"><span>Machine choisie</span><strong>'+esc(chosen.nameFr||chosen.nameEn)+'</strong><button type="button" id="clear-machine-choice">Changer</button></div>':'<p class="selection-hint">Choisis la machine que tu souhaites utiliser. Tu pourras la modifier à tout moment.</p>');
  host.querySelectorAll('[data-machine-choice]').forEach(button=>button.addEventListener('click',()=>{
    selectedMachineId=button.dataset.machineChoice;
    renderMachineChoices();
  }));
  const clear=document.getElementById('clear-machine-choice');
  if(clear)clear.addEventListener('click',()=>{selectedMachineId='';renderMachineChoices();});
}
document.addEventListener('click',event=>{
  if(event.target.closest('[data-item],[data-recipe]'))selectedMachineId='';
  if(event.target.closest('[data-item],[data-recipe],#change-recipe,#clear-selection')){
    setTimeout(renderMachineChoices,0);
  }
  if(event.target.closest('[data-tab="machines"]'))renderMachineChoices();
});
loadMachineCatalog().catch(error=>{
  const host=document.getElementById('machines-content');
  if(host)host.innerHTML='<p class="muted">'+esc(error.message)+'</p>';
});
