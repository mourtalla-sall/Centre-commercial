/**
 * Verrou en mémoire : les opérations qui portent la même clé s'exécutent une par une,
 * dans l'ordre d'arrivée. Les autres clés ne sont pas bloquées.
 *
 *   await avecVerrou(`inscriptions:${slug}:${date}`, async () => { lire les places… créer l'inscription… });
 *
 * Sert aux inscriptions de l'agenda : sans lui, deux inscriptions simultanées lisent les mêmes
 * places restantes et sont toutes les deux confirmées (surbooking).
 *
 * Limite : le verrou vit dans le processus Node. Il suffit pour un site sur UN serveur
 * (Docker sur VPS, cas du template). Avec plusieurs instances (Cloudflare Workers, plusieurs
 * conteneurs), il faudrait un verrou partagé (transaction en base, Durable Object…).
 */
const files = new Map<string, Promise<unknown>>();

export async function avecVerrou<T>(cle: string, operation: () => Promise<T>): Promise<T> {
	const precedente = files.get(cle) ?? Promise.resolve();
	// L'opération attend la fin de la précédente, qu'elle ait réussi ou échoué
	const courante = precedente.then(operation, operation);
	const suite = courante.catch(() => undefined);
	files.set(cle, suite);
	try {
		return await courante;
	} finally {
		// Plus personne derrière : on libère la clé (pas de fuite de mémoire)
		if (files.get(cle) === suite) files.delete(cle);
	}
}

/** Nombre de clés en cours (pour les tests) */
export const verrousActifs = () => files.size;
