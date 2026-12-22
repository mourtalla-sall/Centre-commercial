/**
 * Module secteurs — secteurs d'activité du centre (admin › Secteurs), dans l'ordre choisi.
 * Une activité régulière (Services › Catégorie) ou un événement (Agenda › Secteur) appartient
 * au secteur dont la « Catégorie » porte le même mot (ex. « Enfants »).
 */
import { getListe } from "../../lib/contenus";

export type Secteur = {
	id: string;
	titre: string;
	nomCourt: string;
	pastille: string;
	categorie: string;
	/** Ancre de la page Activités (ex. /services#enfants) */
	ancre: string;
	icone: string;
	couleur: Couleur;
	description: string;
	image: Record<string, any> | null;
	responsable: { nom: string; role: string; email: string; telephone: string } | null;
	bouton: { label: string; url: string } | null;
};
export type Couleur = "vert" | "bleu" | "rose" | "jaune" | "violet";

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
/** « Vie de quartier » → « vie-de-quartier » */
export const ancreDe = (texte: string) =>
	texte.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const meme = (a: string, b: string) => ancreDe(a) === ancreDe(b);

export async function getSecteurs(): Promise<Secteur[]> {
	const liste = await getListe("secteurs");
	return liste.map((d) => {
		const categorie = str(d.categorie) || str(d.title);
		const resp = str(d.responsable_nom);
		return {
			id: String(d.id ?? categorie),
			titre: str(d.title),
			nomCourt: str(d.nom_court) || str(d.title),
			pastille: str(d.pastille) || str(d.title),
			categorie,
			ancre: ancreDe(categorie),
			icone: str(d.icone) || "Sourire",
			couleur: (str(d.couleur).toLowerCase() || "vert") as Couleur,
			description: str(d.description),
			image: d.image ?? null,
			responsable: resp ? { nom: resp, role: str(d.responsable_role), email: str(d.responsable_email), telephone: str(d.responsable_telephone) } : null,
			bouton: str(d.bouton_label) && str(d.bouton_url) ? { label: str(d.bouton_label), url: str(d.bouton_url) } : null,
		};
	});
}

/** Secteur d'une activité ou d'un événement, d'après sa catégorie */
export const secteurDe = (secteurs: Secteur[], categorie: unknown) => {
	const c = str(categorie);
	return c ? (secteurs.find((s) => meme(s.categorie, c) || meme(s.nomCourt, c) || meme(s.titre, c)) ?? null) : null;
};

/** Classes de couleur par secteur (fond pastel, pastille) */
export const COULEURS: Record<Couleur, { fond: string; doux: string }> = {
	vert: { fond: "bg-pastel-vert", doux: "bg-[#eef5f0]" },
	bleu: { fond: "bg-pastel-bleu", doux: "bg-[#edf3fa]" },
	rose: { fond: "bg-pastel-rose", doux: "bg-[#fcf0eb]" },
	jaune: { fond: "bg-pastel-jaune", doux: "bg-[#fdf5e2]" },
	violet: { fond: "bg-pastel-violet", doux: "bg-[#f4f0fa]" },
};
