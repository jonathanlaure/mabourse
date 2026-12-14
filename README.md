# Ma Bourse

Application web progressive (PWA) mobile-first pour suivre rapidement les **40 actions du CAC 40** et les valeurs phares du **Nasdaq**, avec boutons de période rapides **30m**, **4h** et **1J**.

## Fonctionnalités

- Toutes les actions du **CAC 40** (40 valeurs) + sélection **Nasdaq** + onglet **Favoris**
- Recherche instantanée par nom, ticker ou secteur
- Boutons rapides de période : **30m**, **4h**, **1J**
- Graphique interactif **Bougies / Courbe** adapté au tactile
- Proxy `/api/chart` intégré (dev local + Cloudflare Pages Function) et cache hors-ligne

## Développement local

```bash
npm install
npm run dev
```

## Déploiement Cloudflare Pages

- **Commande de build :** `npm run build`
- **Dossier de sortie :** `dist`
