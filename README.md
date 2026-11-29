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
3. **Géométrie** : rotation 90°, retournements, recadrage interactif (poignées), redimensionnement.
4. **Historique** : Annuler / Rétablir (Ctrl+Z, Ctrl+Shift+Z ou Ctrl+Y).
5. **Comparer avant / après** avec le curseur, zoomez avec le curseur ou la molette.
6. **Exporter** en PNG, JPEG ou WebP (avec réglage de qualité).

## Confidentialité

Le traitement se fait exclusivement via l'API Canvas du navigateur, en local.
L'application ne contient aucun appel réseau : vous pouvez l'utiliser hors ligne.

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
src/app.js        Liaison interface / canvas / événements
tests/            Tests unitaires Node
```
