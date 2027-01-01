# Configurable Map

Save, reopen and share how a dataset is displayed on a map and in an attribute table.

Built on the [starter app](https://github.com/CornCobs/configurable-map), which shows the public [Landscape Trees](https://services.arcgis.com/V6ZHFr6zdgNZuVG0/arcgis/rest/services/Landscape_Trees/FeatureServer/0) layer.

## Solution overview

| Requirement | How it works |
|---|---|
| Symbology | Colour and size can each follow a numeric attribute, using editable stops. Choosing an attribute fits the stops to its real range. |
| Attribute table | One ordered list controls both settings: position sets column order, and a column not in the list is hidden. |
| Predefined configuration | "Standard view" is seeded in the database and loaded through the API when the app first opens. |
| Custom configurations | Customise a copy of the open configuration with a live preview, name it and save it. It can be reopened later from the list. |
| Sharing | The owner publishes a configuration. It then appears for every user, and can also be opened by link. |

To try sharing on your own, use the **Viewing as** menu to switch between the demo users Alice, Ben and Chloe.

## Local setup

You need Node 22.13 or newer, [pnpm](https://pnpm.io/installation), and internet access for the ArcGIS map and data.

```sh
pnpm install
pnpm dev
```

- App: http://localhost:5173
- API docs: http://localhost:3001/api/docs

The SQLite database is created and seeded at `apps/api/data/app.db` on first start. Delete that file to start again. Node prints an "experimental" warning for its built-in SQLite module on some versions; it is expected.

```sh
pnpm test        # schema, API and frontend logic
pnpm typecheck
pnpm build       # production build of the frontend
```

Set `PORT` or `DATABASE_PATH` to change the API's defaults. If you change `PORT`, set `API_URL` to match so the frontend can find it.

## Architecture

```mermaid
flowchart LR
  user([User])

  subgraph browser["Browser: apps/web"]
    panel["Configuration panel<br/>list, editor, publish"]
    hook["useConfigurations<br/>open configuration, API calls"]
    map["MapWorkspace<br/>map and attribute table"]
  end

  subgraph api["API: apps/api (Fastify)"]
    auth["Authenticate<br/>demo X-User-Id header"]
    routes["Routes<br/>HTTP and validation"]
    service["Service<br/>ownership and visibility rules"]
    repo["Repository<br/>SQL"]
  end

  shared["packages/shared<br/>Zod schemas and types"]
  db[("SQLite<br/>users, datasets,<br/>configurations")]
  arcgis["ArcGIS feature service<br/>tree data"]

  user --> panel
  user --> map
  panel --> hook
  hook -- "REST / JSON" --> auth
  auth --> routes --> service --> repo --> db
  hook -- "configuration" --> map
  map -- "features" --> arcgis
  panel -- "attribute range" --> arcgis
  shared -.-> panel
  shared -.-> routes
```

Save-and-share and startup sequences, and a possible production deployment, are in [docs/architecture.md](docs/architecture.md).

**How it fits together**

- **Tree data and configurations stay separate.** The browser reads trees directly from ArcGIS. Our API only stores how to display them, so it never handles the dataset itself.
- **One schema, used twice.** The editor and the API validate with the same Zod schema. It includes the ArcGIS limits (2-8 colour stops, 2-6 size stops, ascending), which the starter's TypeScript type could not enforce.
- **The API has three layers.** Routes handle HTTP, the service decides who can see and publish what, and the repository holds the SQL.
- **The map only receives a configuration.** It doesn't know whether that came from the API or an unsaved draft, which is what makes live preview simple.

**Data model**

| `configurations` column | Purpose |
|---|---|
| `id` | UUID, used in links |
| `dataset_id` | The dataset it applies to |
| `owner_id` | The creator; null for the predefined configuration |
| `name` | Unique per owner and dataset, ignoring case |
| `is_default` | At most one per dataset, enforced by a partial unique index |
| `visibility` | `private` or `published` |
| `config` | The display settings, as validated JSON |
| `schema_version` | Lets older settings be upgraded if the format changes |
| `created_at`, `published_at` | Timestamps |

### Changes to the starter app

- It moved into `apps/web` so that the API and the shared schema can sit beside it.
- `App.tsx` was split up. The map and table are now in `components/MapWorkspace.tsx`.
- A sidebar for configurations was added. On narrow screens the map stays on top, with a switch between the sidebar and the table.
- **The configuration is now applied in an effect.** The starter applied it in an inline `ref` callback, which React runs on every render. Once the app had state, any re-render would have put the sample configuration back.
- The layer's zoom limit is removed. The service hides trees past 1:10,000, which left the map empty on a phone.
- The `configure` helper is unchanged, apart from importing its type from the shared package.
- The sample configuration became the seeded default, with more table columns.

## API

Interactive documentation is generated from the schemas: run the app and open http://localhost:3001/api/docs. The OpenAPI file is at `/api/docs/json`.

| Method and path | Purpose |
|---|---|
| `GET /api/datasets/:datasetId/configurations` | List the default, your own and published configurations |
| `GET /api/datasets/:datasetId/configurations/default` | Get the default |
| `POST /api/datasets/:datasetId/configurations` | Save a new private configuration |
| `GET /api/configurations/:id` | Open one |
| `POST /api/configurations/:id/publish` | Publish your own |
| `GET /api/users` | List the demo users |

All except `/api/users` need an `X-User-Id` header of `alice`, `ben` or `chloe`.

```sh
curl -X POST http://localhost:3001/api/datasets/landscape-trees/configurations \
  -H "X-User-Id: alice" -H "Content-Type: application/json" \
  -d '{
    "name": "Tall trees",
    "config": {
      "symbolConfig": {
        "color": {
          "field": "Height",
          "stops": [{ "value": 0, "color": "#ffffff" }, { "value": 100, "color": "#23693c" }]
        }
      },
      "tableConfig": { "columns": ["Cmn_Name", "Height"] }
    }
  }'
```

Errors share one shape, `{ code, message, details? }`:

| Status | Meaning |
|---|---|
| 400 | The request failed validation; `details` says where |
| 401 | Missing or unknown user |
| 403 | You can see it, but you are not the owner |
| 404 | It doesn't exist, or it is someone else's private configuration |
| 409 | You already have a configuration with that name |

## Assumptions and trade-offs

**Assumptions**

- "Other users" means everyone who uses the application, so publishing has no finer audience.
- Real sign-in is out of scope, but ownership is not: "their configurations" needs an owner. The demo header provides one.
- The application has one dataset today. The API and data model still include a dataset id, because configurations belong to a dataset.

**Trade-offs**

| Decision | Alternative | Why | Cost |
|---|---|---|---|
| Publish to everyone, plus a link | Share with named users | Meets the requirement with one field and one endpoint | No control over who sees it |
| Published configurations can't change | Editable, or versioned | Updating is out of scope, and nobody's shared view changes unexpectedly | Fixing a mistake means saving and publishing a new one |
| Settings stored as JSON | Tables for stops and columns | They are always read and written whole | SQL can't easily answer "which configurations use this attribute?" |
| The API checks structure, not whether attributes exist | API fetches the layer's fields | Saving doesn't depend on ArcGIS being available | An unknown attribute can be saved through the API. The app skips it and tells the user |
| Node's built-in SQLite | Postgres | Nothing extra to install, and all SQL is in the repository classes and the `db` folder | Suits a single server. Moving to Postgres means rewriting those and making the service async |
| TypeScript API | Python (FastAPI) | One schema for both sides, in the language I know best | A Python team would need to port it. The OpenAPI contract would stay the same |
| 404 for someone else's private item | 403 | Doesn't reveal that it exists | Slightly harder to debug |

## Known limitations

- **The demo identity is not secure.** Anyone can send any user id. Do not deploy it as is.
- **Saved configurations can't be edited, deleted or unpublished.** The brief says updating and deleting are not required, so they are left out on purpose. Customising a saved configuration always creates a new one, and the app says so.
- Only numeric attributes can drive colour or size. Colouring by category, such as `Condition`, isn't supported.
- Evenly spaced stops can look flat when a few values are extreme. They can be adjusted by hand.
- The legend shows an extra "others" entry, because of how the provided `configure` helper builds its renderer.
- Columns moved or hidden using the table's own menu are not saved. Use the editor.
- The list has no search or paging.
- `pnpm build` only builds the frontend. The API runs from its TypeScript source using `tsx`, so a real deployment would need a build step for it.
- The automated tests cover the schema, the API and the frontend's logic, but not the interface itself.

## Further improvements

1. **Real sign-in** through OIDC. The main changes would be `users/authenticate.ts`, the demo user hook, the client header and how users are created. The ownership rules would stay the same.
2. **Edit your own saved configurations. This is the main UX improvement I would make next.** Today, a small correction means saving another copy, which is awkward and fills up the list. I would add an update endpoint limited to the owner's private configurations, and an **Edit** button beside **Customise a copy**. Published ones would stay fixed, so nobody's shared view changes unexpectedly.
3. **Let users choose their own starting configuration.** The app always opens on the dataset's default, as the brief asks. Someone who uses the same saved configuration every day still has to click it, or bookmark its link.
4. **Delete and unpublish**, after deciding what happens to people already using a published configuration.
5. **Sharing with named people or teams**, using a `configuration_shares` table.
6. **Category colouring**, by extending the colour schema and raising `schema_version`.
7. **Postgres with versioned migrations**, and a deployed environment as sketched in [docs/architecture.md](docs/architecture.md#possible-production-deployment).
8. **Browser tests in CI**, with the feature service mocked.

Comments marked `EXTENDING` in the code show where most of these would go.

## AI usage disclosure

- **Tools:** Claude and Gemini.
- **Used for:** Claude for analysing the brief, comparing approaches, writing the code, tests and documentation, and running browser checks. Gemini for reviewing the finished repository against the brief.
- **Accepted:** replacing the starter's inline `ref` callback with an effect. The callback runs on every render, so it would have overwritten the user's chosen configuration.
- **Rejected:** a Python (FastAPI) backend, suggested as a closer match to the role's stack. I chose TypeScript because I can explain and change it confidently, and because one schema can then serve both sides.
- **Substantially changed:** Gemini found that the open legend covered the table on narrow screens and suggested `overflow: hidden` on the map. Testing showed that the legend still covered the table, so it now starts collapsed on narrow screens instead.
- **Verified by:** automated tests and type checks. The AI also ran all five requirements in a browser, including with the API stopped, against a stand-in for the tree dataset. I then checked it myself against the real dataset: the default loads, colour and column changes show on the map and table, saved configurations survive a reload, unpublished ones are hidden from other users, published ones can be opened by them, and the legend works in a narrow window.
