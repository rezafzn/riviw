import type { TypstSnippet } from '@myriaddreamin/typst.ts/contrib/all-in-one-lite';

let snippetPromise: Promise<TypstSnippet> | null = null;

async function getTypst(): Promise<TypstSnippet> {
  if (!snippetPromise) {
    snippetPromise = (async () => {
      const [{ $typst }, compilerWasm, rendererWasm] = await Promise.all([
        import('@myriaddreamin/typst.ts/contrib/all-in-one-lite'),
        import('@myriaddreamin/typst-ts-web-compiler/pkg/typst_ts_web_compiler_bg.wasm?url'),
        import('@myriaddreamin/typst-ts-renderer/pkg/typst_ts_renderer_bg.wasm?url'),
      ]);
      $typst.setCompilerInitOptions({
        getModule: () => compilerWasm.default,
      });
      $typst.setRendererInitOptions({
        getModule: () => rendererWasm.default,
      });
      return $typst;
    })();
  }
  return snippetPromise;
}

export async function compileTypstToSvg(mainContent: string, bibtexContent?: string): Promise<string> {
  const typst = await getTypst();
  if (bibtexContent !== undefined) {
    await typst.addSource('/references.bib', bibtexContent);
  }
  return typst.svg({ mainContent });
}

export async function compileTypstToPdf(mainContent: string, bibtexContent?: string): Promise<Uint8Array | undefined> {
  const typst = await getTypst();
  if (bibtexContent !== undefined) {
    await typst.addSource('/references.bib', bibtexContent);
  }
  return typst.pdf({ mainContent });
}
