# Convierte las grabaciones de voz (m4a, wav, mp3... con cualquier nombre) a los MP3 que busca la app.
#
#   python3 scripts/convertir-voces.py <carpeta-con-grabaciones> [voz] [--probar]
#   --probar: solo muestra el empate de nombres, sin convertir.
#
# voz: sucre (por defecto), guia o relator. Los nombres esperados salen de audio-fuente/<voz>.tsv
# (npm run guion-audio). El nombre de cada grabación se empata con el más parecido: "Sucre carta Bolívar.m4a"
# -> sucre-carta-bolivar.mp3. Antes de convertir muestra el empate; si alguno no empata, no hace nada.
#
# Cada audio: volumen parejo (-16 LUFS), sin silencios largos al comienzo y al final (deja 0,3 s), mono,
# 44,1 kHz, MP3 de 96 kbps. Sale en public/audio/. Los originales se mueven a recursos-fuente/voces/<voz>/.
import difflib, os, re, shutil, subprocess, sys, unicodedata

probar = '--probar' in sys.argv
args = [a for a in sys.argv[1:] if a != '--probar']
carpeta = args[0]
voz = args[1] if len(args) > 1 else 'sucre'
esperados = [l.split('\t')[0] for l in open(f'audio-fuente/{voz}.tsv', encoding='utf8') if l.strip()]

def normal(nombre):
    n = unicodedata.normalize('NFD', os.path.splitext(nombre)[0].lower())
    n = ''.join(c for c in n if unicodedata.category(c) != 'Mn')
    return re.sub(r'[^a-z0-9]+', '-', n).strip('-')

AUDIO = ('.m4a', '.mp3', '.wav', '.ogg', '.aac', '.flac', '.opus')
# todo audio de la carpeta, menos los MP3 que ya tienen el nombre final
archivos = [f for f in sorted(os.listdir(carpeta))
            if f.lower().endswith(AUDIO) and not (f.endswith('.mp3') and f[:-4] in esperados)]
empate, problemas = {}, []
for f in archivos:
    n = normal(f)
    clave = n if n in esperados else (difflib.get_close_matches(n, esperados, n=1, cutoff=0.8) or [None])[0]
    if clave is None:
        problemas.append(f'sin empate: {f}')
    elif clave in empate.values():
        problemas.append(f'repetido: {f} -> {clave}')
    else:
        empate[f] = clave
for f, c in empate.items():
    print(f'{f:40s} -> {c}.mp3')
faltan = [c for c in esperados if c not in empate.values() and not os.path.exists(f'public/audio/{c}.mp3')]
if problemas:
    print('\n'.join(problemas))
    sys.exit('No convertí nada: renombra esos archivos y vuelve a correrlo.')
if probar:
    print(f'{len(empate)} empatados. Faltan: {", ".join(faltan) or "ninguno"}')
    sys.exit(0)

FILTRO = ('silenceremove=start_periods=1:start_silence=0.3:start_threshold=-45dB,areverse,'
          'silenceremove=start_periods=1:start_silence=0.3:start_threshold=-45dB,areverse,'
          'loudnorm=I=-16:TP=-1.5:LRA=11')
originales = f'recursos-fuente/voces/{voz}'
os.makedirs(originales, exist_ok=True)
os.makedirs('public/audio', exist_ok=True)
for f, c in empate.items():
    origen = os.path.join(carpeta, f)
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', origen, '-af', FILTRO, '-ac', '1', '-ar', '44100',
                    '-b:a', '96k', f'public/audio/{c}.mp3'], check=True)
    shutil.move(origen, os.path.join(originales, f))
print(f'\n{len(empate)} convertidos en public/audio/; originales en {originales}/')
if faltan:
    print('Faltan por grabar:', ', '.join(faltan))
