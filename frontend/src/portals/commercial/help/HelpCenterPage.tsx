import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Columns3,
  CalendarDays,
  CheckCircle2,
  CircleHelp,
  FileText,
  Image as ImageIcon,
  ListChecks,
  Monitor,
  Search,
  Settings,
  Users,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  getHelpArticle,
  helpArticles,
  helpCategories,
  type HelpArticle,
  type HelpCategoryId,
  type HelpCapture,
} from "./commercialHelpContent";
import styles from "./HelpCenterPage.module.css";

const categoryIcons: Record<HelpCategoryId, typeof BookOpen> = {
  demarrer: Monitor,
  actions: ListChecks,
  leads: Users,
  pipeline: Columns3,
  devis: FileText,
  agenda: CalendarDays,
  repere: CircleHelp,
};

function CaptureFrame({
  capture,
}: {
  capture: HelpCapture;
}) {
  const [failed, setFailed] = useState(false);

  return (
    <figure className={styles.captureCard}>
      <div className={styles.captureHeader}>
        <span className={styles.captureLabel}>
          <ImageIcon size={14} />
          {capture.label}
        </span>
        <small>{capture.alt}</small>
      </div>
      <div className={styles.captureFrame} data-failed={failed ? "true" : "false"}>
        {!failed ? (
          <img
            className={styles.captureImage}
            src={capture.src}
            alt={capture.alt}
            loading="lazy"
            onError={() => setFailed(true)}
          />
        ) : (
          <div className={styles.capturePlaceholder}>
            <ImageIcon size={28} />
            <strong>Capture à déposer</strong>
            <span>{capture.src}</span>
          </div>
        )}
      </div>
    </figure>
  );
}

function CaptureGallery({ captures }: { captures: HelpCapture[] }) {
  return (
    <section className={styles.captureGallery}>
      <div className={styles.captureGalleryHeader}>
        <b>Capture(s) d’écran</b>
        <p>Chaque article attend une capture réelle prise dans l’environnement de démonstration, avec un éventuel zoom quand la procédure est plus longue.</p>
      </div>
      <div
        className={styles.captureGrid}
        data-count={captures.length > 1 ? "multi" : "single"}
      >
        {captures.map((capture) => (
          <CaptureFrame key={capture.src} capture={capture} />
        ))}
      </div>
    </section>
  );
}

function ArticleCard({ article, onOpen }: { article: HelpArticle; onOpen: (id: string) => void }) {
  const Icon = categoryIcons[article.categoryId];
  return <article className={styles.articleCard}><div className={styles.cardIcon}><Icon size={17} /></div><div><div className={styles.cardMeta}>{article.isManagerResource ? "Annexe responsable" : "Guide pratique"}</div><h3>{article.title}</h3><p>{article.summary}</p><button type="button" onClick={() => onOpen(article.id)}>Lire la procédure <ArrowRight size={15} /></button></div></article>;
}

export default function HelpCenterPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<HelpCategoryId | "all">("all");
  const selected = getHelpArticle(searchParams.get("article"));

  const visibleArticles = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase("fr-FR");
    return helpArticles.filter((article) => {
      const belongsToCategory = category === "all" || article.categoryId === category;
      const searchable = [article.title, article.summary, article.objective, ...article.keywords, ...article.steps].join(" ").toLocaleLowerCase("fr-FR");
      return belongsToCategory && (!normalizedQuery || searchable.includes(normalizedQuery));
    });
  }, [category, query]);

  const practicalArticles = visibleArticles.filter((article) => !article.isManagerResource);
  const managerArticles = visibleArticles.filter((article) => article.isManagerResource);
  const practicalArticleCount = helpArticles.filter((article) => !article.isManagerResource).length;

  const openArticle = (id: string) => setSearchParams({ article: id });
  const closeArticle = () => setSearchParams({});

  if (selected) {
    const categoryLabel = helpCategories.find((item) => item.id === selected.categoryId)?.label;
    const next = getHelpArticle(selected.nextArticleId ?? null);
    return (
      <section className={styles.page}>
        <button className={styles.backLink} type="button" onClick={closeArticle}>
          <ArrowLeft size={16} /> Retour au centre d’aide
        </button>
        <article className={styles.articleView}>
          <header className={styles.articleHeader}>
            <div>
              <span className={styles.eyebrow}>
                {selected.isManagerResource ? "Annexe responsable" : categoryLabel}
              </span>
              <h1>{selected.title}</h1>
              <p>{selected.summary}</p>
            </div>
            {selected.isManagerResource && (
              <span className={styles.managerBadge}>
                <Settings size={14} /> Réservé aux responsables
              </span>
            )}
          </header>
          <div className={styles.articleLayout}>
            <div className={styles.articleContent}>
              <section className={styles.objective}>
                <b>Objectif</b>
                <p>{selected.objective}</p>
                {selected.prerequisites && (
                  <p><strong>Avant de commencer :</strong> {selected.prerequisites}</p>
                )}
              </section>
              <CaptureGallery captures={selected.captures} />
              <section className={styles.steps}>
                <h2>Étapes à suivre</h2>
                <ol>{selected.steps.map((step) => <li key={step}>{step}</li>)}</ol>
              </section>
              <section className={styles.expected}>
                <CheckCircle2 size={19} />
                <div><b>Résultat attendu</b><p>{selected.expected}</p></div>
              </section>
              {selected.tip && (
                <section className={styles.tip}>
                  <AlertTriangle size={18} />
                  <div><b>Conseil terrain</b><p>{selected.tip}</p></div>
                </section>
              )}
              {selected.mobileNote && (
                <section className={styles.mobileNote}>
                  <Monitor size={18} />
                  <div><b>Sur mobile</b><p>{selected.mobileNote}</p></div>
                </section>
              )}
            </div>
            <aside className={styles.articleAside}>
              {selected.appPath && (
                <Link className={styles.openApp} to={selected.appPath}>
                  {selected.appLabel}<ArrowRight size={16} />
                </Link>
              )}
              {next && (
                <button type="button" className={styles.nextArticle} onClick={() => openArticle(next.id)}>
                  <span>À lire ensuite</span><b>{next.title}</b><ArrowRight size={16} />
                </button>
              )}
            </aside>
          </div>
        </article>
      </section>
    );
  }

  return (
    <section className={styles.page}>
      <header className={styles.hero}>
        <div>
          <span className={styles.eyebrow}>Centre d’aide</span>
          <h1>Avancez avec confiance, à chaque étape.</h1>
          <p>Des procédures simples et concrètes, illustrées par de vraies captures d’écran du portail commercial Monetiq Flow.</p>
        </div>
        <div className={styles.heroBadge}>
          <BookOpen size={20} />
          <strong>{practicalArticleCount}</strong>
          <span>guides pratiques</span>
        </div>
      </header>

      <label className={styles.searchBox}>
        <Search size={18} />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Rechercher : devis, relance, Gmail, modèle…"
          aria-label="Rechercher dans l’aide"
        />
        {query && <span>{visibleArticles.length} résultat{visibleArticles.length > 1 ? "s" : ""}</span>}
      </label>

      <div className={styles.categoryGrid}>
        {helpCategories.filter((item) => item.id !== "repere").map((item) => {
          const Icon = categoryIcons[item.id];
          const count = helpArticles.filter((article) => article.categoryId === item.id && !article.isManagerResource).length;
          return (
            <button
              type="button"
              key={item.id}
              data-active={category === item.id}
              onClick={() => setCategory(category === item.id ? "all" : item.id)}
            >
              <Icon size={18} />
              <span><b>{item.label}</b><small>{item.description}</small></span>
              <em>{count}</em>
            </button>
          );
        })}
      </div>

      <div className={styles.listHeading}>
        <div>
          <span className={styles.eyebrow}>
            {category === "all" ? "Toutes les procédures" : helpCategories.find((item) => item.id === category)?.label}
          </span>
          <h2>{query ? "Résultats de recherche" : "Commencez par la tâche qui vous attend"}</h2>
        </div>
        {category !== "all" && (
          <button type="button" className={styles.clearFilter} onClick={() => setCategory("all")}>
            Voir tous les guides
          </button>
        )}
      </div>

      {practicalArticles.length > 0 ? (
        <div className={styles.articleGrid}>
          {practicalArticles.map((article) => (
            <ArticleCard key={article.id} article={article} onOpen={openArticle} />
          ))}
        </div>
      ) : managerArticles.length === 0 ? (
        <div className={styles.emptyState}>
          <Search size={22} />
          <h2>Aucun guide trouvé</h2>
          <p>Essayez un autre mot, par exemple « appel », « agenda », « Gmail » ou « devis ».</p>
        </div>
      ) : null}

      <section className={styles.routineBanner}>
        <div>
          <span className={styles.eyebrow}>À garder sous la main</span>
          <h2>Votre routine commerciale quotidienne</h2>
          <p>La fiche mémo qui vous aide à garder le Pipeline clair et les prochaines actions à jour.</p>
        </div>
        <button type="button" onClick={() => openArticle("routine-quotidienne")}>
          Ouvrir la fiche mémo <ArrowRight size={16} />
        </button>
      </section>

      <details className={styles.managerResources} open={Boolean(query && managerArticles.length)}>
        <summary>
          <Settings size={17} />
          <span>
            <b>Ressources responsables</b>
            <small>Catalogue, Gmail, modèles d’e-mails et modèles de devis</small>
          </span>
          <ArrowRight size={16} />
        </summary>
        <div>
          <p>Ces réglages sont hors du parcours quotidien. Ouvrez-les uniquement si vous êtes responsable de leur administration.</p>
          <div className={styles.managerArticleGrid}>
            {managerArticles.map((article) => (
              <button type="button" key={article.id} onClick={() => openArticle(article.id)}>
                <span>{article.title}</span>
                <ArrowRight size={15} />
              </button>
            ))}
          </div>
        </div>
      </details>
    </section>
  );
}
