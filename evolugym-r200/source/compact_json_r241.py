"""Compressão sem perdas de literais JSON estáticos do núcleo; sem eval/rede.
Formato: tag 0..127 = 1..128 bytes literais; 128..255 = cópia de 4..131
bytes a uma distância de 1..65535 bytes. UTF-8 e Base64, determinístico.
"""
import base64
import re
import json

PATTERN = re.compile(r'JSON\.parse\(`((?:[^\\`]|\\.)*)`\)', re.S)
DECODER = """function egR241DecodeJson(s,n){
const b=atob(s),a=new Uint8Array(n);let i=0,j=0;
while(i<b.length){const t=b.charCodeAt(i++);if(t<128){const k=t+1;if(i+k>b.length||j+k>n)throw Error('JSON compacto inválido');for(let q=0;q<k;q++)a[j++]=b.charCodeAt(i++);}
else{const k=t-124;if(i+2>b.length||j+k>n)throw Error('JSON compacto inválido');const d=b.charCodeAt(i++)*256+b.charCodeAt(i++);if(d<1||d>j)throw Error('JSON compacto inválido');for(let q=0;q<k;q++){a[j]=a[j-d];j++;}}}
if(j!==n)throw Error('JSON compacto incompleto');return new TextDecoder('utf-8',{fatal:true}).decode(a);
}
"""

def compress(data):
    last = {}
    out = bytearray()
    literals = bytearray()
    def flush():
        if literals:
            out.append(len(literals)-1)
            out.extend(literals)
            literals.clear()
    i = 0
    while i < len(data):
        key = data[i:i+4]
        p = last.get(key, -65536)
        length = 0
        if len(key)==4 and 0 < i-p <= 65535:
            limit = min(131, len(data)-i)
            length = 4
            while length < limit and data[p+length]==data[i+length]:
                length += 1
        if length >= 4:
            flush()
            d = i-p
            out.extend((length+124,d>>8,d&255))
            for q in range(i,i+length):
                last[data[q:q+4]]=q
            i += length
        else:
            last[key]=i
            literals.append(data[i]);i+=1
            if len(literals)==128:flush()
    flush()
    return base64.b64encode(out).decode('ascii')

def compact_html(html):
    seen=[]
    def replace(m):
        raw=m[1]
        if len(raw)<10000 or '\\' in raw or '${' in raw:return m[0]
        json.loads(raw)
        data=raw.encode('utf-8')
        payload=compress(data)
        new=f'JSON.parse(egR241DecodeJson("{payload}",{len(data)}))'
        if len(new.encode())>=len(m[0].encode()):return m[0]
        seen.append((len(data),len(new.encode())))
        return new
    packed=PATTERN.sub(replace,html)
    if len(seen)!=5:raise RuntimeError(f'Esperava cinco literais estáticos; obtive {len(seen)}.')
    marker='<script type="module">'
    if packed.count(marker)!=1:raise RuntimeError('Script principal não encontrado.')
    return packed.replace(marker,marker+'\n'+DECODER,1)
