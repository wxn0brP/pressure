export {};

const help = `
Usage: pressure [options]
       pressure dev [options]
       pressure migrate [file] [options]

General:
    -h, --help             Show this help message
    -v, --version          Show version number
    -f, --config-file      Config file (default pressure.json)

Input:
    -s, --entry            Entry points
    -e, --external         External dependencies
    -i, --html             HTML/Markdown files
    --hp                   HTML output path mapping (public:dist)
    -a, --assets           Asset directories, comma-separated (object form in pressure.json)
    --layout               Layout chain (comma-separated)
    --data-dir             Data cascade directory
    --site-url             Public site URL for canonical/sitemap
    --markdown             Treat .md files in html as pages
    --no-markdown          Disable markdown pages

Output:
    -d, --dir              Output directory
    --single-file          Inline JS and CSS into HTML
    --head                 Generate head/meta tags
    --no-head              Disable generated head/meta tags
    --sitemap              Generate sitemap.xml
    --no-sitemap           Disable sitemap even when configured
    --robots               Generate robots.txt
    --no-robots            Disable robots.txt even when configured
    --link-check           off | warn | error (default warn)
    --ignore-links         Glob patterns to ignore (comma-separated)
    --workflow             Write dir to file for workflow

Build:
    --minify               Enable minification
    --no-minify            Disable minification
    --split                Enable code splitting
    --no-split             Disable code splitting
    --jsx                  Enable JSX support with vhtml
    --define               Define values (KEY=VALUE, comma-separated)
    --define-file          Script that returns define values at build time
    --hooks                Hooks script path

Dev:
    dev, --serve           Watch sources and serve on a local dev server
    --no-serve             Disable serving even with dev
    --port                 Dev server port (default 3000)

Gen:
    -g, --gen              Enable built-in gen (-g) or path to a custom script
    --banned-files         Files to exclude from gen (comma-separated)

Migrate:
    pressure migrate       Rewrite a flat config into the sectioned schema
    -o, --out              Write the migrated config to a different file
    --stdout               Print the migrated config instead of writing it
`;

console.log(help.trim());
