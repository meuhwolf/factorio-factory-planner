# Factorio Factory Planner

Base de données structurée pour **Factorio 2.0.77 + Space Age**.

## État de la base

Import du catalogue complet de prototypes, sans filtrer les recettes par planète ou par extension :

- **333 objets et fluides**
- **659 recettes** (216 édition de base, 443 Space Age)
- **17 machines de fabrication**
- **5 équipements d'extraction** (foreuses, chevalet de pompage et pompe côtière)
- **11 équipements énergétiques** (production, stockage, transfert de chaleur et fusion)
- **28 équipements de logistique** (convoyeurs, bras, tuyaux, trains et robots)
- **23 éléments de stockage et réseau** (coffres, roboports, diffuseur et modules)
- **26 matières premières identifiées par la source**

Les 17 machines correspondent aux bâtiments de fabrication associés aux catégories de recettes. Les équipements d'extraction sont dans `data/extraction-machines.json`. Les centrales et les consommateurs d'énergie devront être ajoutés dans un catalogue séparé, avec leurs propres propriétés.\n\nLes propriétés de péremption des objets sont conservées séparément des recettes : un objet qui se gâte n'est pas transformé en recette artificielle. Les recettes cachées sont conservées avec `hidden: true`. Les recettes Space Age gardent leurs `surfaceConditions` afin de pouvoir les filtrer par planète/environnement plus tard.

## Fichiers

- `data/items.json` : objets, fluides, noms source, icônes référencées, indicateur de matière première et propriétés natives de péremption (`spoilResult`, `spoilTicks`, `spoilEffect`, bonus de qualité).
- `data/recipes.json` : recettes, ingrédients, quantités, produits, temps, catégorie, extension, déblocage, productivité, qualité et conditions de surface.
- `data/machines.json` : machines, vitesse de fabrication, catégories compatibles, emplacements de modules et dimensions.
- `data/agriculture.json` : tour agricole, cultures de Gleba, temps de croissance, rendements par plante et limites de capacité.
- `data/extraction-machines.json` : foreuses, chevalet de pompage et pompe côtière, avec vitesses, zones, énergie, modules, pollution et règles d'extraction.
- `data/power-machines.json` : chaudières, générateurs vapeur, solaire, accumulateurs, nucléaire, échangeurs, tuyaux de chaleur, tour de chauffage et fusion.
- `data/logistics-equipment.json` : convoyeurs, souterrains, répartiteurs, bras, tuyaux, pompes, réservoirs, véhicules ferroviaires et robots logistiques.
- `data/storage-modules-network.json` : coffres, roboports, diffuseur, modules de vitesse, efficacité, productivité et qualité.
- `data/metadata.json` : version du jeu, provenance, extensions et liste des matières premières.

## Provenance

Catalogue source : [catalog-2.0.77.json](https://raw.githubusercontent.com/0sdknum/factorio-live-planner/main/internal/entities/factorio-recipe/config/catalog-2.0.77.json)

La source indique Factorio **2.0.77**, distribution **official-headless**, avec les mods `base`, `elevated-rails`, `quality` et `space-age`. Les données sont importées et normalisées pour le projet; les noms français précédemment présents sont conservés. Les autres noms gardent le nom de la source.

## Règles de calcul documentées

- Les bonus de productivité intégrés aux machines sont pris en compte uniquement lorsqu'une machine est sélectionnée et que la recette autorise la productivité. Sans machine choisie, le rendement affiché reste provisoire et n'inclut aucun bonus de machine.
- Pour les recettes catalytiques ordinaires, le bonus s'applique au gain net après restitution du catalyseur.
- Exception documentée par le wiki officiel : les recettes de culture des bactéries de cuivre et de fer appliquent la productivité à la sortie complète de 4 bactéries, et non au seul gain net. Le catalyseur consommé est ensuite retranché pour obtenir le rendement net.
- Références de vérification : [Biochambre — wiki Factorio](https://wiki.factorio.com/Biochamber), [Productivité — wiki Factorio](https://wiki.factorio.com/Productivity), [Bactéries de cuivre — wiki Factorio](https://wiki.factorio.com/Copper_bacteria), [prototypes officiels Wube](https://github.com/wube/factorio-data/blob/master/space-age/prototypes/recipe.lua).

## Vérifications effectuées à l'import

- Chaque ingrédient et chaque produit d'une recette doit correspondre à un objet ou fluide du catalogue.
- Les catégories de recettes sont recoupées avec les catégories des machines. Les 10 recettes techniques `parameters` sont identifiées séparément et ne sont pas des recettes de fabrication ordinaires.
- Les identifiants sont conservés tels que fournis par la source.

**Important :** cette base est une importation du catalogue de prototypes, pas encore une validation manuelle de chaque recette en jeu. Les conditions de surface doivent être utilisées pour déterminer les recettes accessibles sur chaque planète. Les icônes des équipements sont référencées par leur nom de ressource; les fichiers image ne sont pas encore copiés dans le dépôt.

## Étape suivante

Auditer et compléter les données par planète et vérifier les chaînes de production avant de reconstruire l'interface et le moteur de calcul.


## Données de péremption Space Age

Les 13 objets périssables du jeu sont renseignés avec leur durée native en ticks (`spoilTicks`) et leur résultat (`spoilResult`) ou effet d'entité (`spoilEffect`). Les bactéries de fer et de cuivre deviennent respectivement du minerai de fer et de cuivre; les autres objets concernés deviennent du spoilage, sauf les œufs et le spawner captif qui déclenchent un effet d'apparition d'ennemi. Le bonus de durée lié à la qualité est également stocké. Ces transformations restent des propriétés d'objets, jamais des recettes de fabrication ajoutées artificiellement.

Le moteur de chaîne calcule également le besoin en nutriments/minute des Biochambres à partir de la consommation de carburant du catalogue. Ce besoin est distinct de la consommation électrique du réseau.
