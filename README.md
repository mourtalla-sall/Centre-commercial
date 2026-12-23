# Centre Social Malpassé — site vitrine

Site du **Centre Social Malpassé** (Marseille 13e), réalisé par La Forge avec **Astro + EmDash**.
Le design suit les maquettes v2 (dossier `maquette/`, gardé en local, pas sur GitHub : le demander à l'équipe).

📖 Documentation complète (modules, composants, sécurité, déploiement) : [docs/DOCUMENTATION-COMPLETE.md](docs/DOCUMENTATION-COMPLETE.md)

## Démarrer

Il faut **Node.js 22.23+** et **pnpm** (`npm install -g pnpm`).

```bash
git clone https://github.com/mourtalla-sall/Centre-commercial.git
cd Centre-commercial
pnpm install
cp .env.example .env
pnpm forge init          # crée la base avec le contenu de démo
pnpm dev                 # http://localhost:4321
pnpm forge setup-forms   # dans un 2e terminal, site lancé : crée le formulaire de contact
```

**Administration en local** (sans compte) :
http://localhost:4321/_emdash/api/setup/dev-bypass?content=0&redirect=/_emdash/admin

⚠️ `pnpm forge init` **efface la base locale** (contenu, comptes, inscriptions). Arrêter `pnpm dev` avant.

## Travailler à plusieurs

- Branche de travail : **`dev`**. Récupérer le travail des autres : `git pull origin dev`.
- Envoyer son travail : `git push origin dev`.
- Ne jamais committer `maquette/`, `.env` ni `data/` (déjà ignorés).

## Où sont les choses

| Quoi | Où |
|---|---|
| Pages | `src/pages/` |
| Composants (blocs des pages) | `src/components/` |
| Couleurs, police | `src/styles/global.css` |
| Contenu de démo (champs de l'admin) | `src/modules/*/seed.json` |
| Modules allumés / éteints | `forge.config.json` |
| Traductions anglaises | `src/modules/multilingue/textes/en.ts` |

Règle du projet : **on ne supprime rien du template**. Ce qui n'est pas dans les maquettes reste dans le code, en commentaire.

## Vérifier avant de pousser

```bash
pnpm check   # types : 0 erreur attendue
pnpm test    # tests
pnpm build   # construction du site
```

## Mettre en ligne (Docker)

```bash
cp .env.example .env         # remplir SITE_URL et EMDASH_ENCRYPTION_KEY
npx emdash secrets generate  # donne la valeur de EMDASH_ENCRYPTION_KEY
docker compose up -d --build
```

Puis ouvrir `https://domaine/_emdash/admin` : l'assistant crée le compte administrateur. Il faut un reverse proxy (Caddy, Nginx…) avec HTTPS, et sauvegarder `data/` et la clé `EMDASH_ENCRYPTION_KEY`.

## Reste à faire avant l'ouverture

- Remplacer le contenu de démo : téléphone, adresse, horaires, logo, photos, événements, équipe, partenaires.
- Compléter la politique de confidentialité et l'hébergeur dans les mentions légales.
- Régler l'envoi d'e-mails (admin › Paramètres › E-mail, ou `EMAIL_SMTP_*`).
- Éteindre les modules non utilisés (`devis`, `blog`) dans `forge.config.json`.
- Prévus au cahier des charges, pas encore faits : la langue arabe, la validation manuelle des réservations.
