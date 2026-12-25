(async () => {
  const { data: s } = await cliente.auth.getSession();
  if (!s.session) return;
  const eu = s.session.user.id;

  // botão de mensagens no topo do celular
  const topo = document.querySelector('header [data-i="bell"]');
  if (topo) {
    const b = topo.cloneNode(false);
    b.dataset.i = "mail";
    b.ariaLabel = "Mensagens";
    b.innerHTML = svg("mail");
    topo.after(b);
  }
  document.querySelectorAll('[data-i="mail"]').forEach(b => b.onclick = () => location.href = "mensagens.html");

  function bolinha(icone, n) {
    document.querySelectorAll(`[data-i="${icone}"]`).forEach(el => {
      el.querySelector(".bolinha")?.remove();
      if (!n) return;
      const v = document.createElement("span");
      v.className = "bolinha";
      v.textContent = n > 9 ? "9+" : n;
      v.style.cssText = "background:#e5243b;color:#fff;border-radius:99px;font:700 11px/18px sans-serif;min-width:18px;padding:0 4px;text-align:center";
      el.append(v);
    });
  }
  const contar = tabela => cliente.from(tabela)
    .select("id", { count: "exact", head: true }).eq("para", eu).eq("lida", false);

  async function atualizar() {
    const visto = localStorage.getItem("explorarVisto") || "1970-01-01";
    const [n, m, h] = await Promise.all([
      contar("notificacoes"), contar("mensagens"),
      cliente.from("posts").select("id", { count: "exact", head: true })
        .like("texto", "%#%").neq("autor_id", eu).gt("criado_em", visto)
    ]);
    bolinha("bell", n.count);
    bolinha("mail", m.count);
    bolinha("search", h.count);
  }
  document.querySelectorAll('[data-i="search"]').forEach(b => b.onclick = () => {
    localStorage.setItem("explorarVisto", new Date().toISOString());
    location.href = "explorar.html";
  });
  atualizar();
  setInterval(atualizar, 20000);
})();
