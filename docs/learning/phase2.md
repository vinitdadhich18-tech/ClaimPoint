# What I Learned in Phase 2

## Key Concepts in Plain Language
1. **Design Tokens as CSS Variables (`frontend/src/styles/index.css`)**
   Storing colours and fonts in `:root` CSS variables keeps the entire UI consistent and makes theme adjustments easy without hunting through components.
2. **Self-Hosted Fonts (`@fontsource/fraunces`, `@fontsource/instrument-sans`)**
   Bundling fonts locally instead of calling Google Fonts improves privacy, works offline, and avoids layout shift.
3. **Accessible Status Badges (`frontend/src/components/ui/StatusBadge.jsx`)**
   Status is never communicated by colour alone—every status pairs a Lucide icon, a clear text label, and a colour.
4. **Safe Local Drafts (`frontend/src/pages/ReportFormPage.jsx`)**
   Form drafts are saved in `localStorage` for convenience, while `privateDetails` is explicitly excluded so sensitive identifying marks are never persisted in the browser.
5. **Production Mock Guard (`frontend/vite.config.js`)**
   Vite's `command === 'build'` check throws an error if `VITE_USE_MOCKS=true`, preventing mock data from ever shipping to production.

## Something to Demonstrate to Faculty
Open `/dev/styleguide` in development mode to show all UI components, then open `/listings` and filter by keyword/category/location to show URL-synced state.
