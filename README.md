# Factorio Factory Planner

Calculateur de production pour **Factorio 2.0.77 + Space Age**, avec Nauvis comme première planète.

## Version actuelle : V0.2 — calculateur Nauvis testable

- Sélection d'un objet et d'un débit en objets/minute.
- Sélection de la recette quand plusieurs recettes produisent le même objet.
- Choix de la machine pour le produit final.
- Décomposition récursive de la chaîne de production.
- Besoins en ressources brutes, composants intermédiaires et machines.
- Arbre de production consultable étape par étape.
- Interface adaptée au téléphone.

Le calcul actuel n'applique pas encore les modules, bonus de recherche, productivité, foreuses, pompes ni consommation électrique. Les machines des étapes intermédiaires utilisent automatiquement une machine de base compatible.

## Données

Le catalogue embarqué contient les recettes non cachées de l'édition de base, filtrées sur les catégories de machines de Nauvis :
- 201 recettes
- 207 objets et fluides utilisés
- 10 machines de base
- 13 ressources brutes identifiées

Source de départ : catalogue de prototypes Factorio 2.0.77 (distribution official-headless), référencé dans `data/metadata.json`. Les recettes non débloquées par technologie restent présentes et sont signalées comme verrouillées. Les données doivent encore être comparées en jeu avant d'être considérées comme définitivement validées.

## Lancer le calculateur

Ouvrir la page GitHub Pages du dépôt. Le navigateur charge les fichiers JSON locaux du dépôt ; aucune API externe n'est requise au fonctionnement.

## Structure

- `data/` : objets, recettes, machines et métadonnées Nauvis.
- `css/` : présentation.
- `js/` : chargement des données et calculs.
- `docs/` : notes de validation et provenance des données.

## Prochaines étapes

1. Tester les chaînes simples et intermédiaires sur téléphone.
2. Corriger les écarts constatés avec le jeu.
3. Ajouter le choix de machine pour chaque recette intermédiaire.
4. Ajouter les modules, bonus et dimensionnement des foreuses/fluides.
5. Compléter les recettes et contraintes Nauvis avant d'ouvrir les autres planètes.
