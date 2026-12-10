# Design System Rule

Before editing or creating any HTML, CSS, SVG, or `<canvas>` visualization code in this repository, **always read and follow [DESIGN.md](../../DESIGN.md)**.

Key enforcement rules:
1. **Classic Reddit Data Story identity:** Use the classic `#CEE3F8` sky header + flush white chapter tabs, clean single-column `#FFFFFF` reading flow (`Libre Franklin` + `Georgia` + `IBM Plex Mono`), and `#EFF7FF` / `#5F99CF` framed exhibits.
2. **Strict voice separation:** Classic Reddit post lists (rank, `▲`/`▼` vote-ratio column, flair, link-blue title) are **exclusively for real archival Reddit posts** from the SNAP dataset. Never put author explanations or methodology notes inside fake Reddit comments or posts.
3. **Strictly obey the "Never Do" list** in `DESIGN.md`: no `#F5F2EB` AI-editorial beige or `Instrument Serif`, no two-tone colored hero title, no blue-slate dark mode, no glassmorphism, no inline pill confetti around `r/subreddit`, and no cluttered 2-column forum sidebar.
4. **Canvas craft:** Read colors from `:root` CSS tokens; render borderless on `--bg-tint` (`#f7f9fc`) with `4px` background halos behind `r/...` labels and directional Orangered arrowheads on conflict edges.
