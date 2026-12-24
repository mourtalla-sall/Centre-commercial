/**
 * Inscriptions gratuites aux événements de l'agenda.
 *
 *  - Rangées dans la rubrique « Inscriptions » de l'admin (une fiche par inscription).
 *  - Chaque date d'un événement a ses places ; au-delà, l'inscription part en liste d'attente.
 *  - Quand quelqu'un se désinscrit (lien dans son e-mail), la place libérée est donnée
 *    aux premiers de la liste d'attente, qui sont prévenus par e-mail.
 *  - Le slug d'une inscription est un code secret : c'est lui qui sert de lien d'annulation.
 *  - Places : le calcul des places restantes et l'enregistrement se font sous verrou, une
 *    inscription (ou annulation) à la fois par date (src/lib/verrou.ts) : pas de surbooking
 *    quand plusieurs personnes s'inscrivent en même temps.
 */
import { getCollectionSysteme, getEntreeSysteme } from "../../lib/contenus";
import { getInfos } from "../infos/data";
import { quandTexte, type Evenement } from "./data";
import { lien, t } from "../../lib/langue";
import type { Occurrence } from "./recurrence";
import { emdashServeur } from "../../lib/emdash-serveur";
import { avecVerrou } from "../../lib/verrou";
import { moduleActif } from "../../lib/modules";
import { getSecteurs, secteurDe } from "../secteurs/data";

/** Une file par date d'événement : les inscriptions et annulations d'une même date passent une par une */
const cleVerrou = (slug: string, date: string) => `inscriptions:${slug}:${date}`;

export const STATUTS = { inscrit: "Inscrit", attente: "Liste d'attente", annule: "Annulé" } as const;
/** Nombre maximum de personnes par inscription */
export const MAX_PERSONNES = 10;

export type Inscription = {
	id: string;
	jeton: string;
	nom: string;
	email: string;
	telephone: string;
	personnes: number;
	statut: string;
	evenement: string;
	cle: string;
	creeLe: Date | null;
};

type Locals = { emdash?: any };

function versInscription(e: any): Inscription {
	const d = e.data ?? {};
	return {
		id: String(d.id ?? e.id),
		jeton: e.id,
		nom: String(d.nom ?? ""),
		email: String(d.email ?? ""),
		telephone: String(d.telephone ?? ""),
		personnes: Math.max(1, Number(d.personnes) || 1),
		statut: String(d.statut ?? STATUTS.inscrit),
		evenement: String(d.evenement ?? ""),
		cle: String(d.date_evenement ?? ""),
		creeLe: d.createdAt ? new Date(d.createdAt) : null,
	};
}

/** Toutes les inscriptions d'un événement, des plus anciennes aux plus récentes */
export async function getInscriptions(slug: string): Promise<Inscription[]> {
	const { entries } = await getCollectionSysteme("inscriptions", {
		status: "published",
		limit: 2000,
		where: { evenement: slug },
		orderBy: { created_at: "asc" },
	});
	return (entries as any[]).map(versInscription);
}

const total = (liste: Inscription[], cle: string, statut: string) =>
	liste.filter((i) => i.cle === cle && i.statut === statut).reduce((n, i) => n + i.personnes, 0);

export type EtatDate = { occurrence: Occurrence; inscrits: number; attente: number; restantes: number | null; complet: boolean };

/** Places prises / restantes pour chaque date à venir */
export function etatDates(e: Evenement, liste: Inscription[]): EtatDate[] {
	return e.prochaines.map((o) => {
		const inscrits = total(liste, o.cle, STATUTS.inscrit);
		const restantes = e.places === null ? null : Math.max(0, e.places - inscrits);
		return { occurrence: o, inscrits, attente: total(liste, o.cle, STATUTS.attente), restantes, complet: restantes === 0 };
	});
}

export const inscriptionsOuvertes = (e: Evenement) => e.inscriptionSite && !e.annule && !e.complet && e.prochaines.length > 0;

// ── E-mails ──────────────────────────────────────────────────────────────────
async function envoyer(locals: Locals, message: { to: string; subject: string; text: string; replyTo?: string }) {
	if (!message.to) return false; // inscription par téléphone : pas d'e-mail
	const email = emdashServeur(locals).email;
	if (!email || (typeof email.isAvailable === "function" && !email.isAvailable())) return false;
	try {
		await email.send(message, "agenda-inscriptions");
		return true;
	} catch (err) {
		console.error("[agenda] e-mail non envoyé :", err);
		return false;
	}
}

/**
 * Qui est prévenu côté centre : l'e-mail de l'entreprise (admin › Informations) et le
 * responsable du secteur de l'événement (admin › Secteurs › Responsable : e-mail), sans doublon.
 */
async function equipe(e: Evenement, infos: { email?: string }): Promise<string[]> {
	const adresses = [infos.email ?? ""];
	if (e.secteur && moduleActif("secteurs")) {
		const secteur = secteurDe(await getSecteurs(), e.secteur);
		adresses.push(secteur?.responsable?.email ?? "");
	}
	return [...new Set(adresses.map((a) => a.trim().toLowerCase()).filter(Boolean))];
}

const personnes = (n: number) => (n > 1 ? t("{n} personnes", { n }) : t("1 personne"));
const dateTexte = (e: Evenement, o: Occurrence) => quandTexte({ debut: o.debut, fin: o.fin, journee: e.journee });

function texteInscrit(e: Evenement, o: Occurrence, i: Pick<Inscription, "nom" | "personnes">, liens: { page: string; annulation: string; calendrier: string }, nomSite: string, place?: boolean) {
	return [
		t("Bonjour {nom},", { nom: i.nom }),
		"",
		place ? t("Bonne nouvelle : une place s'est libérée, votre inscription est confirmée.") : t("Votre inscription est confirmée."),
		"",
		`${e.titre}`,
		`${dateTexte(e, o)}`,
		personnes(i.personnes),
		"",
		t("Détails : {lien}", { lien: liens.page }),
		t("Ajouter à votre calendrier : {lien}", { lien: liens.calendrier }),
		"",
		t("Vous ne pouvez plus venir ? Merci de libérer votre place : {lien}", { lien: liens.annulation }),
		"",
		t("À bientôt,"),
		nomSite,
	].join("\n");
}

function texteAttente(e: Evenement, o: Occurrence, i: Pick<Inscription, "nom" | "personnes">, liens: { page: string; annulation: string }, nomSite: string) {
	return [
		t("Bonjour {nom},", { nom: i.nom }),
		"",
		t("L'événement est complet pour cette date : vous êtes sur la liste d'attente."),
		t("Si une place se libère, votre inscription sera confirmée automatiquement et vous recevrez un e-mail."),
		"",
		`${e.titre}`,
		`${dateTexte(e, o)}`,
		personnes(i.personnes),
		"",
		t("Détails : {lien}", { lien: liens.page }),
		t("Vous ne souhaitez plus venir ? Retirez-vous de la liste : {lien}", { lien: liens.annulation }),
		"",
		nomSite,
	].join("\n");
}

function liensPour(e: Evenement, o: Occurrence, jeton: string, origine: string) {
	return {
		page: new URL(e.url, origine).href,
		annulation: new URL(`${lien("/agenda/annulation")}?code=${encodeURIComponent(jeton)}`, origine).href,
		calendrier: new URL(`${e.url}.ics?date=${o.cle}`, origine).href,
	};
}

// ── Inscription ──────────────────────────────────────────────────────────────
export type Demande = { cle: string; nom: string; email: string; telephone: string; personnes: number };

export async function inscrire(locals: Locals, e: Evenement, demande: Demande, origine: string): Promise<"ok" | "attente" | "erreur-date" | "ferme" | "erreur"> {
	if (!inscriptionsOuvertes(e)) return "ferme";
	const o = e.prochaines.find((x) => x.cle === demande.cle);
	if (!o) return "erreur-date";
	const jeton = crypto.randomUUID();
	// Lecture des places et enregistrement sous verrou : la demande suivante pour cette date
	// attend que celle-ci soit enregistrée, elle voit donc les bonnes places restantes.
	const statut = await avecVerrou(cleVerrou(e.slug, o.cle), async () => {
		const liste = await getInscriptions(e.slug);
		const restantes = e.places === null ? Infinity : e.places - total(liste, o.cle, STATUTS.inscrit);
		// Personne ne passe devant la liste d'attente
		const statut = demande.personnes <= restantes && total(liste, o.cle, STATUTS.attente) === 0 ? STATUTS.inscrit : STATUTS.attente;
		const res = await emdashServeur(locals).handleContentCreate("inscriptions", {
			slug: jeton,
			status: "published",
			data: {
				title: `${demande.nom} · ${e.titre} · ${o.cle.split("-").reverse().join("/")}`,
				nom: demande.nom,
				email: demande.email,
				telephone: demande.telephone,
				personnes: demande.personnes,
				statut,
				evenement: e.slug,
				date_evenement: o.cle,
			},
		});
		if (!res?.success) {
			console.error("[agenda] inscription non enregistrée :", res?.error);
			return null;
		}
		return statut;
	});
	if (!statut) return "erreur";

	const infos = await getInfos();
	const nomSite = infos.nomCommercial || new URL(origine).host;
	const liens = liensPour(e, o, jeton, origine);
	await envoyer(locals, {
		to: demande.email,
		replyTo: infos.email || undefined,
		subject: statut === STATUTS.inscrit ? t("Inscription confirmée : {titre}", { titre: e.titre }) : t("Liste d'attente : {titre}", { titre: e.titre }),
		text: statut === STATUTS.inscrit ? texteInscrit(e, o, demande, liens, nomSite) : texteAttente(e, o, demande, liens, nomSite),
	});
	for (const destinataire of await equipe(e, infos)) {
		await envoyer(locals, {
			to: destinataire,
			replyTo: demande.email || undefined,
			subject: `${statut === STATUTS.inscrit ? "Nouvelle inscription" : "Nouvelle personne en liste d'attente"} : ${e.titre}`,
			text: [
				`${demande.nom} (${demande.personnes} pers.) — ${statut}`,
				[demande.email, demande.telephone].filter(Boolean).join(" · "),
				"",
				`${e.titre} — ${dateTexte(e, o)}`,
				`Liste des inscrits : ${liens.page} (connectée à l'admin)`,
			].join("\n"),
		});
	}
	return statut === STATUTS.inscrit ? "ok" : "attente";
}

// ── Annulation ───────────────────────────────────────────────────────────────
export async function trouverInscription(jeton: string) {
	if (!jeton || !/^[\w-]{10,}$/.test(jeton)) return null;
	const { entry } = await getEntreeSysteme("inscriptions", jeton);
	return entry ? versInscription(entry) : null;
}

/** Annule une inscription, puis donne les places libérées à la liste d'attente (dans l'ordre d'arrivée). */
export async function annuler(locals: Locals, i: Inscription, e: Evenement | null, origine: string) {
	// Sous verrou (même file que les inscriptions de cette date) : deux annulations simultanées
	// ne donnent pas deux fois la même place, et une inscription n'est annulée qu'une fois.
	const resultat = await avecVerrou(cleVerrou(i.evenement || e?.slug || "", i.cle), async () => {
		// État relu en base : la page a pu être ouverte avant une autre annulation
		const actuelle = (await trouverInscription(i.jeton)) ?? i;
		if (actuelle.statut === STATUTS.annule) return null;
		await emdashServeur(locals).handleContentUpdate("inscriptions", actuelle.id, { data: { statut: STATUTS.annule } });
		const promus: Inscription[] = [];
		const o = e?.occurrences.find((x) => x.cle === actuelle.cle);
		if (e && o && actuelle.statut === STATUTS.inscrit) {
			const liste = (await getInscriptions(e.slug)).map((x) => (x.id === actuelle.id ? { ...x, statut: STATUTS.annule } : x));
			let restantes = e.places === null ? Infinity : e.places - total(liste, o.cle, STATUTS.inscrit);
			for (const attente of liste.filter((x) => x.cle === o.cle && x.statut === STATUTS.attente)) {
				if (attente.personnes > restantes) break; // on respecte l'ordre d'arrivée
				await emdashServeur(locals).handleContentUpdate("inscriptions", attente.id, { data: { statut: STATUTS.inscrit } });
				restantes -= attente.personnes;
				promus.push(attente);
			}
		}
		return { actuelle, promus };
	});
	if (!resultat || !e) return;
	const { promus } = resultat;
	i = resultat.actuelle;
	const o = e.occurrences.find((x) => x.cle === i.cle);
	const infos = await getInfos();
	const nomSite = infos.nomCommercial || new URL(origine).host;

	// E-mails après le verrou : un envoi lent ne bloque pas les autres inscriptions
	if (o) {
		for (const attente of promus) {
			await envoyer(locals, {
				to: attente.email,
				replyTo: infos.email || undefined,
				subject: t("Une place s'est libérée : {titre}", { titre: e.titre }),
				text: texteInscrit(e, o, attente, liensPour(e, o, attente.jeton, origine), nomSite, true),
			});
		}
	}
	for (const destinataire of await equipe(e, infos)) {
		await envoyer(locals, {
			to: destinataire,
			subject: `Désinscription : ${e.titre}`,
			text: `${i.nom} (${i.personnes} pers., ${i.statut.toLowerCase()}) s'est désinscrit·e de « ${e.titre} »${o ? ` — ${dateTexte(e, o)}` : ""}.\nLa liste d'attente a été mise à jour automatiquement.`,
		});
	}
}
