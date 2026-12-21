# pressure

A static site bundler that supports building SCSS, TypeScript, and HTML.

## Description

pressure is a tool for bundling static websites with built-in support for preprocessing SCSS,
compiling TypeScript using esbuild, and generating HTML using the @wxn0brp/falcon-frame library.
It also offers optional JSX support via vhtml and a built-in module generation system.
HTML generation supports chained layout templates, so a page can be wrapped in a preset body and then in a full document layout.
Static assets are registered as source directories and are never copied into the output directory.

## Installation

Get [ingr](https://github.com/wxn0brP/dotfiles) and run:

```bash
ingr pressure
```

Or run:

```bash
bunx @wxn0brp/ing i pressure
```

## Basic Usage

```bash
pressure [options]
pressure dev [options]
```

`pressure dev` is an alias for `pressure --serve`. Both watch sources and serve the result locally.

## Features

- TypeScript compilation via esbuild
- HTML generation via @wxn0brp/falcon-frame
- SCSS compilation via esbuild-style-plugin
- Static site bundling
- Chained layout templates with path-based presets
- Per-page data cascade and custom output paths
- Asset directories registered without copying
- Internal link validation with configurable warnings
- Sitemap and robots generation
- Markdown pages with frontmatter
- Watch mode and a local development server
- JSX support with vhtml
- Built-in module generation
- Single-file bundling (inline JS and CSS into HTML)

## Configuration

You can configure `pressure` in two ways:

1.  **Via a config file:** Create a `pressure.json` file in the root of your project.
2.  **Via command-line arguments:** Pass them directly when you run the command.

Command-line arguments will always override the options specified in the config file.

### `pressure.json`

Example `pressure.json`:

```json
{
    "build": {
        "entryPoints": [
            "src/index.ts"
        ]
    },
    "content": {
        "html": [
            "public/**/*.html"
        ],
        "layout": "pressure/layouts/base.html",
        "layouts": [
            { "match": "public/xxx/**", "preset": "pressure/layouts/xxx-body.html" }
        ]
    },
    "assets": [
        "public/assets",
        { "dir": "static/media", "url": "/media" }
    ],
    "site": {
        "siteUrl": "https://example.com",
        "sitemap": true,
        "linkCheck": "warn"
    }
}
```

Options are grouped in sections and command-line arguments override them. Older flat configs need to be converted with `pressure migrate` before pressure will read them.

#### `build`

| Option        | Type                | Description                                                    | Default                 |
| ------------- | ------------------- | -------------------------------------------------------------- | ----------------------- |
| `dir`         | `string`            | The output directory for the bundled files.                    | `"dist"`                |
| `entryPoints` | `string[]`          | An array of entry points for esbuild.                          | `["src/index.ts"]`      |
| `external`    | `string[]`          | An array of packages to be treated as external.                | `[]`                    |
| `singleFile`  | `boolean`           | Bundle everything into a single HTML file with inline JS/CSS.  | `false`                 |
| `minify`      | `boolean`           | Enable or disable minification of the output.                  | `true`                  |
| `split`       | `boolean`           | Enable or disable code splitting.                              | `true`                  |
| `jsx`         | `boolean`           | Enable JSX support with vhtml.                                 | `false`                 |
| `gen`         | `boolean \| string` | Enable built-in module generation                              | `false`                 |
| `bannedFiles` | `string[]`          | Files to exclude from built-in module generation.              | `["self", "index"]`     |
| `hooks`       | `string`            | Optional hooks script path.                                    | `"pressure/hooks.ts"`   |
| `define`      | `Record<string, string>` | Replace identifiers with constant values at build time.   | `{}`                    |
| `defineFile`  | `string`            | Script run at build time that returns define values.           | `undefined`             |

#### `content`

| Option        | Type                | Description                                                    | Default                 |
| ------------- | ------------------- | -------------------------------------------------------------- | ----------------------- |
| `html`        | `string[]`          | An array of HTML or Markdown files to process.                 | `["public/index.html"]` |
| `htmlPath`    | `string`            | Path mapping for HTML files, e.g., `"public:dist"`.            | `"public:dist"`         |
| `dataDir`     | `string`            | Directory containing the per-page data cascade.                | `"pressure/data"`       |
| `markdown`    | `boolean`           | Render `.md` files from `html` as pages.                       | `false`                 |
| `layout`      | `string \| string[]` | Base layout chain, innermost template first.                  | `[]`                    |
| `layouts`     | `LayoutRule[]`      | Glob rules adding preset body templates for matching pages.   | `[]`                    |
| `pathFor`     | `Record<string, string>` | Glob-to-output map with `{path}`, `{name}` and `{dir}`.  | `{}`                    |
| `layoutFor`   | `Record<string, string \| string[]>` | Glob-to-layout-chain map.                     | `{}`                    |
| `vars`        | `Record<string, any>` | FalconFrame variables passed to `renderHTML`.                | `{}`                    |
| `head`        | `boolean`           | Generate the string exposed as `{{head}}` in layouts.          | `true`                  |

#### `assets`

| Option        | Type                | Description                                                    | Default                 |
| ------------- | ------------------- | -------------------------------------------------------------- | ----------------------- |
| `assets`      | `(string \| AssetRoot)[]` | Directories registered as asset roots, never copied.     | `[]`                    |

#### `dev`

| Option        | Type                | Description                                                    | Default                 |
| ------------- | ------------------- | -------------------------------------------------------------- | ----------------------- |
| `port`        | `number`            | Development server port.                                       | `3000`                  |

#### `site`

| Option        | Type                | Description                                                    | Default                 |
| ------------- | ------------------- | -------------------------------------------------------------- | ----------------------- |
| `siteUrl`     | `string`            | Public URL used for canonical links, sitemap and robots.       | `""`                    |
| `sitemap`     | `false \| SitemapOptions` | Configurable sitemap generation, optionally based on an existing file. | `false`     |
| `robots`      | `false \| RobotsOptions`  | Configurable robots.txt generation with custom groups and lines. | `false`             |
| `linkCheck`   | `"warn" \| "error" \| false` | Validate local links, or disable the check.             | `"warn"`                |
| `ignoreLinks` | `string[]`          | Glob patterns skipped by the link checker.                     | `[]`                    |

### Command-Line Arguments

Flags that have no config-file equivalent:

| Flag | Description |
| ---- | ----------- |
| `-h, --help` | Show help |
| `-v, --version` | Show version |
| `-f, --config-file` | Config file to load, default `pressure.json` |
| `dev`, `--serve` | Watch sources and serve locally |
| `--no-serve` | Disable serving even with `dev` |
| `--workflow` | Write the output directory to `pressure-out-dir.log` |

Every other option has a config-file key. Boolean keys with a `true` default have both positive and negative flags, for example `--head` and `--no-head`, or `--minify` and `--no-minify`. See [help](./src/help.ts) for the full list.

### Migrating an Older Config

Configs that put options directly at the root are no longer read. Convert one in place with:

```bash
pressure migrate [file]
```

The default file is `pressure.json`. Each flat key is moved into its `build`, `content`, `dev` or `site` section and `assets` stays at the root. When a flat key conflicts with a value already in a section, the section value is kept. Pass `-o <file>` to write somewhere else or `--stdout` to print the result without writing.

### Additional Files

- `pressure/html.json` provides global data for all pages.
- `pressure/html.ts` can export `data`, `pathFor(file, data, defaultPath)` and `layoutFor(file, data)`. The two functions override the default output path and layout chain for a page.
- `pressure/data/**` mirrors page paths and provides additional data. Files are merged from the shallowest matching path to the most specific one, and a `<!-- data { ... } -->` comment in the template has the highest priority.
- `pressure/vars.json` provides FalconFrame variables. Only the `render data` key reaches templates as `{{ key }}`; the layout chain is configured with `layout` and `layouts` in `pressure.json`.
- `pressure/hooks.ts` can export `beforeBuild(config)`, `afterRender(page)` and `afterBuild(pages)`.

### Layout Chains

A layout chain is rendered from the innermost template to the outermost one. The innermost template receives the page content as `{{body}}`, and the last template is usually the full HTML document.

```json
{
    "layout": "pressure/layouts/base.html",
    "layouts": [
        { "match": "public/xxx/**", "preset": "pressure/layouts/xxx-body.html" },
        { "match": "public/blog/**", "preset": ["post.html", "blog.html"] }
    ]
}
```

For `public/xxx/oferta/index.html` the chain is `xxx-body.html` then `base.html`. Later rules are treated as more specific than earlier ones. A page can override presets with `<!-- data { "layout": ["other-body.html"] } -->`. The base layout is appended when the override does not contain it.

### Custom Paths and Layouts in Config

`pathFor` and `layoutFor` map source globs to an output path or a layout chain. Later matching keys win. In `pathFor`, `{path}` is the source path relative to `htmlPath` without its extension, `{name}` is its filename and `{dir}` is its directory.

```json
{
    "pathFor": {
        "public/about.html": "dist/about/index.html",
        "public/blog/**": "dist/{path}/index.html"
    },
    "layoutFor": {
        "public/blog/**": ["pressure/layouts/post.html", "pressure/layouts/base.html"]
    }
}
```

Functions exported from `pressure/html.ts` take precedence, so mappings that need real logic can stay in code.

### FalconFrame Syntax

Templates are rendered by FalconFrame. `{{ key }}` inserts a raw value and `{{= key }}` inserts an HTML-escaped one. A page can declare its own layout chain with `<!-- layout pressure/layouts/section.html -->`; the directive is repeatable and replaces the configured chain for that page. `<!-- data-file site.json -->` merges a JSON object relative to the template directory into the page data, alongside `<!-- data { ... } -->`.

### Asset Roots

`assets` entries are directories, not files to copy. pressure builds an internal map of URL to disk path from them. The map is used by the link checker, by `{{asset path/to/file.png}}` interpolation and by single-file inlining. The development server mounts prefixed roots with FalconFrame static routes.

A host that publishes only the output directory, such as GitHub Pages through the bundled action, does not receive these directories. Use the action's `post` step to prepare the published folder, or publish a parent directory that contains both the output and the asset roots.

### Markdown Pages

With `markdown: true`, `.md` files listed in `content.html` are rendered as pages. Frontmatter at the top of the file becomes page data, and the generated HTML goes through the same layout chain as HTML templates. `{{asset ...}}` tokens in the markdown source are resolved before parsing, so they work in links and images.

### Link Check and Meta Output

Local `href` and `src` values are resolved against registered pages, esbuild outputs and asset roots. Unknown targets produce warnings by default. Set `linkCheck` to `"error"` to fail the build, or to `false` to disable the check. `ignoreLinks` accepts glob patterns.

With `siteUrl` set, `sitemap` and `robots` can be configured instead of merely enabled. Sitemap generation requires `siteUrl` because `<loc>` values must be absolute URLs. Generated `head` tags come from `title`, `description`, `canonical` and `og` data and are exposed to layouts as `{{head}}`.

```json
{
    "siteUrl": "https://example.com",
    "sitemap": {
        "from": "site/sitemap.xml",
        "include": ["/**"],
        "exclude": ["/keys/**"],
        "defaults": { "changefreq": "weekly", "priority": 0.5 },
        "alternates": {
            "/": [
                { "hreflang": "en", "href": "https://example.com/en" },
                { "hreflang": "x-default", "href": "https://example.com/" }
            ]
        },
        "entries": [
            { "loc": "/legacy", "priority": 0.3 }
        ]
    },
    "robots": {
        "from": "site/robots.txt",
        "groups": [
            {
                "userAgent": "*",
                "allow": ["/"],
                "disallow": ["/keys", "/keys/"]
            }
        ],
        "lines": ["Crawl-delay: 10"],
        "sitemap": "https://example.com/sitemap.xml"
    }
}
```

`sitemap.from` reads an existing XML file. Every `<url>` block keyed by its `<loc>` is kept with its original children, so `xhtml:link`, `changefreq`, `priority` and `lastmod` survive regeneration. New pages inherit `defaults` and page data (`lastmod`, `priority`, `changefreq`, `alternates`). The `alternates` config map is an optional per-URL override. Alternate `href` values may be absolute URLs or paths, which are resolved against `siteUrl`. `entries` adds or replaces URLs. `include` and `exclude` are globs matched against page URLs. The root attributes of the base file are reused.

`robots.from` reads an existing `robots.txt`. When `groups` are configured, old `User-agent`, `Allow`, `Disallow`, `Crawl-delay` and `Sitemap` directives are replaced by the generated ones, while comments stay. Without `groups`, only the `Sitemap` directive is replaced. `lines` appends raw directives. Set `sitemap` to `false` to omit the directive.

### Watch and Serve

`pressure dev` or `pressure --serve` watches sources, rebuilds on changes and serves the result through a local FalconFrame server at the same time. Rendered pages are kept in memory and served directly, so dev builds do not write HTML into the output directory. Asset roots are mounted at their configured URL prefixes. The generated pages receive an SSE reload client while the server is enabled.

## GitHub Action

pressure provides a GitHub Action for CI/CD. It builds your project and optionally uploads the output to GitHub Pages.

```yaml
- uses: wxn0brP/pressure@master
  with:
    GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
    # Additional CLI arguments
    args: ""              # Additional CLI arguments
    upload: true          # Upload to GitHub Pages
    pre: ""               # Command to run before building
    post: ""              # Command to run after building
    checkout: true        # Checkout the repository
```

## VSCode JSON Schema

```json
"json.schemas": [
    {
        "fileMatch": [
            "pressure.json"
        ],
        "url": "https://raw.githubusercontent.com/wxn0brP/pressure/refs/heads/master/pressure.schema.json"
    }
],
```

## License

MIT License
