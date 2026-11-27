# CodeArena (Phase 1)

1. `npm install` then `npm start`, open http://localhost:3000
2. Judge: `$env:JUDGE0_KEY="your_key"` (RapidAPI) or `$env:JUDGE0_URL="http://your-server:2358"` (self-hosted)
3. The FIRST account you sign up becomes the administrator.
4. Admin: tick taught topics under Curriculum, manage questions under Questions.
5. If you upgrade from the first prototype, delete `data.db` once (the database layout changed).
Points: Easy 10, Intermediate 15, Hard 20, Extreme 30 (each question counts once).

## Bulk import
Questions tab > Download template, fill it in (JSON list), then Import file. Existing titles are skipped.
