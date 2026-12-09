# Breadcrumb Manager DA app

This app follows the DA micro-frontend pattern. It gets the repository context
and session token from the DA SDK and processes saved page content through the
DA APIs. It does not change unsaved editor content.

## Add the app to DA

In the `aem-eds-test` DA project configuration sheet, add a row in the **Apps**
tab:

| title | description | image | path | ref |
|---|---|---|---|---|
| Breadcrumb Manager | Generate breadcrumbs for saved pages | *(optional)* | `/app/LeonardoMarcariniDanone/aem-eds-test/tools/breadcrumb-manager/breadcrumb-manager?ref=local` | `local` |

Open the app from the project's Apps list. The code is served from this
repository at `tools/breadcrumb-manager/breadcrumb-manager.html`.

The app's optional locale configuration can be added at
`.da/tools/breadcrumb-config.json`. For example:

```json
{
  "locales": [
    { "prefix": "/en-ca", "homeLabel": "Home" },
    { "prefix": "/fr-ca", "homeLabel": "Accueil" }
  ]
}
```

Use **Dry Run** before **Update Pages**. A current-page scope requires a path;
the DA app context is not assumed to be the page being edited. Use **Browse**
next to Page path to select a page from the repository's fetched folder structure.
