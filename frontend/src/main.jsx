// O build de homologação carrega somente a interface independente do Personal.
// A entrada antiga fica preservada no fork, sem carregar sua navegação no EvoluGym.
if (import.meta.env.VITE_EVOLUGYM_LOCAL === '1') import('./personal-main.jsx')
else import('./legacy-main.jsx')
