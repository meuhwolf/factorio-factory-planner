const DATA_BASE = "./data/";
let db = null;
let activeCategory = "all";
let selectedProductId = "";
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const categories = [
  {id:"all",label:"Tout",icon:"▦"},
  {id:"item",label:"Objets",icon:"⚙"},
  {id:"fluid",label:"Fluides",icon:"◉"},
  {id:"raw",label:"Ressources brutes",icon:"⛏"}
];
async function loadDatabase() {
  const response = await fetch(DATA_BASE + "items.json");
  if (!response.ok) throw new Error("items.json : HTTP " + response.status);
  db = await response.json();
  $("data-status").textContent = "Catalogue chargé · " + db.length + " éléments";
  $("item-count").textContent = db.length + " éléments";
  renderCategories();
  renderProducts();
}
function renderCategories() {
  const counts = {
    all: db.length,
    item: db.filter(x=>x.type==="item").length,
    fluid: db.filter(x=>x.type==="fluid").length,
    raw: db.filter(x=>x.raw).length
  };
  $("category-grid").innerHTML = categories.map(c =>
    '<button type="button" class="category-card '+(activeCategory===c.id?'active':'')+'" data-category="'+c.id+'"><span class="category-icon">'+c.icon+'</span><span>'+c.label+'</span><small>'+counts[c.id]+'</small></button>'
  ).join("");
  $("category-grid").querySelectorAll("[data-category]").forEach(button => button.addEventListener("click",()=>{
    activeCategory=button.dataset.category;
    renderCategories();
    renderProducts($("product-search").value);
  }));
}
function renderProducts(filter="") {
  const query=filter.trim().toLocaleLowerCase("fr");
  const list=db.filter(item=>{
    const categoryMatch=activeCategory==="all" ||
      (activeCategory==="raw" ? item.raw : item.type===activeCategory);
    const searchMatch=!query || item.nameFr.toLocaleLowerCase("fr").includes(query) ||
      item.nameEn.toLocaleLowerCase("en").includes(query) || item.id.includes(query);
    return categoryMatch && searchMatch;
  }).sort((a,b)=>a.nameFr.localeCompare(b.nameFr,"fr"));
  $("item-count").textContent=list.length+" / "+db.length+" éléments";
  $("item-grid").innerHTML=list.length ? list.map(item=>
    '<button type="button" class="item-card '+(selectedProductId===item.id?'selected':'')+'" data-item="'+esc(item.id)+'">'+
      (item.icon ? '<img src="'+esc(item.icon)+'" alt="" loading="lazy" onerror="this.classList.add(\'icon-missing\');this.removeAttribute(\'src\')">' : '<span class="item-icon-fallback">?</span>')+
      '<span class="item-name">'+esc(item.nameFr)+'</span></button>'
  ).join("") : '<p class="muted">Aucun élément trouvé dans cette catégorie.</p>';
  $("item-grid").querySelectorAll("[data-item]").forEach(button=>button.addEventListener("click",()=>{
    selectedProductId=button.dataset.item;
    renderProducts($("product-search").value);
    renderSelectedProduct();
  }));
}
function renderSelectedProduct() {
  const item=db.find(x=>x.id===selectedProductId);
  if(!item){$("selected-product").innerHTML="";return;}
  $("selected-product").innerHTML=
    '<div class="selected-product-card">'+
    (item.icon?'<img src="'+esc(item.icon)+'" alt="" onerror="this.style.display=\'none\'">':'')+
    '<div><small>PRODUIT SÉLECTIONNÉ</small><strong>'+esc(item.nameFr)+'</strong><span>'+ (item.type==="fluid"?"Fluide":"Objet")+(item.raw?" · Ressource brute":"")+'</span></div>'+
    '<button type="button" class="change-selection" id="clear-selection">Changer</button></div>';
  $("clear-selection").addEventListener("click",()=>{selectedProductId="";renderProducts($("product-search").value);renderSelectedProduct();});
}
$("product-search").addEventListener("input",e=>renderProducts(e.target.value));
loadDatabase().catch(error=>{
  $("data-status").textContent="Erreur de chargement";
  $("item-grid").innerHTML='<p class="muted">'+esc(error.message)+'</p>';
});
