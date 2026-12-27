// Run with temporary environment vars from your shell; do not commit credentials.
const url=process.argv[2]?.replace(/\/$/,'');
const {SETUP_TOKEN,ADMIN_NIM,ADMIN_NAME,ADMIN_PASSWORD}=process.env;
if(!url?.startsWith('https://')||!SETUP_TOKEN||!ADMIN_NIM||!ADMIN_NAME||!ADMIN_PASSWORD){console.error('URL HTTPS, SETUP_TOKEN, ADMIN_NIM, ADMIN_NAME, ADMIN_PASSWORD diperlukan.');process.exit(1);}
const response=await fetch(url+'/api/setup',{method:'POST',headers:{'Content-Type':'application/json','X-Setup-Token':SETUP_TOKEN},body:JSON.stringify({nim:ADMIN_NIM,name:ADMIN_NAME,password:ADMIN_PASSWORD})});
const result=await response.json();
if(!response.ok){console.error(result.error||'Setup gagal.');process.exit(1);}
console.log('Akun admin dibuat:',result.user.nim);
