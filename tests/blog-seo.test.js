import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const ler = (caminho) => readFileSync(new URL(`../${caminho}`, import.meta.url), "utf8");
const posts = readdirSync(new URL("../blog/", import.meta.url))
  .filter((nome) => nome.endsWith(".html") && nome !== "index.html")
  .map((nome) => nome.replace(/\.html$/, ""));

test("blog tem pelo menos os 6 textos publicados", () => {
  assert.ok(posts.length >= 6, posts.join(", "));
});

test("cada post tem title, description, canonical, OG e JSON-LD válido", () => {
  for (const slug of posts) {
    const html = ler(`blog/${slug}.html`);
    const url = `https://linde-guia.vercel.app/blog/${slug}`;
    assert.match(html, /<title>[^<]*Treze Tílias[^<]*<\/title>/, slug);
    assert.match(html, /<meta name="description" content="[^"]{50,}"/, slug);
    assert.ok(html.includes(`<link rel="canonical" href="${url}" />`), slug);
    for (const prop of ["og:type", "og:title", "og:description", "og:url", "og:image"]) {
      assert.ok(html.includes(`property="${prop}"`), `${slug} sem ${prop}`);
    }
    assert.ok(html.includes(`property="og:url" content="${url}"`), slug);
    const bruto = html.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)[1];
    const dados = JSON.parse(bruto);
    assert.equal(dados["@type"], "BlogPosting", slug);
    assert.equal(dados.mainEntityOfPage, url, slug);
    assert.match(dados.datePublished, /^\d{4}-\d{2}-\d{2}$/, slug);
    assert.ok(html.includes('href="/roteiro"'), `${slug} sem botão para o roteiro`);
  }
});

test("cada post está no sitemap e linkado no índice do blog", () => {
  const sitemap = ler("sitemap.xml");
  const indice = ler("blog/index.html");
  for (const slug of posts) {
    assert.ok(sitemap.includes(`<loc>https://linde-guia.vercel.app/blog/${slug}</loc>`), `${slug} fora do sitemap`);
    assert.ok(indice.includes(`href="/blog/${slug}"`), `${slug} fora do blog/index.html`);
  }
});
