# Gera as páginas HTML a partir de src/*.html (conteúdo) com o mesmo cabeçalho
import glob, os, re
HEAD = '''<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{titulo} · Paróquia Nossa Senhora do Rocio — Ivatuba</title>
<meta name="description" content="{desc}">
<meta name="theme-color" content="#1d4ed8">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Paróquia Rocio">
<link rel="icon" type="image/png" href="/icons/icon-192.png">
<link rel="stylesheet" href="/assets/estilo.css?v=5">
<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>
<script src="/assets/app.js?v=5"></script>
</head>
<body>
'''
for f in glob.glob('src/*.html'):
    s = open(f).read()
    m = re.match(r'<!--\s*titulo:(.*?)\|\s*desc:(.*?)-->\n', s, re.S)
    titulo, desc = m.group(1).strip(), m.group(2).strip()
    out = HEAD.format(titulo=titulo, desc=desc) + s[m.end():] + '\n</body>\n</html>\n'
    open(os.path.basename(f), 'w').write(out)
    print('ok', os.path.basename(f))
