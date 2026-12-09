// SÓ NO "npm run dev:mock": entra logado com um token FALSO (sem assinatura) para
// desenhar as telas sem API nem portal. A lib só decodifica o token no navegador;
// nenhuma API real é chamada no modo mock. Some do build de produção.
// Trocar o papel: http://localhost:5173/?papel=convidado  (padrão: grupo)
if (import.meta.env.DEV && import.meta.env.VITE_MOCK === 'true') {
  const papel = new URLSearchParams(location.search).get('papel') || 'grupo'
  const b64 = (o) => btoa(JSON.stringify(o)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_')
  const agora = Math.floor(Date.now() / 1000)
  const claims = {
    sub: papel === 'convidado' ? 'convidado' : 'grupo2', name: `Mock (${papel})`, role: papel,
    grupo: papel === 'grupo' ? 'servicos' : '', iss: 'gow-garage', aud: 'gow-garage-api',
    iat: agora, exp: agora + 8 * 3600,
  }
  localStorage.setItem('gowgarage.token', `${b64({ alg: 'none', typ: 'JWT' })}.${b64(claims)}.mock`)
}
