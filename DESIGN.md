# Design

An interactive research publication, light only. The standard is https://amirsmati.vercel.app/research; values below were read from that page. Tokens are in `app/globals.css`.

## Colour
| Token | Value | Use |
|---|---|---|
| `--background` | `#f0f2f1` | Paper: the page and sidebar |
| `--card` | `#fafbfa` | Figures, graph boxes, every other band |
| `--secondary` | `#e3e7e5` | Secondary buttons, marked branch |
| `--border` | `#cfd5d2` | Rules between bands and table rows |
| `--input` | `#7d8783` | Control borders, arrows still ahead |
| `--muted-foreground` | `#535c59` | Secondary text |
| `--foreground` | `#1a1d1e` | Text, finished arrows |
| `--primary` | `#476600` | Olive: progress, the current page and the Play button. Nothing else |

## Type
- Host Grotesk for headings and text. Headings are medium weight with tight tracking. Body is 17px on 1.6.
- Martian Mono at 75% width, 13px (`mono` utility), for navigation, labels, step names and metadata.

## Status squares
The square is the site's one repeated mark. It appears in the step track, on graph boxes and in the branch picker.
- **Filled olive:** now.
- **Olive outline:** done.
- **Grey outline:** still ahead.

The current box also has a thicker border, so state never relies on colour alone.

## 3D view
The graph opens in 3D. A switch in its header shows the flat version, and the choice is remembered.
- Each role is one object everywhere: sheet (input/output), stacked layers (model), discs (storage), lens over tiles (retrieval), diamond (decision), gear (processing). The flat view's icons match them.
- The object of the current step moves the way it works, for about four seconds, then rests. Nothing else moves by itself except the one settling move on load.
- Text, arrows and buttons stay HTML. Flat layers follow the camera, so labels lie on the slabs and still work by keyboard.
- Objects use ink, greys and white. Olive only means "now".
- The view turns 28 degrees each way, by drag or by buttons. On touch, a vertical swipe scrolls the page.
- Without WebGL, the flat view is shown with a short note.

## Algorithm panel
Clicking a box opens a panel on the right (full width on phones) with that box's algorithm.
- Order: what goes in, happens and comes out; the code; a tiny example with its output; what the snippet leaves out.
- Each explanation sits directly above the lines it explains. Line numbers run on through the whole snippet.
- Code is one colour. Keywords are heavier, strings and comments quieter.

## Roles
Node types differ by word, icon and grey tag: outlined (input/output), black (model), dark grey (storage), bordered grey (retrieval), dashed (decision), plain grey (processing).

## Layout
- Pages are full-width bands divided by 1px rules, with one shared gutter (`band` utility).
- Order: title, step track and graph, controls, explanation, trade-offs, reference.
- Facts are set as ruled tables with a mono label on the left.
- Square corners. No gradients or nested cards. The only shadows are the ones objects cast in the 3D view.
- Phones turn the graph top to bottom, hide step names in the track and drop the output line from boxes.

## Motion
On a step forward, a small square travels the arrow and the next box lights up (520 ms). During Play, the line to the next step fills. Both are off for reduced motion.

## Cinematic view

The third graph view. The text is the show: Sam's question, the passages and the
answer are solid word blocks, and each step happens to them.

- One step, one shot. Only the text that step works on is on stage. The step's
  name and explanation sit below it as captions, so nothing needs scrolling for.
- One day. Each shot has a `sky`: dusk for the question, night for searching, lamp for
  sorting and checking, abroad for the web, forge for the model, dawn for the answer.
  The dark skies end in one light one, so the answer is the brightest moment.
- A sky sets every colour: step track, stage, captions and controls. The values live in
  `app/globals.css` under `.cinema[data-sky]`. The WebGL stage reads them from there, so
  page and stage change together. The sidebar and the rest of the page stay as they are.
- Words are painted blocks with ink lettering. Marigold is the question, jade is Sam's
  files, coral is the web, cream is the answer, pale blue is an instruction or verdict.
  A dropped word loses its paint and is struck out. Labels say the same in words.
- Motion shows cause. A word that stays keeps its block and travels. New text grows
  out of the text it came from. The answer leaves the model one word at a time.
- Contour hills rise under text that is close in meaning. They are illustrative,
  as are the vector bars. Neither shows real numbers.
- Everything is still about five seconds after a step, and no frames are drawn after
  that. With reduced motion, each shot appears at once.
- Without WebGL the page falls back to the flat view.

Code: `components/graph-film.tsx` and `components/film/`. Shots: `content/film/`.
