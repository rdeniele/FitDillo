// Runs in a network-restricted, ephemeral WebView. Only bundled runtime source is
// inserted as script. The bridge transports the model and 224px JPEG as base64.
export function documentFor(runtime: string) {
  return `<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'wasm-unsafe-eval'; img-src data:; connect-src blob:">
<script>${runtime}
</script><script>
const post = value => window.ReactNativeWebView.postMessage(JSON.stringify(value));
const fail = () => post('error');
window.onerror=fail;
window.onunhandledrejection=fail;
const payload=['','',''];
let slot=0;
window.pushPart=(value,last)=>{
 payload[slot]+=value;
 if(last)slot++;
 if(slot===3)run().catch(fail);
 else post('next');
};
function bytes(i){
 const binary=atob(payload[i]);
 payload[i]='';
 const data=new Uint8Array(binary.length);
 for(let j=0;j<binary.length;j++)data[j]=binary.charCodeAt(j);
 // Metro supports ZIP assets by default. Each contains one uncompressed member.
 const view=new DataView(data.buffer);
 if(view.getUint32(0,true)!==0x04034b50||view.getUint16(8,true)!==0)throw Error('Invalid archive');
 const start=30+view.getUint16(26,true)+view.getUint16(28,true);
 const length=view.getUint32(18,true);
 if(!length||start+length>data.length)throw Error('Truncated archive');
 return data.subarray(start,start+length);
}
async function run(){
 const url=URL.createObjectURL(new Blob([bytes(0)],{type:'application/wasm'}));
 ort.env.wasm.numThreads=1;
 ort.env.wasm.proxy=false;
 ort.env.wasm.simd=true;
 ort.env.wasm.wasmPaths={'ort-wasm-simd.wasm':url};
 let session;
 try{
 session=await ort.InferenceSession.create(bytes(1),{executionProviders:['wasm']});
 const img=new Image();
 img.src='data:image/jpeg;base64,'+payload[2];
 await img.decode();
 const canvas=document.createElement('canvas');
 canvas.width=canvas.height=224;
 const ctx=canvas.getContext('2d');
 ctx.drawImage(img,0,0,224,224);
 const pixels=ctx.getImageData(0,0,224,224).data;
 const input=new Float32Array(3*224*224);
 const mean=[0.485,0.456,0.406],std=[0.229,0.224,0.225];
 for(let c=0;c<3;c++)for(let i=0;i<224*224;i++){
 input[c*224*224+i]=(pixels[4*i+c]/255-mean[c])/std[c];
 }
 const result=await session.run({input:new ort.Tensor('float32',input,[1,3,224,224])});
 post(Array.from(result.output1.data));
 }finally{
 URL.revokeObjectURL(url);
 if(session)await session.release();
 }
}
post('next');
</script>`;
}
