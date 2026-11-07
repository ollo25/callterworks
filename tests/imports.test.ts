import { describe, expect, it } from 'vitest';

// Node exécute le simulateur sans résolution d'extension : tout import relatif doit finir par '.ts'.
// import.meta.glob (Vite) lit les sources sans dépendance à @types/node.
const sources: Record<string, string> = {
  ...import.meta.glob<string>('../src/**/*.ts', { query: '?raw', import: 'default', eager: true }),
  ...import.meta.glob<string>('./**/*.ts', { query: '?raw', import: 'default', eager: true }),
};

const RELATIVE_IMPORT = /(?:\bfrom|\bimport)\s*\(?\s*['"](\.{1,2}\/[^'"]+)['"]/g;

// Exception CSS à la règle 11 : une feuille de style importée sans `from` (import './hud.css') n'est pas du TypeScript.
// Le motif voit ces imports sans `from` ; seuls les fichiers .css peuvent se passer de '.ts'.
const CSS_EXCEPTION = /\.css$/;

describe('imports relatifs', () => {
  it('trouve les fichiers de src/ et tests/', () => {
    const files = Object.keys(sources);
    expect(files.some((f) => f.includes('/src/core/'))).toBe(true);
    // import.meta.glob exclut le fichier qui l'appelle : ce test ne s'analyse pas lui-même.
    expect(files.some((f) => f.endsWith('numbers.test.ts'))).toBe(true);
  });

  it('le motif repère un import sans extension', () => {
    // Guillemets construits à part pour que ce fichier ne contienne pas lui-même ces imports.
    const q = "'";
    const sample = `import { a } from ${q}./a${q};\nimport type { B } from ${q}../b.ts${q};\nconst c = import(${q}./c${q});`;
    const found = [...sample.matchAll(RELATIVE_IMPORT)].map((m) => m[1]);
    expect(found).toEqual(['./a', '../b.ts', './c']);
  });

  it("le motif voit un import sans 'from' (feuille de style) ; seule l'extension .css est permise sans .ts", () => {
    const q = "'";
    const sample = `import ${q}./hud.css${q};\nimport ${q}./side.ts${q};\nimport ${q}./autre${q};`;
    const found = [...sample.matchAll(RELATIVE_IMPORT)].map((m) => m[1]!);
    expect(found).toEqual(['./hud.css', './side.ts', './autre']);
    const refused = found.filter((p) => !p.endsWith('.ts') && !CSS_EXCEPTION.test(p));
    expect(refused).toEqual(['./autre']);
  });

  it("se terminent tous par '.ts'", () => {
    const bad: string[] = [];
    for (const [file, text] of Object.entries(sources)) {
      for (const m of text.matchAll(RELATIVE_IMPORT)) {
        const path = m[1]!;
        if (!path.endsWith('.ts') && !CSS_EXCEPTION.test(path)) bad.push(`${file} : ${path}`);
      }
    }
    expect(bad).toEqual([]);
  });
});
