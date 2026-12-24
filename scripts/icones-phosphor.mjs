#!/usr/bin/env node
/**
 * Génère src/lib/phosphor.ts : les dessins des icônes Phosphor (https://phosphoricons.com, licence MIT)
 * utilisées par le site. Seules les icônes listées ici sont embarquées (le site reste léger,
 * y compris sur Cloudflare).
 *
 *   node scripts/icones-phosphor.mjs
 *
 * Pour ajouter une icône : ajouter son nom Phosphor (ex. "bus") dans UI, ou un libellé dans
 * CHOIX (icônes proposées au client dans l'admin), puis relancer la commande.
 * Les libellés de CHOIX doivent aussi figurer dans les options des champs « icone »
 * (src/modules/sections/seed.json, etapes, secteurs).
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const ASSETS = join(ROOT, "node_modules/@phosphor-icons/core/assets");

/** Icônes de l'interface (nom Phosphor) — toutes en version « regular », « bold », « fill » et « duotone » */
const UI = [
	"phone", "envelope-simple", "map-pin", "map-pin-area", "clock", "calendar-plus", "calendar-dots", "users-three", "ticket", "arrow-right", "arrow-left", "list", "x",
	"star", "plus", "chat-circle", "arrow-square-out", "calendar-blank", "warning", "pencil-simple",
	"globe-simple", "caret-down", "caret-right", "caret-left", "paper-plane-tilt", "file-pdf", "navigation-arrow",
	"check", "check-circle", "users-three", "user", "ticket", "seal-check", "squares-four", "list-bullets",
	"facebook-logo", "instagram-logo", "youtube-logo", "linkedin-logo", "tiktok-logo", "snapchat-logo",
	"x-logo", "pinterest-logo", "google-logo", "whatsapp-logo", "bus", "train-simple", "share-network",
	"download-simple", "info", "funnel-simple", "magnifying-glass",
];

/** Icônes proposées au client (libellé affiché dans l'admin → nom Phosphor) */
const CHOIX = {
	"Main (massage, soin)": "hand",
	"Main et cœur": "hand-heart",
	"Cœur": "heart",
	"Étincelles": "sparkle",
	"Fleur": "flower",
	"Feuille": "leaf",
	"Pousse": "plant",
	"Goutte": "drop",
	"Flamme": "flame",
	"Soleil": "sun",
	"Lune": "moon",
	"Sourire": "smiley",
	"Bain": "bathtub",
	"Lit": "bed",
	"Ciseaux": "scissors",
	"Pinceau": "paint-brush",
	"Palette": "palette",
	"Diamant": "diamond",
	"Couronne": "crown",
	"Marteau": "hammer",
	"Clé à molette": "wrench",
	"Règle": "ruler",
	"Maison": "house",
	"Canapé": "couch",
	"Porte": "door",
	"Clé": "key",
	"Éclair (électricité)": "lightning",
	"Arbres": "tree",
	"Camion": "truck",
	"Colis": "package",
	"Couverts": "fork-knife",
	"Toque": "chef-hat",
	"Café": "coffee",
	"Verre de vin": "wine",
	"Gâteau": "cake",
	"Cadeau": "gift",
	"Boutique": "storefront",
	"Sac": "bag",
	"Vêtement": "t-shirt",
	"Voiture": "car",
	"Vélo": "bicycle",
	"Haltère": "barbell",
	"Personne": "user",
	"Groupe": "users-three",
	"Poignée de main": "handshake",
	"Bébé": "baby",
	"Patte (animaux)": "paw-print",
	"Stéthoscope": "stethoscope",
	"Bouclier (sécurité)": "shield-check",
	"Diplôme": "graduation-cap",
	"Livre": "book-open",
	"Livre ouvert (lecture)": "book-open-text",
	"Ampoule (idée)": "lightbulb",
	"Ordinateur": "laptop",
	"Graphique": "chart-line-up",
	"Mallette": "briefcase",
	"Appareil photo": "camera",
	"Musique": "music-notes",
	"Calendrier": "calendar-blank",
	"Horloge": "clock",
	"Téléphone": "phone",
	"Message": "chat-circle",
	"Globe": "globe",
	"Lieu": "map-pin",
	"Proximité (repère)": "map-pin-area",
	"Coche": "check-circle",
	"Récompense": "medal",
	"Étoile": "star",
	"Robot (jeunesse)": "lego-smiley",
	"Documents (démarches)": "files",
	"Ballon (sport)": "basketball",
	"Institution": "bank",
	"Mairie, collectivité": "buildings",
	"Maison simple (quartier)": "house-line",
	"Enfant": "baby",
	"Famille": "users-four",
	"Solidarité": "users-three",
	"Démocratie": "handshake",
	"Dignité": "hand-heart",
};

const POIDS = ["regular", "bold", "fill", "duotone"];
const lire = (nom, poids) => {
	const fichier = join(ASSETS, poids, poids === "regular" ? `${nom}.svg` : `${nom}-${poids}.svg`);
	const svg = readFileSync(fichier, "utf8");
	return svg.replace(/^[\s\S]*?<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "").trim();
};

const noms = [...new Set([...UI, ...Object.values(CHOIX)])].sort();
const dessins = {};
for (const nom of noms) dessins[nom] = Object.fromEntries(POIDS.map((p) => [p, lire(nom, p)]));

const sortie = `/**
 * Icônes Phosphor (https://phosphoricons.com) — licence MIT, © Phosphor Icons.
 * FICHIER GÉNÉRÉ par scripts/icones-phosphor.mjs : ne pas modifier à la main.
 */
export type Poids = ${POIDS.map((p) => JSON.stringify(p)).join(" | ")};
export const PHOSPHOR: Record<string, Record<Poids, string>> = ${JSON.stringify(dessins, null, "\t")};
/** Icônes proposées au client dans l'admin : libellé → nom Phosphor */
export const CHOIX_ICONES: Record<string, string> = ${JSON.stringify(CHOIX, null, "\t")};
`;
writeFileSync(join(ROOT, "src/lib/phosphor.ts"), sortie);
console.log(`• src/lib/phosphor.ts : ${noms.length} icônes × ${POIDS.length} graisses`);
