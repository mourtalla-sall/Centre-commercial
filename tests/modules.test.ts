import { afterEach, describe, expect, it } from "vitest";
import { cheminActif, moduleActif, moduleDeChemin, rubriquesDesModules } from "../src/lib/modules";

afterEach(() => {
	delete process.env.MODULE_BLOG;
	delete process.env.MODULE_AGENDA;
	delete process.env.MODULE_DEVIS;
	delete process.env.MODULE_CORE;
});

describe("interrupteurs des modules", () => {
	it("allumé par défaut, éteint par MODULE_<ID>=false dans .env", () => {
		// (agenda : allumé dans forge.config.json ; le devis y est éteint, maquettes V2)
		expect(moduleActif("agenda")).toBe(true);
		process.env.MODULE_AGENDA = "false";
		expect(moduleActif("agenda")).toBe(false);
		process.env.MODULE_AGENDA = "true";
		expect(moduleActif("agenda")).toBe(true);
	});
	it("forge.config.json › actifs peut éteindre un module, .env le rallume", () => {
		expect(moduleActif("devis")).toBe(false);
		process.env.MODULE_DEVIS = "true";
		expect(moduleActif("devis")).toBe(true);
	});
	it("les modules obligatoires restent allumés", () => {
		process.env.MODULE_CORE = "false";
		expect(moduleActif("core")).toBe(true);
	});
	it("un module absent du projet est éteint", () => {
		expect(moduleActif("inexistant")).toBe(false);
	});
	it("les pages et liens d'un module éteint sont repérés", () => {
		expect(moduleDeChemin("/blog/mon-article")).toBe("blog");
		expect(moduleDeChemin("/devis")).toBe("devis");
		expect(moduleDeChemin("/contact")).toBe(null);
		process.env.MODULE_BLOG = "false";
		expect(cheminActif("/blog")).toBe(false);
		expect(cheminActif("/blog?suite=2")).toBe(false);
		expect(cheminActif("/services")).toBe(true);
		expect(cheminActif("https://exemple.fr/blog")).toBe(true);
	});
	it("connaît les rubriques de l'admin de chaque module", async () => {
		const rubriques = await rubriquesDesModules();
		expect(rubriques.get("blog")).toContain("articles");
		expect(rubriques.has("core")).toBe(false);
	});
});
