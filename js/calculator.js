const DATA_BASE = "./data/";
let db = null;
const $ = id => document.getElementById(id);
const fmt = n => Number(n || 0).toLocaleString("fr-FR", {maximumFractionDigits:2});
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const machinePriority = ["stone-furnace","assembling-machine-1","steel-furnace","chemical-plant","oil-refinery","centrifuge","electric-furnace","assembling-machine-2","assembling-machine-3","rocket-silo"];
let selectedMachine = "";

async function loadDatabase() {
  const names = ["items","recipes","machines","metadata"];
  const values = await Promise.all(names.map(async name => {
    const response = await fetch(DATA_BASE + name + ".json");
    if (!response.ok) throw new Error(name + ".json : HTTP " + response.status);
    return [name, await response.json()];
  }));
  db = Object.fromEntries(values);
  $("data-status").textContent = "Base Nauvis chargée";
  $("recipe-count").textContent = db.recipes.length + " recettes · " + db.items.length + " objets";
  $("raw-count").textContent = db.metadata.rawMaterialIds.length + " ressources brutes";
  populateProducts();
}

function recipeListFor(itemId) {
  return db.recipes.filter(r => r.products.some(p => p.id === itemId));
}
function compatibleMachines(recipe) {
  return db.machines.filter(m => (m.categories || []).includes(recipe.category));
}
function defaultMachine(recipe) {
  const list = compatibleMachines(recipe);
  for (const id of machinePriority) {
    const found = list.find(m => m.id === id);
    if (found) return found;
  }
  return list.sort((a,b) => a.speed - b.speed)[0] || null;
}
function itemName(id) {
  const item = db.items.find(x => x.id === id);
  return item ? item.nameFr : id;
}
function bestRecipe(itemId, preferredId) {
  const list = recipeListFor(itemId);
  if (preferredId) {
    const chosen = list.find(r => r.id === preferredId);
    if (chosen) return chosen;
  }
  return list.find(r => r.enabled) || list[0] || null;
}
function populateProducts(filter = "") {
  const select = $("product-select");
  const previous = select.value;
  const produced = new Set(db.recipes.flatMap(r => r.products.map(p => p.id)));
  const query = filter.trim().toLocaleLowerCase("fr");
  const options = db.items.filter(i => produced.has(i.id) && (!query || i.nameFr.toLocaleLowerCase("fr").includes(query) || i.id.includes(query)));
  options.sort((a,b) => a.nameFr.localeCompare(b.nameFr,"fr"));
  select.innerHTML = options.map(i => '<option value="' + esc(i.id) + '">' + esc(i.nameFr) + '</option>').join("");
  if (options.some(i => i.id === previous)) select.value = previous;
  else if (options.some(i => i.id === "electronic-circuit")) select.value = "electronic-circuit";
  else if (options.length) select.value = options[0].id;
  updateRecipeControls();
}
function updateRecipeControls() {
  if (!db) return;
  const id = $("product-select").value;
  const recipes = recipeListFor(id);
  const old = $("recipe-select").value;
  $("recipe-select").innerHTML = recipes.map(r => '<option value="' + esc(r.id) + '">' + esc(r.nameFr) + (r.enabled ? "" : " · verrouillée par technologie") + '</option>').join("");
  if (recipes.some(r => r.id === old)) $("recipe-select").value = old;
  const selected = recipes.find(r => r.id === $("recipe-select").value) || recipes[0];
  const machines = selected ? compatibleMachines(selected) : [];
  const previousMachine = selectedMachine;
  if (!selected || !machines.length) {
    $("machine-select").innerHTML = '<option value="">Aucune machine compatible</option>';
    selectedMachine = "";
  } else {
    const defaultId = machines.some(m => m.id === previousMachine) ? previousMachine : defaultMachine(selected).id;
    selectedMachine = defaultId;
    $("machine-select").innerHTML = machines.map(m => '<option value="' + esc(m.id) + '">' + esc(m.nameFr) + ' · vitesse ×' + fmt(m.speed) + '</option>').join("");
    $("machine-select").value = defaultId;
  }
}
function calculate() {
  if (!db) return;
  const target = $("product-select").value;
  const rate = Number($("target-rate").value);
  const recipe = bestRecipe(target, $("recipe-select").value);
  if (!target || !recipe || !Number.isFinite(rate) || rate <= 0) {
    $("results").innerHTML = '<div class="empty-state"><h2>Objectif invalide</h2><p>Choisis un produit et une quantité supérieure à zéro.</p></div>';
    return;
  }
  const raw = {};
  const machineTotals = {};
  const itemTotals = {};
  const warnings = [];
  function expand(itemId, neededPerMinute, depth = 0, path = [], forcedRecipe = null, isRoot = false) {
    itemTotals[itemId] = (itemTotals[itemId] || 0) + neededPerMinute;
    if (db.metadata.rawMaterialIds.includes(itemId)) {
      raw[itemId] = (raw[itemId] || 0) + neededPerMinute;
      return {itemId, neededPerMinute, raw:true, children:[]};
    }
    if (depth > 20) {
      raw[itemId] = (raw[itemId] || 0) + neededPerMinute;
      warnings.push("Profondeur maximale atteinte");
      return null;
    }
    const selectedRecipe = forcedRecipe || bestRecipe(itemId);
    if (!selectedRecipe) {
      raw[itemId] = (raw[itemId] || 0) + neededPerMinute;
      warnings.push("Recette inconnue pour " + itemName(itemId));
      return null;
    }
    if (path.includes(selectedRecipe.id)) {
      raw[itemId] = (raw[itemId] || 0) + neededPerMinute;
      warnings.push("Cycle détecté dans " + selectedRecipe.nameFr);
      return null;
    }
    const product = selectedRecipe.products.find(p => p.id === itemId) || selectedRecipe.products[0];
    const machine = isRoot ? db.machines.find(m => m.id === selectedMachine) : defaultMachine(selectedRecipe);
    if (!machine || !product) {
      raw[itemId] = (raw[itemId] || 0) + neededPerMinute;
      warnings.push("Machine compatible introuvable pour " + selectedRecipe.nameFr);
      return null;
    }
    const craftsPerMinute = neededPerMinute / product.amount;
    const machineCount = craftsPerMinute * selectedRecipe.time / (60 * machine.speed);
    if (!machineTotals[machine.id]) machineTotals[machine.id] = {machine, count:0, recipes:{}};
    machineTotals[machine.id].count += machineCount;
    machineTotals[machine.id].recipes[selectedRecipe.nameFr] = (machineTotals[machine.id].recipes[selectedRecipe.nameFr] || 0) + machineCount;
    const children = selectedRecipe.ingredients.map(ingredient => ({
      id:ingredient.id,
      amount:ingredient.amount * craftsPerMinute,
      node:expand(ingredient.id, ingredient.amount * craftsPerMinute, depth + 1, [...path, selectedRecipe.id])
    }));
    return {itemId, neededPerMinute, recipe:selectedRecipe, machine, machineCount, craftsPerMinute, children};
  }
  const root = expand(target, rate, 0, [], recipe, true);
  const rawRows = Object.entries(raw).sort((a,b)=>itemName(a[0]).localeCompare(itemName(b[0]),"fr"));
  const machineRows = Object.values(machineTotals).sort((a,b)=>a.machine.nameFr.localeCompare(b.machine.nameFr,"fr"));
  const itemRows = Object.entries(itemTotals).filter(([id])=>!db.metadata.rawMaterialIds.includes(id) && id !== target).sort((a,b)=>itemName(a[0]).localeCompare(itemName(b[0]),"fr"));
  $("results").innerHTML = `
    <div class="result-card">
      <div class="result-head"><div><div class="eyebrow">OBJECTIF DE PRODUCTION</div><h2>${esc(itemName(target))}</h2><span class="muted">${esc(recipe.nameFr)} · ${recipe.enabled ? "recette disponible" : "recette verrouillée par technologie"}</span></div><div class="result-number">${fmt(rate)}<small> / min</small></div></div>
      <div class="kpi-grid">
        <div class="result-item"><small>RESSOURCES BRUTES</small><b>${rawRows.length}</b><small>à extraire ou pomper</small></div>
        <div class="result-item"><small>TYPES DE MACHINES</small><b>${machineRows.length}</b><small>pour toute la chaîne</small></div>
        <div class="result-item"><small>ÉTAPES DE PRODUCTION</small><b>${countNodes(root)}</b><small>recettes dans la chaîne</small></div>
      </div>
    </div>
    <div class="result-card"><div class="panel-heading"><div><span class="step">01</span><h2>Matières premières nécessaires / min</h2></div></div>
      ${renderTable(rawRows.map(([id,q])=>[itemName(id),fmt(q)]),"Aucune ressource brute")}
    </div>
    <div class="result-card"><div class="panel-heading"><div><span class="step">02</span><h2>Machines à construire</h2></div></div>
      ${renderTable(machineRows.map(x=>[x.machine.nameFr,fmt(x.count)+" · "+Math.ceil(x.count-1e-9)+" à construire"]),"Aucune machine calculée")}
    </div>
    <div class="result-card"><div class="panel-heading"><div><span class="step">03</span><h2>Composants intermédiaires / min</h2></div></div>
      ${renderTable(itemRows.map(([id,q])=>[itemName(id),fmt(q)]),"Aucun composant intermédiaire")}
    </div>
    <div class="result-card"><div class="panel-heading"><div><span class="step">04</span><h2>Arbre de production</h2></div><span class="tag">DÉTAIL DE LA CHAÎNE</span></div>
      <div class="tree-root">${renderNode(root, true)}</div>
    </div>
    ${warnings.length ? '<div class="warning-note">À vérifier : '+warnings.map(esc).join(" · ")+'</div>' : ""}
    <p class="calculation-note">Calcul sans modules, bonus de recherche ni bonus de productivité. Les machines sont affichées en quantité théorique et en nombre entier à construire.</p>
  `;
}
function countNodes(node) {
  return node ? 1 + node.children.reduce((sum,c)=>sum+countNodes(c.node),0) : 0;
}
function renderTable(rows, empty) {
  if (!rows.length) return '<p class="muted">'+empty+'</p>';
  return '<div class="table-wrap"><table class="data-table"><thead><tr><th>Élément</th><th>Quantité</th></tr></thead><tbody>'+rows.map(r=>'<tr><td>'+esc(r[0])+'</td><td>'+esc(r[1])+'</td></tr>').join("")+'</tbody></table></div>';
}
function renderNode(node, root = false) {
  if (!node) return "";
  if (node.raw) return '<div class="tree-leaf">↳ '+esc(itemName(node.itemId))+' · '+fmt(node.neededPerMinute)+'/min · ressource brute</div>';
  const children = node.children.filter(c=>c.node);
  return '<details class="tree-node" '+(root?'open':'')+'><summary><span>'+esc(itemName(node.itemId))+'</span><small>'+fmt(node.neededPerMinute)+'/min · '+esc(node.recipe.nameFr)+' · '+esc(node.machine.nameFr)+' × '+fmt(node.machineCount)+'</small></summary>' +
    (children.length ? '<div class="tree-children">'+children.map(c=>renderNode(c.node)).join("")+'</div>' : '<div class="tree-leaf">Aucun ingrédient détaillé</div>')+'</details>';
}
$("calculate-btn").addEventListener("click", calculate);
$("product-select").addEventListener("change",()=>{updateRecipeControls();calculate();});
$("recipe-select").addEventListener("change",()=>{updateRecipeControls();calculate();});
$("machine-select").addEventListener("change",()=>{selectedMachine=$("machine-select").value;calculate();});
$("target-rate").addEventListener("input",()=>{if(db)calculate();});
$("product-search").addEventListener("input",e=>populateProducts(e.target.value));
loadDatabase().then(()=>calculate()).catch(error=>{
  $("data-status").textContent="Erreur de chargement";
  $("results").innerHTML='<div class="empty-state"><h2>Base de données indisponible</h2><p>'+esc(error.message)+'</p><p>Ouvre le site via GitHub Pages et vérifie ta connexion.</p></div>';
});
