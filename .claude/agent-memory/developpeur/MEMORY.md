# Mémoire developpeur (Matriochka)

- Three 0.186 : `PCFSoftShadowMap` supprimé ; utiliser `PCFShadowMap` + `light.shadow.radius`.
- Outil Write : paramètre `file_path` (pas `path`) ; Write fonctionne avec accents, pas de heredoc.
- Playwright MCP n'écrit les captures que dans le dossier du projet (`.playwright-mcp/`, ignoré par git).
- Serveur Vite lancé en arrière-plan : le fermer à la fin (netstat -ano pour le PID, taskkill //PID n //F).
- `npx prettier --check .` échoue sur les .md du kit (.claude/, CLAUDE.md, docs/) : pas des fichiers de code, ne pas les reformater sans accord.
- Méthode qui a marché : `git rm` par liste explicite, puis réécrire les fichiers gardés ; `npm install --package-lock-only` après renommage du paquet.
