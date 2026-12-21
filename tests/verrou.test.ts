import { describe, expect, it } from "vitest";
import { avecVerrou, verrousActifs } from "../src/lib/verrou";

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Simule une inscription : lecture des places (lente, comme la base), puis enregistrement.
 * Sans verrou, toutes les demandes simultanées lisent « 8 places libres ».
 */
function simulateur(places: number) {
	const inscrits: string[] = [];
	const attente: string[] = [];
	const inscrire = async (nom: string) => {
		const restantes = places - inscrits.length;
		await pause(5);
		(restantes > 0 ? inscrits : attente).push(nom);
	};
	return { inscrits, attente, inscrire };
}

describe("avecVerrou : pas de surbooking quand 20 personnes s'inscrivent en même temps à 8 places", () => {
	it("sans verrou, le problème existe (sert de témoin)", async () => {
		const s = simulateur(8);
		await Promise.all(Array.from({ length: 20 }, (_, i) => s.inscrire(`p${i}`)));
		expect(s.inscrits.length).toBe(20);
	});
	it("avec verrou : 8 inscrits, 12 en liste d'attente, dans l'ordre d'arrivée", async () => {
		const s = simulateur(8);
		await Promise.all(Array.from({ length: 20 }, (_, i) => avecVerrou("atelier:2027-01-09", () => s.inscrire(`p${i}`))));
		expect(s.inscrits).toEqual(["p0", "p1", "p2", "p3", "p4", "p5", "p6", "p7"]);
		expect(s.attente.length).toBe(12);
		expect(verrousActifs()).toBe(0);
	});
	it("deux dates différentes ne s'attendent pas", async () => {
		const ordre: string[] = [];
		await Promise.all([
			avecVerrou("a", async () => { await pause(30); ordre.push("a"); }),
			avecVerrou("b", async () => { ordre.push("b"); }),
		]);
		expect(ordre).toEqual(["b", "a"]);
	});
	it("une erreur ne bloque pas la file", async () => {
		await expect(avecVerrou("x", async () => { throw new Error("panne"); })).rejects.toThrow("panne");
		await expect(avecVerrou("x", async () => "suite")).resolves.toBe("suite");
		expect(verrousActifs()).toBe(0);
	});
});
