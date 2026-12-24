/**
 * POST /agenda/<slug>/inscription — formulaire « Je m'inscris » de la page d'un événement.
 * Fonctionne sans JavaScript : si l'inscription réussit, on va sur la page de confirmation
 * (/agenda/<slug>/confirmation) ; en cas d'erreur, on revient sur la page de l'événement avec un message.
 * Champs : nom, prenom (facultatif), contact (« E-mail ou téléphone » — maquette) ou email + telephone,
 * personnes, date. Sans e-mail, pas d'e-mail de confirmation : le centre rappelle la personne.
 */
import type { APIRoute } from "astro";
import { decodeSlug } from "emdash";
import { getEvenement } from "../../../modules/agenda/data";
import { inscrire, MAX_PERSONNES } from "../../../modules/agenda/inscriptions";

export const prerender = false;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
/** Numéro de téléphone : au moins 8 chiffres, avec espaces, points, tirets, parenthèses ou « + » */
const TELEPHONE = /^\+?[\d\s().-]{8,30}$/;

export const POST: APIRoute = async ({ params, request, locals, redirect, url }) => {
	const slug = decodeSlug(params.slug);
	const { evenement: e } = slug ? await getEvenement(slug) : { evenement: null };
	if (!e) return new Response("Événement introuvable", { status: 404 });
	const retour = (etat: string) => redirect(`${e.url}?inscription=${etat}#inscription`, 303);

	const f = await request.formData();
	// Champ piège invisible : rempli = robot
	// (même réponse qu'une vraie inscription : le robot ne voit pas qu'il a été repéré)
	if (String(f.get("site_web") ?? "").trim()) return redirect(`${e.url}/confirmation?etat=ok`, 303);

	const champ = (n: string) => String(f.get(n) ?? "").trim();
	const nom = [champ("prenom"), champ("nom")].filter(Boolean).join(" ").replace(/\s+/g, " ").slice(0, 120);
	// « E-mail ou téléphone » (un seul champ, maquette) ou les deux champs séparés
	const contact = champ("contact").slice(0, 200);
	const email = (contact.includes("@") ? contact : champ("email")).toLowerCase().slice(0, 200);
	const telephone = (contact && !contact.includes("@") ? contact : champ("telephone")).slice(0, 40);
	// Il faut au moins un moyen de joindre la personne : un e-mail valide, sinon un téléphone valide
	const contactOk = email ? EMAIL.test(email) : TELEPHONE.test(telephone) && telephone.replace(/\D/g, "").length >= 8;
	const personnes = Math.round(Number(f.get("personnes") ?? 1));
	const cle = String(f.get("date") ?? e.prochaines[0]?.cle ?? "");
	const max = Math.min(MAX_PERSONNES, e.places ?? MAX_PERSONNES);
	if (nom.length < 2 || !contactOk || !(personnes >= 1 && personnes <= max)) return retour("erreur-champs");

	let etat: string;
	try {
		etat = await inscrire(locals as any, e, { cle, nom, email, telephone, personnes }, url.origin);
	} catch (err) {
		console.error("[agenda] erreur d'inscription :", err);
		etat = "erreur";
	}
	// Sans e-mail : message adapté (pas d'e-mail récapitulatif, le centre rappelle)
	if (!email && (etat === "ok" || etat === "attente")) etat += "-tel";
	// Inscription réussie (ou liste d'attente) : page de confirmation à part ; une erreur reste sur le formulaire
	if (["ok", "ok-tel", "attente", "attente-tel"].includes(etat)) {
		const q = new URLSearchParams({ etat, date: cle, personnes: String(personnes) });
		return redirect(`${e.url}/confirmation?${q}`, 303);
	}
	return retour(etat);
};
