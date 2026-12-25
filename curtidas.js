const abertos = new Set();

carregar = async function () {
  const { data: s } = await cliente.auth.getSession();
  if (!s.session) return;
  const eu = s.session.user.id;
  const { data, error } = await cliente.from("posts")
    .select("id, texto, codigo, criado_em, perfis!posts_autor_id_fkey(nome_usuario), curtidas(autor_id), comentarios(id, texto, perfis!comentarios_autor_id_fkey(nome_usuario))")
    .order("criado_em", { ascending: false })
    .order("id", { referencedTable: "comentarios" })
    .limit(50);
  if (error) return avisar(error.message);

  const contagem = {};
  $("lista").replaceChildren(...data.map(p => {
    const nome = p.perfis.nome_usuario;
    (p.texto || "").match(/#[\p{L}\d_]+/gu)?.forEach(t => contagem[t] = (contagem[t] || 0) + 1);
    const post = criar("article", "card post"), topo = criar("div", "linha"), quem = criar("div", "quem");
    quem.append(criar("strong", "", nome), criar("small", "", tempo(p.criado_em) + " · Público"));
    topo.append(avatar(nome), quem);
    post.append(topo);
    if (p.texto) post.append(criar("p", "", p.texto));
    if (p.codigo) post.append(criar("pre", "", p.codigo));

    // curtir e comentar
    const curti = p.curtidas.some(c => c.autor_id === eu);
    const acoes = criar("div", "acoes");
    const coracao = criar("button", ""), balao = criar("button", "");
    coracao.innerHTML = svg("heart") + p.curtidas.length;
    if (curti) {
      coracao.style.color = "#f0284a";
      coracao.firstChild.style.fill = "#f0284a";
    }
    coracao.onclick = async () => {
      coracao.disabled = true;
      const { error } = curti
        ? await cliente.from("curtidas").delete().eq("post_id", p.id).eq("autor_id", eu)
        : await cliente.from("curtidas").insert({ post_id: p.id, autor_id: eu });
      if (error) avisar(error.message);
      carregar();
    };
    balao.innerHTML = svg("chat") + p.comentarios.length;
    acoes.append(coracao, balao);
    post.append(acoes);

    const caixa = criar("div", "");
    caixa.hidden = !abertos.has(p.id);
    p.comentarios.forEach(c =>
      caixa.append(criar("p", "", c.perfis.nome_usuario + ": " + c.texto)));
    const campo = criar("textarea", ""), enviar = criar("button", "azul", "Comentar");
    campo.rows = 1;
    campo.placeholder = "Escreva um comentário";
    campo.style.margin = "10px 0 8px";
    enviar.onclick = async () => {
      const texto = campo.value.trim();
      if (!texto) return;
      enviar.disabled = true;
      const { error } = await cliente.from("comentarios")
        .insert({ post_id: p.id, autor_id: eu, texto });
      enviar.disabled = false;
      if (error) return avisar(error.message);
      carregar();
    };
    caixa.append(campo, enviar);
    balao.onclick = () => {
      caixa.hidden = !caixa.hidden;
      caixa.hidden ? abertos.delete(p.id) : abertos.add(p.id);
    };
    post.append(caixa);
    post.append(menuPost(p.id, eu));
    return post;
  }));

  const top = Object.entries(contagem).sort((a, b) => b[1] - a[1]).slice(0, 5);
  $("assuntos").replaceChildren(...(top.length
    ? top.map(([t, n]) => criar("p", "", `${t} (${n})`))
    : [criar("p", "sub", "Use #hashtags nos posts.")]));
};

carregar();
document.querySelectorAll('[data-i="user"]')
  .forEach(b => b.onclick = () => location.href = "perfil.html");
function menuPost(id, eu) {
  const b = criar("button", "", "⋯ Apagar / Denunciar");
  b.onclick = async () => {
    const { data } = await cliente.from("posts").select("autor_id").eq("id", id).single();
    if (data?.autor_id === eu) {
      if (!confirm("Apagar este post?")) return;
      const { error } = await cliente.from("posts").delete().eq("id", id);
      if (error) return avisar(error.message);
      return carregar();
    }
    const motivo = prompt("Por que você quer denunciar?");
    if (!motivo) return;
    const { error } = await cliente.from("denuncias").insert({ post_id: id, motivo });
    avisar(error ? error.message : "Denúncia enviada.");
  };
  return b;
}

const ajuda = criar("button", "azul", "💡 Ajude-nos a melhorar o Commita");
ajuda.onclick = async () => {
  const texto = prompt("O que podemos melhorar?");
  if (!texto) return;
  const { error } = await cliente.from("sugestoes").insert({ texto });
  avisar(error ? error.message : "Obrigado pela sugestão!");
};
document.querySelector("main").prepend(ajuda);
const menuAntigo = menuPost;
menuPost = function (id, eu) {
  const caixa = criar("div", "");
  const b = criar("button", "", "🚫 Bloquear autor");
  b.onclick = async () => {
    const { data } = await cliente.from("posts").select("autor_id").eq("id", id).single();
    if (!data || data.autor_id === eu) return avisar("Esse post é seu.");
    if (!confirm("Bloquear essa pessoa?")) return;
    const { error } = await cliente.from("bloqueios").insert({ alvo: data.autor_id });
    if (error) return avisar(error.message);
    carregar();
  };
  caixa.append(menuAntigo(id, eu), b);
  return caixa;
};
