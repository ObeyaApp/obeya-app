# Obeya-app

*[English](#english) · [Nederlands](#nederlands)*

## English

A lightweight **Obeya** board for strategy execution. A team sees at a glance its strategic themes, objectives, measurable results, projects and actions, who owns what, and what needs attention. Built as a proof of concept by a team at the municipality of Leiden (the Netherlands). **The user interface and the in-app handbook are in Dutch.**

> **Work in progress.** The app is still under active development and may change considerably: screens, features and the way data is stored can change, and new versions appear often. Export your board now and then (*Exporteren*).

**Try it:** open the app in a browser. Without a connection you see a **fictional demo board**; changes stay in your own browser.

**How team data is stored:** the app has no server. Each team keeps its board in its **own private GitHub repository**, which the app reads and writes directly from the browser with a personal access token. Team data is never in this repository or on this website. To set up a repository for a team, start from the template [ObeyaApp/obeya-data-sjabloon](https://github.com/ObeyaApp/obeya-data-sjabloon).

**Run it yourself:** the app is a folder of plain files (HTML, CSS, vanilla JavaScript), with no build step and no server code. Any web server will do:

```
python3 -m http.server 8000
```

then open `http://localhost:8000`. Opening `index.html` from disk works too.

**Data model** (`data/obeya.json`, also what *Exporteren* downloads):

| Key | Contents |
| --- | --- |
| `meta` | board name and vision |
| `themes[]` | strategic themes, each with `objectives[]` |
| `objectives[]` | each with `measurableResults[]`, `projects[]` (each with `actions[]`), loose `actions[]` and `notes[]` |
| `relations[]` | links between items: `contributes` (directed) or `related` |
| `changeLog[]` | the history of changes, used to confirm structural changes in the meeting |
| `config` | owners, roles, guiding principles, status labels and display settings |

Every item has an `id`, a `status` (`green`, `amber`, `red`, `grey`, and for work `blue` for in progress) and usually an `owner`. The app tolerates missing fields and fills them in on load.

**License:** [EUPL-1.2](LICENSE). Bundled libraries in `vendor/`: [SortableJS](https://github.com/SortableJS/Sortable) and [PptxGenJS](https://github.com/gitbrent/PptxGenJS), both MIT. The icons in `js/icons.js` are from [Lucide](https://lucide.dev) (ISC).

**Development:** this repository is the **published build** of the app and is updated automatically with every release. Changes per version are in [RELEASENOTES.md](RELEASENOTES.md) (in Dutch). Questions and ideas are welcome as an issue, in English or Dutch.

## Nederlands

Een lichte app voor een **Obeya**: een team ziet in één oogopslag zijn strategische thema's, doelen, meetbare resultaten, projecten en acties, wie waar eigenaar van is, en wat aandacht vraagt. Gemaakt door een team van de gemeente Leiden, als proof of concept.

> **Nog volop in ontwikkeling.** De app verandert nog flink: schermen, functies en de manier waarop de gegevens zijn opgeslagen kunnen anders worden, en er verschijnen vaak nieuwe versies. Maak af en toe een export van je bord (*Exporteren*).

**Gebruiken:** open de app in de browser. Zonder verbinding zie je een **fictief demobord**; je kunt alles uitproberen, wijzigingen blijven in je eigen browser.

**Samenwerken met je team** gaat via een **eigen, privé GitHub-repository** voor de data: de app leest en schrijft daar met een persoonlijk token, rechtstreeks vanuit je browser. De data van een team staat dus nooit in deze repository en nooit op deze website. Een eigen data-repository maak je met het sjabloon [ObeyaApp/obeya-data-sjabloon](https://github.com/ObeyaApp/obeya-data-sjabloon); de README daar beschrijft de stappen en de waarden die je in de app invult. Uitleg over de app zelf staat in de app onder **Hulp** (het vraagteken rechtsboven).

**Zelf draaien:** de app is een map met gewone bestanden, zonder build-stap en zonder server-code; elke webserver volstaat (zie hierboven).

**Licentie:** [EUPL-1.2](LICENSE). Meegeleverde bibliotheken in `vendor/`: SortableJS en PptxGenJS, beide onder de MIT-licentie. De iconen in `js/icons.js` komen van Lucide (ISC-licentie).

**Ontwikkeling:** deze repository is de **publicatie** van de app en wordt bij elke nieuwe versie automatisch bijgewerkt. Wat er per versie veranderde, staat in [RELEASENOTES.md](RELEASENOTES.md). Vragen of ideeën zijn welkom als issue.
