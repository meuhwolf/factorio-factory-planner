# Factorio Factory Planner

Calculateur de production pour **Factorio 2.0 + Space Age**.

## Principes
- Nauvis est la première planète traitée et validée.
- Les données du jeu sont séparées de l'interface dans `data/`.
- Le dépôt est la source de vérité des données utilisées par le calculateur.
- Toute donnée non vérifiée doit rester marquée comme incomplète : aucune recette ne doit être devinée.
- Interface sombre à ambiance industrielle, adaptée au téléphone.

## Lancer le calculateur
Ouvrir `index.html` depuis un hébergement web (par exemple GitHub Pages). Le navigateur charge les fichiers JSON du dépôt.

## Structure
- `data/` : recettes, objets, fluides, machines, technologies, planètes et modules.
- `css/` : présentation.
- `js/` : chargement des données et calculs.
- `docs/` : notes de validation et provenance des données.

## État
Prototype V0.1 : structure et moteur de calcul initial. Le catalogue complet de Nauvis reste à collecter et vérifier.
