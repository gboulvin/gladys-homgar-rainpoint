# HomGar / RainPoint

Minuteries d'arrosage RainPoint et HomGar : vannes, capteurs de sol et de pluie, pile.

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis la boutique des intégrations externes.
2. Cherchez **HomGar / RainPoint** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur.

## Configuration

Ouvrez l'onglet **Configuration** et renseignez le compte de l'application HomGar ou RainPoint Smart+ (application, e-mail, mot de passe, indicatif du pays sans le signe plus), la durée d'arrosage par défaut et l'intervalle de rafraîchissement. **Tester la connexion** vérifie le compte. Le fabricant n'a pas d'API locale : tout passe par son cloud, et se connecter ici déconnecte l'application mobile (une session par compte).

## Appareils

Les vannes (un appareil par sortie : interrupteur, volume du dernier arrosage, pile) et les capteurs (humidité du sol ou de l'air, température, pluie en mm, pile) sont trouvés automatiquement dans l'onglet Découverte. Allumer une vanne l'ouvre pour la durée configurée.

## Scènes et tableaux de bord

**Déclencheurs** : arrosage démarré, arrosage terminé, pile faible (filtrables par appareil). **Actions** : démarrer l'arrosage (durée en minutes), arrêter l'arrosage, actualiser les appareils. **Widget** _Arrosage_ : état des vannes, nombre de piles faibles et bouton d'actualisation.

## Limites

- Cloud uniquement : sans internet, pas de commande.
- Les appareils au format d'état binaire récent (modèles Bluetooth seuls et certains récents) ne sont pas encore décodés et ne sont pas listés.
- Le décodeur suit l'intégration Home Assistant ; il n'a pas été vérifié sur tous les modèles.
