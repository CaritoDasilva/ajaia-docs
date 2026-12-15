# STORY_E: toast notifications, prototype
- OWNS: public/prototype/** (nothing else)
- Goal: show the toast design in the static prototype before it goes into the app.

## Toast contract (STORY_F implements the same)
- Position: bottom centre, 24px from the edge; 12px side margin on narrow screens. Max width 420px. Newest at the bottom, 8px apart.
- Box: white, 1px #e6ebf4 border, 12px radius, shadow 0 12px 32px rgba(11,18,38,.14), 4px left accent bar (success #157347, error #b42318), an icon, plain-language text, a 44px close button labelled "Dismiss".
- Success leaves after 4 s. Error stays until dismissed.
- Messages: success "Document saved", "File imported", "Access given to Bruno", "Access removed for Bruno". Error "Could not save. Check your connection and try again.", "Only .txt, .md and .docx files can be imported".

## Atomic tasks
- E1 editor.html: the header gets a primary "Save" button (navy) before "Share", and "Share" becomes secondary (white, #dfe5f0 border). Clicking Save shows the success toast.
- E2 new toasts.html: one page showing a success and an error toast, with two buttons to trigger each. Same top banner as the other pages; add a "Toasts" link to the banner in all pages.
- E3 index.html: an example error toast is reachable by clicking the upload control.

## Rules
Inline styles and a small inline script, as the other pages do. No dependencies. Do not commit, push or run git. Report only what you ran.
