# يبني index.html من ملفات المصدر: python3 build.py
import re,sys
rd=lambda f:open(f,encoding='utf-8').read()
SDK='https://www.gstatic.com/firebasejs/10.12.2/firebase-'
MODS=['pixel.js','public-page.js','page-builder.js','settings.js','label.js','auth.js','dashboard.js','stock.js','orders.js','stats.js','ui.js','app.js']
CORE=['app','auth','db','esc','link','toast','onSubmit','errorText','callWorker','ms','fmtDate','orderCode','onLeave','leave']
def body(f):
    s=re.sub(r'^(import|export \* from) .*\n','',rd(f),flags=re.M)
    names=CORE if f=='core.js' else re.findall(r'^export (?:async )?(?:function|const) (\w+)',s,flags=re.M)
    return re.sub(r'^export ','',s,flags=re.M),','.join(names)
js=f'import {{ initializeApp }} from "{SDK}app.js";\nimport * as A from "{SDK}auth.js";\nimport * as S from "{SDK}firestore.js";\nimport {{ initializeAppCheck, ReCaptchaV3Provider }} from "{SDK}app-check.js";\nconst {{ getAuth }} = A, {{ getFirestore }} = S;\n'
js+='window.appReady = true;\n'+rd('firebase-config.js').replace('export ','')
c,n=body('core.js'); js+=f'const F = {{ ...A, ...S, ...(() => {{\n{c}return {{{n}}};\n}})() }};\n'
for f in MODS:
    c,n=body(f)
    js+=f'const {{{n}}} = (() => {{\n{c}return {{{n}}};\n}})();\n' if n else f'(() => {{\n{c}}})();\n'
h=rd('index.html')
h=re.sub(r'<style>.*?</style>',lambda m:'<style>\n'+rd('styles.css')+'</style>',h,count=1,flags=re.S)
h=re.sub(r'<script type="module">\n.*?</script>',lambda m:'<script type="module">\n'+js+'</script>',h,count=1,flags=re.S)
open('index.html','w',encoding='utf-8').write(h)
