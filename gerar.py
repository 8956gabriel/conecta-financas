# Gera as páginas HTML a partir de src/*.html (conteúdo) com o mesmo cabeçalho
import glob, os, re
HEAD = '''<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{titulo} · Paróquia Nossa Senhora do Rocio — Ivatuba</title>
<meta name="description" content="{desc}">
<meta name="theme-color" content="#0b1324">
<link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><circle cx='50' cy='50' r='46' fill='%23d4af37'/><text x='50' y='66' font-size='48' text-anchor='middle' fill='%231b1404'>✦</text></svg>">
<link rel="stylesheet" href="/assets/estilo.css?v=1">
<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>
<script src="/assets/app.js?v=1"></script>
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
