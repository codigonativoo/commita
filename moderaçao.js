let antes;

async function verificar(tentou) {
  const { data: s } = await cliente.auth.getSession();
  if (!s.session) return;
  const { data: m, error } = await cliente.from("moderacao")
    .select("*").eq("autor_id", s.session.user.id).maybeSingle();
  if (error) return;
  const n = m?.strikes || 0;
  const novo = antes !== undefined && n > antes;
  antes = n;
  if (!tentou) return;
  if (m?.banido) alert("Sua conta foi banida.");
  else if (m?.bloqueado) alert("Conta bloqueada. Peça revisão por e-mail.");
  else if (m && new Date(m.pausado_ate) > new Date())
    alert("Você está em pausa por 7 dias.");
  else if (novo) alert("Aviso: xingamentos não são permitidos.");
}

document.addEventListener("click", e => {
  if (e.target.closest("#publicar, .azul"))
    setTimeout(() => verificar(true), 2000);
}, true);

verificar();
