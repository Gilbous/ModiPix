# ModiPix

Application **100% locale** de retouche d'image. Toutes les opérations sont effectuées
directement dans votre navigateur, sur votre machine : **aucune image n'est jamais
envoyée sur Internet** (pas de serveur, pas de compte, pas de télémétrie).

## Lancer l'application

Aucune installation ni dépendance requise (HTML/CSS/JavaScript vanilla).

- Ouvrez simplement `index.html` dans votre navigateur, **ou**
- servez le dossier localement :

```bash
npm start          # puis ouvrir http://localhost:8000
# ou
python3 -m http.server 8000
```

## Utilisation

1. Ouvrez une image : bouton **Ouvrir**, glisser-déposer dans la zone de travail, ou coller une image (Ctrl+V).
2. Ajustez les **filtres** (luminosité, contraste, saturation, gamma, teinte, flou, netteté, vignettage, N&B, sépia, négatif).
3. **Géométrie** : rotation 90°, retournements, redimensionnement en pixels. Le bouton **🔗** lie la largeur et la hauteur : si vous ne changez qu'une des deux valeurs, l'autre est recalculée pour conserver les proportions de l'image (état mémorisé).
4. **Recadrage en centimètres** : choisissez la **définition (DPI)** (96, 150, 300, 600) et la **taille finale en cm** (L × H), puis cliquez sur **Préparer le recadrage**. L'image est agrandie/réduite pour couvrir la taille cible (une dimension est exacte, l'autre déborde), un **cadre de la taille exacte en cm** apparaît : déplacez-le pour recentrer, puis **Valider**. **Seul le contenu du cadre est exporté**, à la taille demandée en cm — même si vous exportez directement pendant que le cadre est affiché, sans cliquer sur Valider.
5. **Historique** : Annuler / Rétablir (Ctrl+Z, Ctrl+Shift+Z ou Ctrl+Y).
6. **Comparer avant / après** avec le curseur, zoomez avec le curseur ou la molette.
7. **Exporter** en PNG, JPEG ou WebP (avec réglage de qualité). Pour PNG et JPEG, la définition (DPI) est inscrite dans les métadonnées du fichier, donc la taille en cm est conservée à l'ouverture dans d'autres logiciels.

Le panneau de gauche est **redimensionnable** (tirer la barre verticale entre le panneau et la zone de travail) ; la largeur choisie est mémorisée.

## Confidentialité

Le traitement se fait exclusivement via l'API Canvas du navigateur, en local.
L'application ne contient aucun appel réseau : vous pouvez l'utiliser hors ligne.
Toutes les modifications (filtres, recadrage, etc.) sont appliquées **en temps réel,
uniquement en mémoire** : rien n'est écrit sur disque tant que vous ne cliquez pas
sur « Télécharger l'image ».

## Tests

```bash
npm test
```

Tests unitaires Node (`node:test`) sur le moteur de pixels (`src/pixels.js`) et
l'historique d'annulation (`src/history.js`).

## Structure du projet

```
index.html        Page de l'application
styles.css        Feuille de style
src/pixels.js     Moteur de traitement d'image (fonctions pures, testables sous Node)
src/history.js    Pile d'historique annuler/rétablir
src/cm.js         Conversions px ↔ cm selon la définition (DPI) et calcul de l'échelle cible
src/metadata.js   Écriture des métadonnées DPI dans les PNG (pHYs) et JPEG (JFIF) exportés
src/app.js        Liaison interface / canvas / événements
tests/            Tests unitaires Node
```
