/**
 * Generates public/docs/index.html from the command reference data below.
 * Run: node scripts/build-docs.mjs  (also runs in the deploy workflow)
 *
 * Style rule: NO em-dashes anywhere in the copy.
 */

import { mkdirSync, writeFileSync } from "node:fs";

const GROUPS = [
  {
    id: "inspect",
    title: "Inspect & analyze",
    commands: [
      {
        name: "show",
        usage: "exifreg show <files...> [options]",
        summary:
          "Prints a curated metadata report: camera, lens, shutter count, serial number, full exposure block, dates, GPS. Use it any time you need to know what a file really says about itself: checking gear info before selling a camera, confirming a fix worked, or reading the shutter count of a body you are about to buy.",
        options: [
          ["-v, --verbose", "also list every remaining tag after the key fields"],
          ["-a, --all", "flat alphabetical dump of every tag (raw values)"],
          ["--json", "machine-readable output for scripts"],
          ["-r, --recursive", "recurse into subfolders"],
          ["-e, --export [file.md]", "also save the report as Markdown", "<name>.metadata.md"],
        ],
        examples: [
          ["exifreg show DSC02481.ARW", "key fields for one file"],
          ["exifreg show trip/ -r -v", "whole folder, every tag"],
          ["exifreg show photo.jpg -e report.md", "archive the report as Markdown"],
        ],
      },
      {
        name: "diff",
        usage: "exifreg diff <fileA> <fileB> [options]",
        summary:
          "Compares the metadata of two files side by side and shows only what differs. Typical case: an exported JPEG next to its RAW, to see exactly what the editor changed, kept or stripped. Filesystem identity tags (name, folder, access dates) are excluded so the table stays meaningful.",
        options: [["-a, --all", "also list the tags whose values are identical"]],
        examples: [
          ["exifreg diff original.ARW exported.jpg", "what did the export change?"],
        ],
      },
      {
        name: "stats",
        usage: "exifreg stats <paths...> [options]",
        summary:
          "Aggregates a library's metadata into terminal bar charts: which cameras and lenses you actually use, favorite focal lengths and apertures, ISO habits, shots per month and per hour of day. Great before buying or selling gear, or just to understand your own shooting.",
        options: [
          ["-r, --recursive", "recurse into subfolders"],
          ["--json", "machine-readable output"],
          ["-e, --export [file.md]", "export the report to Markdown", "library-stats.md"],
        ],
        examples: [
          ["exifreg stats ~/Photos -r", "the whole library at a glance"],
          ["exifreg stats 2026/ -e year-review.md", "a year in review, exported"],
        ],
      },
      {
        name: "find",
        usage: 'exifreg find <paths...> -w "<condition>" [options]',
        summary:
          "Queries files by metadata and prints matching paths, one per line, ready to pipe into any other command. Conditions look like ISO>3200, Model=Sony A7 IV or LensModel~35mm. Repeat -w to AND conditions. Numbers compare numerically; EXIF dates compare chronologically; ~ means contains.",
        options: [
          ["-w, --where <condition>", "required; repeat to combine with AND"],
          ["-r, --recursive", "recurse into subfolders"],
        ],
        examples: [
          ['exifreg find . -w "ISO>3200"', "the noisy ones"],
          ['exifreg find . -w "Model~sony" -w "DateTimeOriginal>=2026:07"', "Sony shots since July"],
          ['exifreg find . -w "GPSLatitude>0" | xargs exifreg gps --remove', "strip GPS wherever it exists"],
        ],
        notes: "Operators: = != > >= < <= and ~ (contains). Keys and string values are case-insensitive. Exit code is 1 when nothing matches, so it behaves well in scripts.",
      },
    ],
  },
  {
    id: "edit",
    title: "Edit metadata",
    commands: [
      {
        name: "gps",
        usage: "exifreg gps <files...> [options]",
        summary:
          "Sets or removes the GPS position. Paste coordinates straight from Google or Apple Maps with --coords, or pass --lat/--lon. Works on videos too (QuickTime GPSCoordinates). Use --remove before sharing photos of your home or a client's address.",
        options: [
          ['-c, --coords "<lat, lon>"', "coordinates as copied from a maps app"],
          ["--lat <deg> / --lon <deg>", "decimal degrees, as an alternative to --coords"],
          ["--alt <meters>", "altitude"],
          ["--remove", "delete all GPS data instead"],
          ["--no-backup", "skip the automatic _original backup"],
        ],
        examples: [
          ['exifreg gps beach.jpg --coords "-23.5505, -46.6333"', "set a location"],
          ["exifreg gps home-session/*.jpg --remove", "privacy before delivery"],
        ],
      },
      {
        name: "date",
        usage: "exifreg date <files...> [options]",
        summary:
          "Fixes capture and modification dates. The killer option is --shift: when the camera clock was wrong or on the wrong timezone, shift every date by the same amount without touching anything else. Accepts friendly date forms like 2026-07-05 14:30 or 05/07/2026.",
        options: [
          ["-t, --taken <datetime>", "capture date (DateTimeOriginal + CreateDate)"],
          ["-m, --modified <datetime>", "metadata modification date"],
          ["--all <datetime>", "set taken, created and modified at once"],
          ['-s, --shift "<amount>"', 'shift all dates: "+2h", "-30m", "+1d 2h30m"'],
          ["--sync-file", "also set the file's own modified date to the capture date"],
          ["--no-backup", "skip the automatic backup"],
        ],
        examples: [
          ['exifreg date *.ARW --shift "+2h"', "clock was two hours behind"],
          ['exifreg date scan.jpg --taken "1994-12-25"', "date a scanned print"],
        ],
      },
      {
        name: "timezone",
        usage: "exifreg timezone <files...> [options]",
        summary:
          "Writes the UTC offset tags (OffsetTimeOriginal and friends) that most cameras leave empty. With --from-gps each photo's offset is derived from its own coordinates, offline, with daylight saving handled at the capture date. Editors and catalogs then stop guessing what time your photos were really taken.",
        options: [
          ['--offset "±HH:MM"', 'explicit offset, e.g. "-03:00"'],
          ["--from-gps", "derive each photo's offset from its GPS position"],
          ["--no-backup", "skip the automatic backup"],
        ],
        examples: [
          ['exifreg timezone *.jpg --offset "-03:00"', "shot in Brazil"],
          ["exifreg timezone trip/ --from-gps", "multi-country trip, each photo correct"],
        ],
      },
      {
        name: "copy",
        usage: "exifreg copy <source> <targets...> [--no-backup]",
        summary:
          "Copies all metadata from one file onto others. The classic case: an export or a panorama stitch came out clean of EXIF, and you want the original's camera info, dates and GPS back on it.",
        options: [["--no-backup", "skip the automatic backup"]],
        examples: [["exifreg copy original.ARW stitched-pano.jpg", "restore lost EXIF"]],
      },
      {
        name: "copydates",
        usage: "exifreg copydates <source> <targets...> [options]",
        summary:
          "Copies only the dates from one file onto others, and lets you choose which: capture, modified, or all. Handy when a scan or an export lost its dates but a sibling file still has them.",
        options: [
          ["-t, --taken", "copy the capture date (DateTimeOriginal + CreateDate)"],
          ["-m, --modified", "copy the modification date"],
          ["--all", "copy all dates (default)"],
          ["--no-backup", "skip the automatic backup"],
        ],
        examples: [
          ["exifreg copydates raw.ARW scan.jpg --taken", "just the capture date"],
          ["exifreg copydates raw.ARW scan.jpg", "all dates at once"],
        ],
      },
      {
        name: "sign",
        usage: "exifreg sign <files...> [options]",
        summary:
          "Stamps your authorship (Artist and Copyright) into files in bulk. Save a preset once with --save-preset and from then on a plain exifreg sign folder/ is enough. {year} in the copyright text becomes the current year automatically.",
        options: [
          ["--artist <name>", "artist / creator name"],
          ['--copyright "<text>"', 'copyright notice; "{year}" expands'],
          ["--save-preset", "store artist/copyright as the default preset"],
          ["--no-backup", "skip the automatic backup"],
        ],
        examples: [
          ['exifreg sign *.jpg --artist "Davi Arndt" --copyright "© {year} Davi Arndt" --save-preset', "first time"],
          ["exifreg sign wedding/", "every time after that"],
        ],
      },
      {
        name: "strip",
        usage: "exifreg strip <files...> [options]",
        summary:
          "Removes ALL metadata: camera, dates, GPS, serial numbers, everything. For privacy-safe sharing when the picture should speak and the data should not. Asks for confirmation unless you pass -y.",
        options: [
          ["-y, --yes", "skip the confirmation prompt"],
          ["--no-backup", "skip the automatic backup"],
        ],
        examples: [["exifreg strip listing-photos/*.jpg -y", "publish clean files"]],
      },
      {
        name: "undo",
        usage: "exifreg undo <files...>",
        summary:
          "Every metadata edit keeps the untouched original next to the file with an _original suffix. undo puts it back. Accepts the edited file, the _original itself, or a whole folder to restore every backup inside.",
        options: [],
        examples: [
          ["exifreg undo photo.jpg", "revert the last edit of one file"],
          ["exifreg undo wedding/", "revert everything in a folder"],
        ],
      },
    ],
  },
  {
    id: "organize",
    title: "Organize files",
    commands: [
      {
        name: "organize",
        usage: "exifreg organize <paths...> --to <dir> [options]",
        summary:
          "Moves (or copies) photos into folders derived from their metadata: by date, by camera, even by city using offline GPS geocoding. RAW+JPEG pairs and sidecar files always travel together. Dry-run by default; nothing is ever overwritten; every executed batch can be undone.",
        options: [
          ["--to <dir>", "destination root", "current folder"],
          ['--by "<pattern>"', "folder pattern, see placeholders below", "{year}/{date}"],
          ["--copy", "copy instead of move"],
          ["-r, --recursive", "recurse into subfolders"],
          ["--apply", "execute (default is a preview)"],
          ["--undo", "revert the last executed batch under --to"],
        ],
        examples: [
          ['exifreg organize card/ --to ~/Photos --by "{year}/{date}" --apply', "the classic import layout"],
          ['exifreg organize . --by "{camera}/{date}"', "two-shooter wedding, split by body"],
          ['exifreg organize . --by "{country}/{city}"', "travel archive, fully offline"],
        ],
      },
      {
        name: "rename",
        usage: 'exifreg rename <files...> -p "<pattern>" [options]',
        summary:
          "Renames files in place from their metadata, keeping pairs and sidecars in matching names. {counter} numbers files in shooting order, which fixes the classic two-cameras-same-counter mess.",
        options: [
          ['-p, --pattern "<pattern>"', "filename pattern", "{date}_{time}_{name}"],
          ["-r, --recursive", "recurse into subfolders"],
          ["--apply", "execute (default is a preview)"],
          ["--undo <folder>", "revert the last rename in that folder"],
        ],
        examples: [
          ['exifreg rename . -p "wedding_{counter:3}" --apply', "wedding_001.ARW, _002..."],
        ],
      },
      {
        name: "ingest",
        usage: "exifreg ingest <card> --to <dir> [options]",
        summary:
          "Imports a memory card: copies into organized folders and, with --verify, checks every copy against a SHA-256 checksum before you ever consider formatting the card. Copies by default; the card keeps its files unless you pass --move.",
        options: [
          ["--to <dir>", "destination root (required)"],
          ['--by "<pattern>"', "folder pattern under --to", "{year}/{date}"],
          ["--verify", "checksum-verify every copy"],
          ["--move", "move instead of copy"],
          ["--apply", "execute (default is a preview)"],
          ["--undo", "revert the last ingest under --to"],
        ],
        examples: [
          ["exifreg ingest /Volumes/EOS_R6 --to ~/Photos --verify --apply", "the safe import"],
        ],
      },
      {
        name: "split",
        usage: "exifreg split <dir> [--apply] [--undo]",
        summary:
          "Sorts a mixed folder into Photos/, RAW/ and Videos/ subfolders. For that downloads folder where everything landed together.",
        options: [
          ["--apply", "execute (default is a preview)"],
          ["--undo", "revert the last split in this folder"],
        ],
        examples: [["exifreg split ~/Downloads/mixed --apply", "three tidy piles"]],
      },
      {
        name: "dupes",
        usage: "exifreg dupes <paths...> [options]",
        summary:
          "Finds byte-identical duplicates (size first, then SHA-256, so false positives are impossible) and reports how much space they waste. Deletion is opt-in, keeps the first of each group, and asks for confirmation. This is the one operation without an undo, so it is triple-gated.",
        options: [
          ["-r, --recursive", "recurse into subfolders"],
          ["--delete", "plan deletion of the duplicates"],
          ["--apply", "with --delete: actually delete (confirmed interactively)"],
        ],
        examples: [
          ["exifreg dupes ~/Photos -r", "report only, always safe"],
          ["exifreg dupes ~/Photos -r --delete --apply", "reclaim the space"],
        ],
      },
    ],
  },
  {
    id: "archive",
    title: "Archive",
    commands: [
      {
        name: "backup",
        usage: "exifreg backup <sources...> --to <dir> [options]",
        summary:
          "Verified, append-only backups with a SHA-256 manifest. Deletions never propagate, changed files are versioned under _versions/ instead of overwritten, every copy is atomic and checksum-verified, and --verify re-checks every byte to catch silent corruption. Read the full story on the backup page.",
        options: [
          ["--to <dir>", "backup root (required)"],
          ['--by "<pattern>"', "organized layout instead of mirroring folders"],
          ["--paranoid", "re-hash every file instead of trusting size and date"],
          ["--verify", "re-hash the whole backup against its manifest"],
          ["--status", "files, size, versions, capture span"],
          ["--apply", "execute (default is a preview)"],
        ],
        examples: [
          ["exifreg backup ~/Photos --to /Volumes/Backup --apply", "the habit worth having"],
          ["exifreg backup --verify --to /Volumes/Backup", "monthly integrity check"],
        ],
      },
      {
        name: "restore",
        usage: "exifreg restore <backup-root> [options]",
        summary:
          "Restores from a backup: everything, or a slice by capture date thanks to the manifest. Files that already exist with identical content are skipped; files that differ are conflicts and are never overwritten; a backup copy that fails its own checksum is refused rather than restored.",
        options: [
          ["--to <dir>", "restore into this folder instead of the original locations"],
          ['--taken <date>', 'only files captured then: "2026", "2026-07", "2026-07-05"'],
          ["--apply", "execute (default is a preview)"],
        ],
        examples: [
          ["exifreg restore /Volumes/Backup --apply", "put missing originals back"],
          ["exifreg restore /Volumes/Backup --taken 2026-07 --to ./recovered --apply", "one month, elsewhere"],
        ],
      },
    ],
  },
  {
    id: "publish",
    title: "Prepare & publish",
    commands: [
      {
        name: "frame",
        usage: "exifreg frame <files...> [options]",
        summary:
          'Re-renders photos inside an aesthetic colored frame with their exposure caption in Space Mono: the "shot on" portfolio look. RAW files work through their embedded previews. The output keeps the original photo\'s EXIF.',
        options: [
          ["-c, --color <name|#hex>", "frame color; list all 21 with --colors", "white"],
          ["--ratio <W:H|original>", '"1:1", "4:5", "9:16", "3:2"...', "original"],
          ["--caption <pos>", "bottom, top or none", "bottom"],
          ["--camera", "include the camera model in the caption"],
          ["--margin <pct>", "margin around the photo", "6"],
          ["--size <px|full>", '"full" keeps the photo at native resolution', "3000"],
          ["-q, --quality <1-100>", "JPEG quality of the render", "95"],
          ["-o, --out <dir>", "output folder", "next to each photo"],
          ["--colors", "list the palette with names and hex codes"],
        ],
        examples: [
          ["exifreg frame photo.ARW -c off-white --ratio 4:5", "Instagram-ready"],
          ["exifreg frame photo.jpg -c sage --caption none --size full", "just the frame, print-grade"],
        ],
      },
      {
        name: "resize",
        usage: "exifreg resize <files...> [options]",
        summary:
          'Resizes and converts into NEW files; originals are never touched and the EXIF is carried over. The standout option is --max-size: say "1mb" and a binary search finds the highest quality that fits, so you stop guessing quality numbers.',
        options: [
          ['-s, --max-size <size>', 'target file size: "1mb", "500kb"'],
          ["--long <px>", "resize the long edge"],
          ["--width / --height <px>", "fit within a box"],
          ["--percent <n>", "scale by percentage"],
          ["-f, --format <fmt>", "jpeg, png, webp, avif, tiff", "keep"],
          ["-q, --quality <1-100>", "explicit quality", "85"],
          ["-o, --out <dir>", "output folder"],
          ["--suffix <text>", "inserted before the extension", "resized"],
        ],
        examples: [
          ["exifreg resize photo.jpg --max-size 1mb", "client asked for under 1 MB"],
          ["exifreg resize *.jpg --long 2048 -f webp -o web/", "web-ready batch"],
        ],
      },
      {
        name: "contact",
        usage: "exifreg contact <paths...> [options]",
        summary:
          "Renders a contact sheet: a thumbnail grid with filename (and optional EXIF) labels, as a single JPEG or a high-resolution PDF. The classic deliverable for a client to pick selects from. The file is written next to the photos, not the terminal's folder. RAW files contribute their embedded previews.",
        options: [
          ["-c, --columns <n>", "thumbnails per row", "4"],
          ["--cell <px>", "width of each cell", "320"],
          ["-f, --format <fmt>", "jpeg or pdf (inferred from --out)", "jpeg"],
          ["--color <name|#hex>", "sheet background color", "off-white"],
          ["--no-exif", "filename labels only, no exposure line"],
          ["-o, --out <file>", "output file", "<folder>-contact next to the photos"],
          ["-r, --recursive", "recurse into subfolders"],
        ],
        examples: [
          ["exifreg contact selects/ -c 5", "sheet saved into selects/"],
          ["exifreg contact selects/ -f pdf --color charcoal", "dark PDF for print"],
          ["exifreg contact selects/ --no-exif", "just the frame numbers"],
        ],
      },
    ],
  },
  {
    id: "utility",
    title: "Utility",
    commands: [
      {
        name: "config",
        usage: "exifreg config [key] [value] [options]",
        summary:
          "Saves defaults so you stop repeating flags: your name and copyright for sign, a default backup drive, a favorite frame color. Stored in ~/.config/exifregistry/config.json. Run it with no arguments to see current settings.",
        options: [
          ["--keys", "list every settable key"],
          ["--path", "print the config file location"],
        ],
        examples: [
          ['exifreg config sign.artist "Davi Arndt"', "set your name once"],
          ['exifreg config backup.to "/Volumes/Backup"', "default backup drive"],
          ["exifreg config", "show everything you have set"],
        ],
        notes: "Keys: sign.artist, sign.copyright, backup.to, frame.color. An empty value unsets a key.",
      },
      {
        name: "history",
        usage: "exifreg history [options]",
        summary:
          "Shows the operations that changed your files, newest first: what ran, when, and how many files it touched. A quiet paper trail for a tool that edits irreplaceable work.",
        options: [
          ["-n, --limit <n>", "how many entries to show", "20"],
          ["--clear", "erase the log"],
          ["--path", "print the log file location"],
        ],
        examples: [
          ["exifreg history", "the last 20 operations"],
          ["exifreg history -n 100", "look further back"],
        ],
      },
      {
        name: "completion",
        usage: "exifreg completion <shell>",
        summary:
          "Prints a shell completion script so pressing Tab suggests commands. Supports bash, zsh and fish.",
        options: [],
        examples: [
          ['exifreg completion zsh > "${fpath[1]}/_exifreg"', "install for zsh"],
          ["exifreg completion fish > ~/.config/fish/completions/exifreg.fish", "install for fish"],
        ],
      },
      {
        name: "update",
        usage: "exifreg update",
        summary:
          "Checks npm for a newer version and tells you how to upgrade. This is the only command that uses the network, and only when you run it: everything else is 100% local.",
        options: [],
        examples: [["exifreg update", "am I on the latest?"]],
      },
      {
        name: "doctor",
        usage: "exifreg doctor",
        summary:
          "Checks that the installation is healthy: version, the bundled ExifTool responding, and how many config settings you have. Run it once after installing, or when something feels off.",
        options: [],
        examples: [["exifreg doctor", "all green in one second"]],
      },
    ],
  },
];

const esc = (s) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function commandHtml(cmd) {
  const options =
    cmd.options.length === 0
      ? ""
      : `<div class="tscroll"><table class="opts"><tr><th>Option</th><th>What it does</th><th>Default</th></tr>${cmd.options
          .map(
            ([flag, desc, def]) =>
              `<tr><td class="mono">${esc(flag)}</td><td>${esc(desc)}</td><td class="mono soft">${esc(def ?? "")}</td></tr>`,
          )
          .join("")}</table></div>`;
  const examples = cmd.examples
    .map(
      ([line, comment]) =>
        `<div><span class="p">$</span> ${esc(line)}  <span class="d"># ${esc(comment)}</span></div>`,
    )
    .join("\n");
  const notes = cmd.notes
    ? `<p class="notes">${esc(cmd.notes)}</p>`
    : "";
  return `
    <article class="cmd" id="${cmd.name}">
      <h3><span class="pre">exifreg</span> ${cmd.name}</h3>
      <div class="usage">${esc(cmd.usage)}</div>
      <p>${esc(cmd.summary)}</p>
      ${options}
      ${notes}
      <div class="term"><div class="term-body">${examples}</div></div>
    </article>`;
}

const sidebar = GROUPS.map(
  (g) =>
    `<div class="side-group"><div class="side-title">${g.title}</div>${g.commands
      .map((c) => `<a href="#${c.name}">${c.name}</a>`)
      .join("")}</div>`,
).join("");

const sections = GROUPS.map(
  (g) => `
  <section id="${g.id}">
    <h2 class="mono group-title">${g.title}</h2>
    ${g.commands.map(commandHtml).join("\n")}
  </section>`,
).join("\n");

const PLACEHOLDERS = [
  ["{year} {month} {day}", "capture date parts (from DateTimeOriginal, with sensible fallbacks)"],
  ["{date}", "2026-07-05"],
  ["{time} {hour} {minute} {second}", "capture time parts"],
  ["{camera}", "camera model, e.g. Sony A7 IV"],
  ["{lens}", "lens model"],
  ["{type}", "Photos, RAW or Videos"],
  ["{name} {ext}", "original file name / extension"],
  ["{city} {region} {country}", "from GPS, resolved offline"],
  ["{counter} {counter:4}", "sequence number in shooting order, optionally padded"],
];

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Documentation · exifregistry</title>
<meta name="description" content="Full reference for every exifregistry command: what it does, when to use it, every option and real examples. The photographer's metadata toolkit, documented.">
<link rel="canonical" href="https://exifregistry.com/docs/">
<meta property="og:type" content="website">
<meta property="og:url" content="https://exifregistry.com/docs/">
<meta property="og:title" content="Documentation · exifregistry">
<meta property="og:description" content="Every command, every option, real examples. The photographer's metadata toolkit, documented.">
<meta property="og:image" content="https://exifregistry.com/og.png">
<meta name="theme-color" media="(prefers-color-scheme: light)" content="#FAF4EC">
<meta name="theme-color" media="(prefers-color-scheme: dark)" content="#2A2320">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/favicon-32.png" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600&family=Space+Mono:wght@400;700&display=swap" rel="stylesheet">
<style>
  *{box-sizing:border-box}
  html{-webkit-text-size-adjust:100%;scroll-behavior:smooth;scroll-padding-top:80px}
  body{margin:0}
  :root{
    --bg:#FAF4EC; --surface:#FFFFFF; --surface-2:#F6F1E7;
    --border:#E7DDCD; --border-strong:#D7CCB9;
    --fg:#2E2E2E; --fg-2:#5A5149; --fg-muted:#776D62;
    --accent:#C4704F; --accent-strong:#A85638; --link:#A85638;
    --term-bg:#241C18; --term-fg:#EDE4D6; --term-dim:#A9998A;
    --term-green:#9FB37A; --term-prompt:#DD9273; --term-border:#3A2E27;
    --chrome:rgba(250,244,236,.8);
    --shadow:0 1px 2px rgba(46,34,26,.05); --shadow-float:0 8px 24px rgba(46,34,26,.10);
    --ease:cubic-bezier(.22,1,.36,1);
  }
  :root[data-theme="dark"]{
    --bg:#2A2320; --surface:#332B27; --surface-2:#3A312C;
    --border:#43392F; --border-strong:#55483B;
    --fg:#F3EADC; --fg-2:#CFC4B4; --fg-muted:#A39684;
    --accent:#D08869; --accent-strong:#E0A184; --link:#E0A184;
    --chrome:rgba(42,35,32,.8);
    --shadow:none; --shadow-float:0 8px 24px rgba(0,0,0,.28);
  }
  body{background:var(--bg);color:var(--fg);font-family:'IBM Plex Sans',ui-sans-serif,system-ui,sans-serif;line-height:1.55;-webkit-font-smoothing:antialiased;transition:background-color .2s ease,color .2s ease}
  a{color:var(--link);text-decoration:none;transition:color .15s var(--ease)}
  a:hover{color:var(--accent-strong)}
  ::selection{background:var(--accent);color:#fff}
  :focus-visible{outline:2px solid var(--accent);outline-offset:2px}
  strong{font-weight:500;color:var(--fg)}
  .mono{font-family:'Space Mono',ui-monospace,monospace}

  /* header (shared across pages) */
  .site-header{position:sticky;top:0;z-index:50;backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);background:var(--chrome);border-bottom:1px solid var(--border)}
  .nav{max-width:1120px;margin:0 auto;padding:12px 24px;display:flex;align-items:center;gap:24px}
  .brand{display:flex;align-items:center;gap:8px;color:var(--fg);white-space:nowrap;flex-shrink:0}
  .brand:hover{color:var(--fg)}
  .brand-name{font-family:'Space Mono',ui-monospace,monospace;font-weight:700;font-size:17px}
  .brand-page{font-family:'Space Mono',ui-monospace,monospace;font-size:13px;color:var(--fg-muted);margin-left:4px}
  .nav-links{display:flex;align-items:center;gap:24px;margin-left:auto}
  .nav-links a{font-size:14px;color:var(--fg-2)}
  .nav-links a:hover,.nav-links a[aria-current]{color:var(--fg)}
  .nav-actions{display:flex;align-items:center;gap:8px}
  .btn-quiet{display:inline-flex;align-items:center;justify-content:center;gap:8px;height:36px;min-width:36px;padding:0 12px;border-radius:8px;border:1px solid var(--border-strong);background:var(--surface);color:var(--fg);font:500 13px/1 'IBM Plex Sans',ui-sans-serif,system-ui,sans-serif;white-space:nowrap;cursor:pointer;transition:border-color .15s var(--ease)}
  .btn-quiet:hover{border-color:var(--fg-muted);color:var(--fg)}
  .btn-icon{width:36px;padding:0}
  .i{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round;flex-shrink:0}
  .i-sun{display:none}
  [data-theme="dark"] .i-sun{display:block}
  [data-theme="dark"] .i-moon{display:none}
  .menu{display:none;position:relative}
  .menu summary{list-style:none}
  .menu summary::-webkit-details-marker{display:none}
  .menu-panel{position:absolute;right:0;top:44px;min-width:208px;padding:8px;display:grid;gap:2px;border:1px solid var(--border);border-radius:12px;background:var(--surface);box-shadow:var(--shadow-float);animation:menu-in .18s var(--ease)}
  .menu-panel a{display:flex;align-items:center;height:36px;padding:0 12px;border-radius:4px;font-size:14px;color:var(--fg-2)}
  .menu-panel a:hover{background:var(--surface-2);color:var(--fg)}
  @keyframes menu-in{from{opacity:0;transform:translateY(-4px)}}
  @media (max-width:900px){ .nav-links{display:none} .menu{display:block} .nav-actions{margin-left:auto} .bmc .bmc-label{display:none} .bmc{width:36px;padding:0} }
  @media (max-width:560px){ .nav{padding:12px 16px;gap:12px} .brand-page{display:none} }
  @media (max-width:374px){ .bmc{display:none} }

  /* page */
  .layout{max-width:1180px;margin:0 auto;padding:40px 24px;display:grid;grid-template-columns:210px minmax(0,1fr);gap:44px;align-items:start}
  aside{position:sticky;top:80px;font-size:13px}
  .side-group{margin-bottom:24px}
  .side-title{font-size:13px;font-weight:500;color:var(--fg-muted);margin:0 0 4px}
  aside a{display:block;margin-left:-8px;padding:6px 8px;border-radius:6px;font-family:'Space Mono',ui-monospace,monospace;font-size:13px;line-height:20px;color:var(--fg-2);transition:background-color .15s var(--ease),color .15s var(--ease)}
  aside a:hover{background:var(--surface-2);color:var(--fg)}
  h1{font-family:'Space Mono',ui-monospace,monospace;font-weight:400;font-size:clamp(32px,4vw,40px);line-height:1.1;letter-spacing:-.02em;margin:0 0 16px}
  .intro{font-size:16px;color:var(--fg-2);max-width:62ch;margin:0}
  .group-title{font-family:'Space Mono',ui-monospace,monospace;font-weight:400;font-size:clamp(22px,2.6vw,28px);line-height:1.2;letter-spacing:-.01em;margin:64px 0 8px;padding-top:24px;border-top:1px solid var(--border)}
  .cmd,.conv{border:1px solid var(--border);border-radius:16px;background:var(--surface);padding:24px;box-shadow:var(--shadow);margin-top:20px}
  .cmd h3{margin:0 0 12px;font-family:'Space Mono',ui-monospace,monospace;font-size:18px;font-weight:400}
  .cmd h3 .pre{color:var(--fg-muted)}
  .usage{font-family:'Space Mono',ui-monospace,monospace;font-size:13px;color:var(--fg-2);background:var(--surface-2);border:1px solid var(--border);border-radius:8px;padding:8px 12px;margin-bottom:12px;overflow-x:auto;white-space:nowrap}
  .cmd p{font-size:15px;color:var(--fg-2);margin:0 0 16px}
  .notes{font-size:14px;color:var(--fg-muted)}
  table.opts{width:100%;border-collapse:collapse;font-size:14px;margin:0 0 16px}
  table.opts th{font-size:13px;font-weight:500;color:var(--fg-muted);text-align:left;padding:8px 12px;border-bottom:1px solid var(--border)}
  table.opts td{padding:8px 12px;border-bottom:1px solid var(--border);vertical-align:top}
  table.opts td.mono{font-size:13px;white-space:nowrap}
  table.opts td.soft{color:var(--fg-muted)}
  .tscroll{max-width:100%;overflow-x:auto}
  .term{background:var(--term-bg);border:1px solid var(--term-border);border-radius:8px;overflow:hidden}
  .term-body{padding:12px 16px;font-family:'Space Mono',ui-monospace,monospace;font-size:13px;line-height:1.7;color:var(--term-fg);overflow-x:auto}
  .term-body div{white-space:pre}
  .p{color:var(--term-prompt)} .d{color:var(--term-dim)}
  .conv h3{margin:0 0 8px;font-size:16px;font-weight:500}
  .conv p, .conv li{font-size:15px;color:var(--fg-2)}
  .conv code{font-family:'Space Mono',ui-monospace,monospace;font-size:13px}
  .end{margin-top:48px;font-size:14px;color:var(--fg-muted)}
  .footer{border-top:1px solid var(--border);margin-top:40px;padding:32px 0;display:flex;flex-wrap:wrap;gap:24px;align-items:center;justify-content:space-between}
  .footer-links{display:flex;gap:24px;font-size:14px;color:var(--fg-2);flex-wrap:wrap}
  @media (max-width:900px){
    .layout{grid-template-columns:minmax(0,1fr)}
    aside{position:static;display:flex;flex-wrap:wrap;gap:4px 16px;border:1px solid var(--border);border-radius:12px;padding:16px;background:var(--surface)}
    .side-group{margin:0}
    aside a{margin-left:0;padding:4px 0}
    aside a:hover{background:none}
  }
  /* Desktop: header fixed on top, sidebar and content scroll independently. */
  @media (min-width:901px){
    body{height:100vh;height:100dvh;display:flex;flex-direction:column;overflow:hidden}
    .site-header{flex-shrink:0}
    .layout{--g:max(24px,calc((100vw - 1132px) / 2));flex:1;min-height:0;max-width:none;margin:0;padding:0;gap:0;grid-template-columns:calc(var(--g) + 232px) minmax(0,1fr);align-items:stretch}
    aside{position:static;overflow-y:auto;overscroll-behavior:contain;padding:40px 24px 40px var(--g);border-right:1px solid var(--border)}
    main{overflow-y:auto;overscroll-behavior:contain;scroll-behavior:smooth;scroll-padding-top:24px;padding:40px var(--g) 0 24px}
  }
  @media (max-width:560px){
    .layout{padding:32px 16px}
    .cmd,.conv{padding:20px 16px}
    table.opts td.mono{white-space:normal;word-break:break-word}
    .usage{white-space:normal;word-break:break-word}
  }
  @media (prefers-reduced-motion:reduce){ .menu-panel{animation:none} }
</style>
</head>
<body>

<header class="site-header">
  <nav class="nav" aria-label="Main">
    <a href="/" class="brand">
      <svg viewBox="0 0 32 32" width="26" height="26" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="square"><path d="M4 10V4H10"/><path d="M22 4H28V10"/><path d="M28 22V28H22"/><path d="M10 28H4V22"/></g><rect x="12" y="12" width="8" height="8" rx="1.5" fill="var(--accent)"/></svg>
      <span class="brand-name">exifregistry</span>
      <span class="brand-page">/docs</span>
    </a>
    <div class="nav-links">
      <a href="/">Home</a>
      <a href="/install/">Install</a>
      <a href="/backup/">Backups</a>
      <a href="https://github.com/daviarndt/exifregistry">GitHub</a>
    </div>
    <div class="nav-actions">
      <a href="https://buymeacoffee.com/daviarndtx" class="btn-quiet bmc" aria-label="Buy me a coffee"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M10 2v2"/><path d="M14 2v2"/><path d="M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1"/><path d="M6 2v2"/></svg><span class="bmc-label">Buy me a coffee</span></a>
      <details class="menu">
        <summary class="btn-quiet btn-icon" aria-label="Menu"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16"/><path d="M4 12h16"/><path d="M4 18h16"/></svg></summary>
        <div class="menu-panel">
          <a href="/">Home</a>
          <a href="/install/">Install</a>
          <a href="/backup/">Backups</a>
          <a href="https://github.com/daviarndt/exifregistry">GitHub</a>
          <a href="https://buymeacoffee.com/daviarndtx">Buy me a coffee</a>
        </div>
      </details>
      <button id="themeToggle" class="btn-quiet btn-icon" aria-label="Toggle color theme"><svg class="i i-moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg><svg class="i i-sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg></button>
    </div>
  </nav>
</header>

<div class="layout">
  <aside>
    ${sidebar}
    <div class="side-group"><div class="side-title">Reference</div><a href="#conventions">conventions</a><a href="#placeholders">placeholders</a></div>
  </aside>

  <main>
    <h1>Documentation</h1>
    <p class="intro">Every command, every option, and when to reach for each one. Install with <span class="mono" style="font-size:14px">npm install -g exifregistry</span>, run bare <span class="mono" style="font-size:14px">exifreg</span> for the interactive guided mode, or use the commands below directly.</p>

    <div class="conv" id="conventions">
      <h3>Conventions that hold everywhere</h3>
      <ul style="margin:0;padding-left:20px;display:grid;gap:6px">
        <li><strong>Previews first.</strong> Every file operation prints its full plan and only executes with <code>--apply</code>.</li>
        <li><strong>Backups by default.</strong> Every metadata edit keeps the untouched original (suffix <code>_original</code>); revert with <code>undo</code>. Opt out per command with <code>--no-backup</code>.</li>
        <li><strong>Nothing is overwritten.</strong> Name collisions get numeric suffixes, always.</li>
        <li><strong>Pairs stay together.</strong> RAW+JPEG twins and .xmp/.aae sidecars move, rename and back up as one unit.</li>
        <li><strong>Pixels are never touched.</strong> Metadata edits rewrite metadata segments only; frame and resize write new files.</li>
        <li><strong>100% local.</strong> No network calls, ever. Even GPS-to-city and GPS-to-timezone lookups use bundled databases.</li>
      </ul>
    </div>

    <div class="conv" id="placeholders">
      <h3>Pattern placeholders (organize, rename, ingest, backup --by)</h3>
      <div class="tscroll"><table class="opts"><tr><th>Placeholder</th><th>Meaning</th></tr>
      ${PLACEHOLDERS.map(([k, v]) => `<tr><td class="mono">${esc(k)}</td><td>${esc(v)}</td></tr>`).join("")}
      </table></div>
    </div>

    ${sections}

    <p class="end">Something missing or wrong? <a href="https://github.com/daviarndt/exifregistry/issues">Open an issue</a>. Docs generated from the same reference the tool ships with.</p>
    <footer class="footer">
      <span class="mono" style="font-weight:700;font-size:15px">exif<span style="color:var(--accent)">registry</span></span>
      <div class="footer-links">
        <a href="https://github.com/daviarndt/exifregistry">GitHub</a>
        <a href="https://www.npmjs.com/package/exifregistry">npm</a>
        <a href="https://buymeacoffee.com/daviarndtx">Buy me a coffee</a>
        <span>MIT License</span>
      </div>
    </footer>
  </main>
</div>

<script>
(function () {
  var root = document.documentElement;
  var stored = null;
  try { stored = localStorage.getItem("exifreg-theme"); } catch (e) {}
  var theme = stored || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  root.setAttribute("data-theme", theme);
  document.getElementById("themeToggle").addEventListener("click", function () {
    theme = theme === "dark" ? "light" : "dark";
    try { localStorage.setItem("exifreg-theme", theme); } catch (e) {}
    root.setAttribute("data-theme", theme);
  });
  document.addEventListener("click", function (e) {
    document.querySelectorAll("details.menu[open]").forEach(function (d) {
      if (!d.contains(e.target) || e.target.closest("a")) d.open = false;
    });
  });
})();
</script>
</body>
</html>
`;

mkdirSync("public/docs", { recursive: true });
writeFileSync("public/docs/index.html", html);
const count = GROUPS.reduce((n, g) => n + g.commands.length, 0);
console.log(`docs built: ${count} commands documented`);
