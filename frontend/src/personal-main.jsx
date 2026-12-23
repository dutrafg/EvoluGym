import { StrictMode, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import PersonalShell from './views/PersonalShell.jsx'
import { installDiagnosticLog, observe } from './lib/evolugym-log.js'
import { _setLangState } from './lib/i18n-core.ts'
import pt from './locales/pt-BR.js'
import ptNames from './exercise-names/pt-BR.js'
import { catalogueNames } from './lib/evolugym-catalogue.js'
import './evolugym.css'
import './personal-shell.css'

// Mantém nomes antigos para relatórios históricos; a seleção nova substitui apenas os nomes escolhidos.
_setLangState('pt-BR',pt,null,{...ptNames,...catalogueNames()},false)
document.documentElement.lang='pt-BR'
document.documentElement.dir='ltr'
installDiagnosticLog(window)
function App() {
  useEffect(()=>{document.getElementById('boot')?.remove()},[])
  return <HashRouter><PersonalShell /></HashRouter>
}
createRoot(document.getElementById('root')).render(<StrictMode><App /></StrictMode>)
if ('serviceWorker' in navigator && location.protocol==='https:') observe('sw-register',()=>navigator.serviceWorker.register('sw.js',{updateViaCache:'none'})).catch(()=>{})
