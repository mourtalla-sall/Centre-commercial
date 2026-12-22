/**
 * Icônes proposées au client (admin › Services, Étapes, Secteurs… › Icône).
 * Dessins : Phosphor Icons (https://phosphoricons.com), licence MIT.
 * Liste et correspondances : scripts/icones-phosphor.mjs (CHOIX), à relancer après modification,
 * et ajouter le libellé dans les options des champs « icone » des seed.json.
 */
import { CHOIX_ICONES } from "./phosphor";

/** Libellé affiché dans l'admin → nom de l'icône Phosphor */
export const ICONES: Record<string, string> = CHOIX_ICONES;
