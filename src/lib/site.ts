import { getMenu, getSiteSettings } from "emdash";
import { cheminActif, moduleActif } from "./modules";
import { langue, LANGUE_DEFAUT, MULTILINGUE, t } from "./langue";

/** Menu dans la langue de la page ; à défaut, celui de la langue par défaut */
async function menu(nom: string) {
	const m = await menuLangue(nom);
	// Liens vers les pages d'un module éteint retirés (ex. « Blog » quand MODULE_BLOG=false)
	return m ? { ...m, items: filtrer(m.items ?? []) } : m;
}

async function menuLangue(nom: string) {
	if (!MULTILINGUE) return getMenu(nom);
	const m = await getMenu(nom, { locale: langue() });
	return m?.items?.length || langue() === LANGUE_DEFAUT ? m : getMenu(nom, { locale: LANGUE_DEFAUT });
}

type Lien = { url?: string | null; children?: Lien[] };
function filtrer<T extends Lien>(items: T[]): T[] {
	return items.filter((it) => cheminActif(it.url)).map((it) => (it.children ? { ...it, children: filtrer(it.children) } : it));
}

/**
 * Branche teste-v3 : lien « Blog » dans le menu principal quand le module blog est allumé,
 * même si le menu enregistré dans l'admin ne le contient pas encore (placé après « Agenda »).
 * Dès qu'un lien /blog existe dans Menus › Menu principal, c'est celui de l'admin qui compte.
 */
function avecBlog<T extends { url?: string | null }>(items: T[]): T[] {
	if (!moduleActif("blog") || items.some((it) => it.url === "/blog" || it.url?.startsWith("/blog/"))) return items;
	const blog = { id: "blog", label: t("Blog"), url: "/blog", target: undefined, children: [] } as unknown as T;
	const i = items.findIndex((it) => it.url === "/agenda");
	return i === -1 ? [...items, blog] : [...items.slice(0, i + 1), blog, ...items.slice(i + 1)];
}

const DEFAULT_TITLE = "Mon site";

/** Identité du site + menus, pour le layout */
export async function getSite() {
	const [settings, primary, footer] = await Promise.all([getSiteSettings(), menu("primary"), menu("footer")]);
	return {
		title: settings?.title?.trim() || DEFAULT_TITLE,
		tagline: settings?.tagline?.trim() ?? "",
		logo: settings?.logo?.url ? settings.logo : null,
		favicon: settings?.favicon?.url ?? null,
		separator: settings?.seo?.titleSeparator?.trim() || "—",
		menu: avecBlog(primary?.items ?? []),
		footerMenu: footer?.items ?? [],
	};
}

export type Site = Awaited<ReturnType<typeof getSite>>;
