// O build de homologação carrega somente a interface independente do Personal.
// A entrada antiga fica preservada no fork, sem carregar sua navegação no EvoluGym.
if (import.meta.env.VITE_EVOLUGYM_LOCAL === '1') {
  // Captura falhas de importação do aplicativo antes da primeira renderização.
  import('./lib/evolugym-log.js').then(({installDiagnosticLog,logEvent})=>{
    installDiagnosticLog(window)
    return import('./personal-main.jsx').catch(error=>{logEvent('promise-error','ERROR',0,{type:error?.name});const root=document.getElementById('root');if(root){root.textContent='Não foi possível carregar o EvoluGym. Reabra o aplicativo quando estiver conectado.'}document.getElementById('boot')?.remove()})
  }).catch(()=>{const root=document.getElementById('root');if(root)root.textContent='Não foi possível iniciar. Reabra o aplicativo.';document.getElementById('boot')?.remove()})
}
else import('./legacy-main.jsx')
