import { test } from "node:test";
import assert from "node:assert/strict";

import { filtrarComImagemCarregada } from "../js/core/anuncios-utils.js";

const carregarFake = async (url) => !url.includes("quebrada");

test("patrocinador com imagem quebrada é pulado, ordem dos válidos fica", async () => {
  const itens = [
    { nome: "Sabor", imagemBannerUrl: "/banners/quebrada.jpg" },
    { nome: "Padaria", imagemBannerUrl: "/banners/2.jpg" },
    { nome: "Modo", imagemBannerUrl: "/banners/1.jpg" },
  ];
  const validos = await filtrarComImagemCarregada(itens, carregarFake);
  assert.deepEqual(validos.map((i) => i.nome), ["Padaria", "Modo"]);
});

test("se nenhuma imagem carrega, lista fica vazia (banner oculto)", async () => {
  const itens = [{ nome: "Sabor", imagemBannerUrl: "/banners/quebrada.jpg" }];
  assert.deepEqual(await filtrarComImagemCarregada(itens, carregarFake), []);
});

test("sem URL ou com rejeição do carregador, item é pulado sem travar", async () => {
  const itens = [
    { nome: "Sem imagem" },
    { nome: "Erro", imagemBannerUrl: "/banners/erro.jpg" },
    { nome: "Ok", imagemBannerUrl: "/banners/1.jpg" },
  ];
  const carregar = async (url) => {
    if (url.includes("erro")) throw new Error("rede");
    return true;
  };
  const validos = await filtrarComImagemCarregada(itens, carregar);
  assert.deepEqual(validos.map((i) => i.nome), ["Ok"]);
  assert.deepEqual(await filtrarComImagemCarregada(null, carregar), []);
});
