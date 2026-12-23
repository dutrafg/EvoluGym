import { observe } from './evolugym-log.js'

/** Verifica atualizações sem recarregar a página ou apagar dados. */
export async function checkPersonalUpdate(worker=globalThis.navigator?.serviceWorker,online=globalThis.navigator?.onLine){
  if(!online)return 'offline'
  if(!worker)return 'unsupported'
  return observe('sw-update',async()=>{
    const reg=await worker.getRegistration()
    if(!reg)return 'unsupported'
    await reg.update()
    return reg.installing||reg.waiting?'pending':'checked'
  })
}
