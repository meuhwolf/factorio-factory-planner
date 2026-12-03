const DATA_BASE = "./data/";
let database = null;

async function loadDatabase() {
  const files = ["items.json", "recipes.json", "machines.json", "planets.json", "metadata.json"];
  const loaded = await Promise.all(files.map(async file => {
    const response = await fetch(DATA_BASE + file);
    if (!response.ok) throw new Error(file + " : HTTP " + response.status);
    return [file.replace(".json", ""), await response.json()];
  }));
  database = Object.fromEntries(loaded);
  document.getElementById("data-status").textContent = "Données chargées";
  document.getElementById("recipe-count").textContent = database.recipes.length + " recette(s) de démonstration";
  populateProducts();
}

function populateProducts() {
  const select = document.getElementById("product-select");
  select.innerHTML = "";
  database.items.filter(item => item.selectable).forEach(item => {
    const option = document.createElement("option");
    option.value = item.id;
    option.textContent = item.name;
    select.appendChild(option);
  });
}

function recipeFor(itemId) {
  return database.recipes.find(recipe => recipe.products.some(product => product.id === itemId));
}

function calculate() {
  const itemId = document.getElementById("product-select").value;
  const rate = Number(document.getElementById("target-rate").value);
  const item = database.items.find(entry => entry.id === itemId);
  const recipe = recipeFor(itemId);
  const output = document.getElementById("results");
  if (!item || !recipe || !Number.isFinite(rate) || rate <= 0) {
    output.innerHTML = '<div class="empty-state"><h2>Objectif invalide</h2><p>Choisis un produit et une quantité supérieure à zéro.</p></div>';
    return;
  }
  const product = recipe.products.find(entry => entry.id === itemId);
  const craftsPerSecond = rate / 60 / product.amount;
  const machines = craftsPerSecond * recipe.time / recipe.machineSpeed;
  const inputs = recipe.ingredients.map(input => {
    const ingredient = database.items.find(entry => entry.id === input.id);
    return {name: ingredient ? ingredient.name : input.id, amount: input.amount * craftsPerSecond * 60};
  });
  output.innerHTML = "";
  const card = document.createElement("div");
  card.className = "result-card";
  const head = document.createElement("div");
  head.className = "result-head";
  const title = document.createElement("div");
  title.innerHTML = '<div class="eyebrow">PRODUCTION CIBLE</div><h2>' + item.name + '</h2><span class="muted">Recette : ' + recipe.name + '</span>';
  const total = document.createElement("div");
  total.className = "result-number";
  total.textContent = rate.toLocaleString("fr-FR") + " / min";
  head.append(title, total);
  card.append(head);
  const list = document.createElement("div");
  list.className = "result-list";
  const machine = document.createElement("div");
  machine.className = "result-item";
  machine.innerHTML = '<small>MACHINES NÉCESSAIRES</small><b>' + machines.toLocaleString("fr-FR",{maximumFractionDigits:2}) + '</b><small>' + recipe.machine + ' · sans modules</small>';
  list.append(machine);
  inputs.forEach(input => {
    const box = document.createElement("div");
    box.className = "result-item";
    box.innerHTML = '<small>INGRÉDIENT / MIN</small><b>' + input.amount.toLocaleString("fr-FR",{maximumFractionDigits:2}) + '</b><small>' + input.name + '</small>';
    list.append(box);
  });
  card.append(list);
  output.append(card);
}

document.getElementById("calculate-btn").addEventListener("click", calculate);
loadDatabase().catch(error => {
  document.getElementById("data-status").textContent = "Erreur de chargement des données";
  document.getElementById("results").innerHTML = '<div class="empty-state"><h2>Base de données indisponible</h2><p>' + error.message + '</p><p>Ouvre le site via GitHub Pages ou un serveur web, pas directement en fichier local.</p></div>';
});