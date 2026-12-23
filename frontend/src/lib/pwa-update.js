import { observe } from './evolugym-log.js'

/** Verifica atualizações sem recarregar a página ou apagar dados. */
export async function checkPersonalUpdate(worker=globalThis.navigator?.serviceWorker,online=globalThis.navigator?.onLine){
  if(!online)return 'offline'
  if(!worker)return 'unsupported'
  return observe('sw-update',async()=>{
    const reg=await worker.getRegistration()
    if(!reg)return 'unsupported'
    await reg.update()
    return reg.waiting?'ready':reg.installing?'pending':'checked'
  })
}

/** Ativa a versão em espera somente após a escolha explícita do usuário. */
export async function activatePersonalUpdate(worker=globalThis.navigator?.serviceWorker){
  if(!worker)return 'checked'
  const reg=await worker.getRegistration()
  if(!reg?.waiting)return reg?.installing?'pending':'checked'
  const waiting=reg.waiting
  return new Promise(resolve=>{
    let timer
    const finish=status=>{clearTimeout(timer);worker.removeEventListener('controllerchange',changed);resolve(status)}
    const changed=()=>finish('activated')
    worker.addEventListener('controllerchange',changed,{once:true})
    timer=setTimeout(()=>finish('pending'),15000)
    try{waiting.postMessage({type:'EG_ACTIVATE'})}catch{finish('pending')}
  })
}
