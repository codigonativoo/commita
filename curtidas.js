Object.assign(icones, {
  dots: "M5 12h.01M12 12h.01M19 12h.01",
  trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13",
  flag: "M5 21V4h13l-3 5 3 5H5",
  ban: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM6 6l12 12"
});
const abertos = new Set();
const irPerfil = nome => location.href = "perfil.html?u=" + encodeURIComponent(nome);

function botao(icone, rotulo, acao, classe = "") {
  const b = criar("button", classe, rotulo);
  b.insertAdjacentHTML("afterbegin", svg(icone));
  b.onclick = acao;
  return b;
}
// transforma @nome em link para o perfil
function comMencoes(tag, texto) {
  const el = criar(tag, "");
  texto.split(/(@[\w.+-]*\w)/).forEach((parte, i) => {
    if (i % 2 === 0) return el.append(parte);
    const a = criar("a", "", parte);
    a.href = "perfil.html?u=" + encodeURIComponent(parte.slice(1));
    el.append(a);
  });
  return el;
}

function menuPost(p, eu) {
  const area = criar("div", "");
  area.style.position = "relative";
  const menu = criar("div", "card");
  menu.style.cssText = "position:absolute;right:0;top:32px;z-index:5;width:200px;padding:6px";
  menu.hidden = true;
  const item = (icone, rotulo, acao) => {
    const b = botao(icone, rotulo, () => { menu.hidden = true; acao(); }, "item");
    b.style.padding = "10px";
    menu.append(b);
  };
  item("share", "Enviar", () => avisar("Envio de posts chega com as mensagens."));
  if (p.perfis.id === eu) {
    item("trash", "Apagar", async () => {
      if (!confirm("Apagar este post?")) return;
      const { error } = await cliente.from("posts").delete().eq("id", p.id);
      if (error) return avisar(error.message);
      carregar();
    });
  } else {
    item("flag", "Denunciar", async () => {
      const motivo = prompt("Por que você quer denunciar?");
      if (!motivo) return;
      const { error } = await cliente.from("denuncias").insert({ post_id: p.id, motivo });
      avisar(error ? error.message : "Denúncia enviada.");
    });
    item("ban", "Bloquear autor", async () => {
      if (!confirm("Bloquear essa pessoa?")) return;
      const { error } = await cliente.from("bloqueios").insert({ alvo: p.perfis.id });
      if (error) return avisar(error.message);
      carregar();
    });
  }
  const abrir = botao("dots", "", () => menu.hidden = !menu.hidden);
  abrir.ariaLabel = "Opções do post";
  area.append(abrir, menu);
  return area;
}

carregar = async function () {
  const { data: s } = await cliente.auth.getSession();
  if (!s.session) return;
  const eu = s.session.user.id;
  const { data, error } = await cliente.from("posts")
    .select("id, texto, codigo, criado_em, perfis!posts_autor_id_fkey(id, nome_usuario), curtidas(autor_id), comentarios(id, texto, perfis!comentarios_autor_id_fkey(nome_usuario))")
    .order("criado_em", { ascending: false })
    .order("id", { referencedTable: "comentarios" })
    .limit(50);
  if (error) return avisar(error.message);
  const seg = await cliente.from("seguidores").select("seguido").eq("seguidor", eu);
  const sigo = new Set((seg.data || []).map(x => x.seguido));
  const contagem = {};
  $("lista").replaceChildren(...data.map(p => {
    const nome = p.perfis.nome_usuario;
    (p.texto || "").match(/#[\p{L}\d_]+/gu)?.forEach(t => contagem[t] = (contagem[t] || 0) + 1);
    const post = criar("article", "card post"), topo = criar("div", "linha"), quem = criar("div", "quem");
    quem.append(criar("strong", "", nome), criar("small", "", tempo(p.criado_em) + " · Público"));
    const foto = avatar(nome);
    foto.style.cursor = quem.style.cursor = "pointer";
    foto.onclick = quem.onclick = () => irPerfil(nome);
    topo.append(foto, quem);
    if (p.perfis.id !== eu) {
      const segue = sigo.has(p.perfis.id);
      const b = criar("button", "", segue ? "Seguindo" : "Seguir");
      b.style.cssText = "color:var(--azul);font-weight:600";
      b.onclick = async () => {
        const t = cliente.from("seguidores");
        const r = segue ? await t.delete().eq("seguidor", eu).eq("seguido", p.perfis.id)
          : await t.insert({ seguido: p.perfis.id });
        if (r.error) return avisar(r.error.message);
        carregar();
      };
      topo.append(b);
    }
    topo.append(menuPost(p, eu));
    post.append(topo);
    if (p.texto) post.append(comMencoes("p", p.texto));
    if (p.codigo) post.append(criar("pre", "", p.codigo));

    const curti = p.curtidas.some(c => c.autor_id === eu);
    const coracao = botao("heart", p.curtidas.length, async () => {
      const t = cliente.from("curtidas");
      const { error } = curti
        ? await t.delete().eq("post_id", p.id).eq("autor_id", eu)
        : await t.insert({ post_id: p.id, autor_id: eu });
      if (error) avisar(error.message);
      carregar();
    });
    if (curti) coracao.style.color = coracao.firstChild.style.fill = "#f0284a";
    const caixa = criar("div", "");
    caixa.hidden = !abertos.has(p.id);
    const balao = botao("chat", p.comentarios.length, () => {
      caixa.hidden = !caixa.hidden;
      caixa.hidden ? abertos.delete(p.id) : abertos.add(p.id);
    });
    const acoes = criar("div", "acoes");
    acoes.append(coracao, balao, botao("share", "", () => avisar("Envio de posts chega com as mensagens.")));
    post.append(acoes);
    p.comentarios.forEach(c => caixa.append(comMencoes("p", "@" + c.perfis.nome_usuario + " " + c.texto)));
    const campo = criar("textarea", "");
    campo.rows = 1;
    campo.placeholder = "Escreva um comentário";
    campo.style.margin = "10px 0 8px";
    const enviar = criar("button", "azul", "Comentar");
    enviar.onclick = async () => {
      const texto = campo.value.trim();
      if (!texto) return;
      const { error } = await cliente.from("comentarios").insert({ post_id: p.id, autor_id: eu, texto });
      if (error) return avisar(error.message);
      carregar();
    };
    caixa.append(campo, enviar);
    post.append(caixa);
    return post;
  }));
  const top = Object.entries(contagem).sort((a, b) => b[1] - a[1]).slice(0, 5);
  $("assuntos").replaceChildren(...(top.length
    ? top.map(([t, n]) => criar("p", "", `${t} (${n})`))
    : [criar("p", "sub", "Use #hashtags nos posts.")]));
};

// tira os emojis da página
document.querySelectorAll(".chips button").forEach((b, i) => b.textContent = ["Foto", "Enquete", "Código"][i]);
document.querySelector(".esq .card div")?.remove();
document.querySelector(".dir .card:last-child strong").textContent = "Assuntos do momento";
document.querySelector("main > article p").textContent = "Bem-vindo ao Commita! Versão beta: pode haver erros.";

document.querySelectorAll('[data-i="user"]').forEach(b => b.onclick = () => location.href = "perfil.html");
document.querySelectorAll('[data-i="search"]').forEach(b => b.onclick = () => location.href = "explorar.html");
document.querySelectorAll('[data-i="bell"]').forEach(b => b.onclick = () => location.href = "notificacoes.html");
$("pessoas").onclick = e => {
  const n = e.target.closest("strong");
  if (n) irPerfil(n.textContent);
};
const ajuda = criar("button", "azul", "Ajude-nos a melhorar o Commita");
ajuda.onclick = async () => {
  const texto = prompt("O que podemos melhorar?");
  if (!texto) return;
  const { error } = await cliente.from("sugestoes").insert({ texto });
  avisar(error ? error.message : "Obrigado pela sugestão!");
};
document.querySelector("main").prepend(ajuda);
carregar();
