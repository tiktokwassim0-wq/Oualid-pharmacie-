# OUALID PARA — Boutique en ligne

Site vitrine e-commerce bilingue (français / arabe) avec catalogue de démonstration, recherche, filtres, panier et préparation de commande par WhatsApp.

## Pages
- `index.html` : page d'accueil (présentation, catégories, à propos, contact).
- `produits.html` : catalogue complet avec recherche et filtres.
Le panier et la langue sont conservés d'une page à l'autre.

## Panneau d'administration
- Ouverture : 3 clics rapides sur le logo, puis mot de passe (défini dans `admin.js`, constante `PASSWORD`).
- Permet d'ajouter / modifier / supprimer les produits (avec photo), de régler le numéro WhatsApp et la devise.
- Les modifications sont enregistrées dans le navigateur de l'administrateur uniquement. Pour les publier : « Exporter le catalogue », puis remplacez `catalogue.json` dans le projet et redéployez.
- Attention : le mot de passe est visible dans le code. Ce n'est pas une vraie sécurité ; ne stockez rien de sensible.

## Démarrer
Aucun outil de compilation n'est nécessaire. Ouvrez `index.html` dans un navigateur.

## Déployer sur Vercel
1. Décompressez le ZIP.
2. Envoyez le contenu du dossier sur un dépôt GitHub.
3. Dans Vercel, choisissez **Add New → Project**, importez le dépôt.
4. Framework Preset : **Other**. Build Command : laissez vide. Output Directory : `.`.
5. Déployez.

## À personnaliser avant mise en ligne
- `app.js` : remplacez `WHATSAPP_NUMBER = "00000000000"` par votre numéro international sans `+`, espaces ou tirets (ex. `33612345678`).
- `app.js` : remplacez les produits, descriptions et prix de démonstration par votre vrai catalogue.
- `index.html` : ajoutez vos coordonnées, adresse, horaires et pages légales.
- Les prix sont actuellement en euros. Adaptez la devise si nécessaire.

## Important
Le bouton « Commander en ligne » prépare une demande et l'envoie vers WhatsApp avec les coordonnées du client. Il n'y a pas encore de paiement en ligne, de base de données, ni de panneau d'administration sécurisé. Pour accepter les paiements par carte et gérer les commandes durablement, il faudra connecter un prestataire de paiement et un backend.
